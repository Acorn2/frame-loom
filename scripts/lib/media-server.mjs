import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createHash, randomBytes} from 'node:crypto';

const IMAGE_MIMES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

export const VIDEO_MIMES = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm'
};

export function assetMime(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return IMAGE_MIMES[extension] ?? VIDEO_MIMES[extension] ?? 'application/octet-stream';
}

function sha256File(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

export function fingerprintStoryboardMedia(storyboard, storyboardPath) {
  const baseDir = path.dirname(path.resolve(storyboardPath));
  const hash = createHash('sha256');
  for (const scene of storyboard.scenes) {
    for (const layer of scene.layers) {
      if (!['screenshot', 'object', 'video'].includes(layer.type) || !layer.asset) continue;
      const assetPath = path.resolve(baseDir, layer.asset);
      hash.update(`${scene.id}\0${layer.id}\0${layer.type}\0${layer.asset}\0`);
      hash.update(sha256File(assetPath));
      hash.update('\0');
    }
  }
  return hash.digest('hex');
}

export function normalizeMediaUrlForCache(value) {
  if (typeof value !== 'string') return value;
  const match = value.match(/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]+\/([a-f0-9]{64}\.[a-z0-9]+)$/u);
  return match ? `local-media://${match[1]}` : value;
}

// Serve explicitly referenced local video assets over loopback HTTP with Range
// support so Remotion's OffthreadVideo can seek frame-accurately without
// bloating inputProps JSON with multi-megabyte base64 data URIs.
export async function prepareMediaAssets(storyboard, storyboardPath) {
  const baseDir = path.dirname(path.resolve(storyboardPath));
  const hydrated = structuredClone(storyboard);
  const routes = new Map();
  const token = randomBytes(16).toString('hex');
  const pendingVideos = [];

  for (const scene of hydrated.scenes) {
    for (const layer of scene.layers) {
      if (!layer.asset) continue;
      if (['screenshot', 'object'].includes(layer.type)) {
        const assetPath = path.resolve(baseDir, layer.asset);
        const ext = path.extname(assetPath).toLowerCase();
        const mime = IMAGE_MIMES[ext];
        if (!mime) throw new Error(`不支持的图片素材格式：${layer.asset}`);
        layer.assetDataUri = `data:${mime};base64,${fs.readFileSync(assetPath).toString('base64')}`;
      } else if (layer.type === 'video') {
        const assetPath = path.resolve(baseDir, layer.asset);
        const ext = path.extname(assetPath).toLowerCase();
        const mime = VIDEO_MIMES[ext];
        if (!mime) throw new Error(`不支持的视频素材格式：${layer.asset}（支持 .mp4、.mov、.webm）`);
        const stat = fs.statSync(assetPath);
        if (!stat.isFile() || stat.size === 0) throw new Error(`视频素材不存在或为空：${layer.asset}`);
        const digest = sha256File(assetPath);
        const routePath = `/${token}/${digest}${ext}`;
        routes.set(routePath, {filePath: assetPath, size: stat.size, mime});
        pendingVideos.push({layer, routePath});
      }
    }
  }

  let server;
  if (pendingVideos.length > 0) {
    server = http.createServer((req, res) => {
      const method = req.method ?? 'GET';
      if (!['GET', 'HEAD'].includes(method)) {
        res.writeHead(405);
        res.end();
        return;
      }
      const pathname = (req.url ?? '').split('?')[0];
      const entry = routes.get(pathname);
      if (!entry) {
        res.writeHead(404);
        res.end();
        return;
      }
      const {filePath, size, mime} = entry;
      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/u.exec(rangeHeader.trim());
        if (!match) {
          res.writeHead(416, {'Content-Range': `bytes */${size}`});
          res.end();
          return;
        }
        // In "-N" the second number is a byte count, not an end offset.
        const suffix = match[1] === '';
        const start = suffix ? Math.max(0, size - Number(match[2])) : Number(match[1]);
        const end = suffix || match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= size) {
          res.writeHead(416, {'Content-Range': `bytes */${size}`});
          res.end();
          return;
        }
        res.writeHead(206, {
          'Content-Type': mime,
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${size}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store'
        });
        if (method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(filePath, {start, end}).pipe(res);
        return;
      }
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': String(size),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store'
      });
      if (method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    for (const {layer, routePath} of pendingVideos) {
      layer.assetDataUri = `http://127.0.0.1:${port}${routePath}`;
    }
  }

  return {
    storyboard: hydrated,
    assetFingerprint: fingerprintStoryboardMedia(storyboard, storyboardPath),
    close: async () => {
      if (!server) return;
      await new Promise(resolve => server.close(() => resolve()));
    }
  };
}
