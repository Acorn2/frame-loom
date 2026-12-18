import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {afterEach, beforeEach, expect, it} from 'vitest';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {validateStoryboard} from '../src/validation/storyboard-validator.ts';
import {validateAssets} from '../scripts/validate-assets.mjs';
import {normalizeMediaUrlForCache, prepareMediaAssets} from '../scripts/lib/media-server.mjs';
import {sceneCacheKey} from '../scripts/lib/scene-cache.mjs';
import {inspectOutput} from '../scripts/inspect-output.mjs';

const styleRoot = path.resolve('styles');
let project;

function makeClip(filePath, durationSec = 2) {
  const result = spawnSync('ffmpeg', [
    '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `testsrc2=size=640x360:rate=30:duration=${durationSec}`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', filePath
  ], {encoding: 'utf8'});
  if (result.error || result.status !== 0) throw new Error(result.error?.message ?? result.stderr);
}

function makeBoard(overrides = {}) {
  const layer = {
    id: 'clip-1',
    type: 'video',
    asset: 'assets/demo.mp4',
    fit: 'contain',
    trimStartSec: 0.2,
    trimEndSec: 3.6,
    muted: true,
    playbackRate: 1,
    ...(overrides.layer ?? {})
  };
  const durationFrames = overrides.durationFrames ?? 90;
  return {
    schemaVersion: '2.4',
    layoutPolicy: 'content-first-v1',
    shotRecipes: [{id: 'semantic-default', version: '1.0.0'}],
    style: {id: 'studio-frame', version: '1.0.0'},
    project: {title: '混合视频测试', width: 1920, height: 1080, fps: 30, durationSec: durationFrames / 30, durationFrames, status: 'generated'},
    scenes: [{
      id: 'demo',
      template: 'interaction-flow',
      purpose: 'media',
      title: '真实录屏片段',
      primaryClaim: '视频素材按帧同步播放并保持安全区。',
      visual: {
        kind: 'media',
        explanation: '嵌入本地 MP4 录屏演示。',
        representation: 'source-media',
        ...(overrides.visual ?? {})
      },
      shot: {id: 'semantic-default', version: '1.0.0', slots: {}},
      durationFrames,
      narration: '嵌入真实视频片段。',
      layers: [layer],
      connections: [],
      beats: [{id: 'enter-clip', target: 'clip-1', action: 'enter', start: 0, duration: 8}],
      captions: []
    }]
  };
}

function writeProject(board, {manifestType = 'video', inputMode = 'document-images'} = {}) {
  fs.mkdirSync(path.join(project, 'assets'), {recursive: true});
  const clipPath = path.join(project, 'assets/demo.mp4');
  if (!fs.existsSync(clipPath)) makeClip(clipPath, 4);
  fs.writeFileSync(path.join(project, 'project-input.json'), JSON.stringify({schemaVersion: '1.0', inputMode, colorMode: 'style'}, null, 2));
  fs.writeFileSync(path.join(project, 'asset-manifest.json'), JSON.stringify({
    schemaVersion: '1.0',
    assets: [{id: 'demo-clip', path: 'assets/demo.mp4', type: manifestType, source: 'test generated clip', license: 'test-only', intendedUse: 'video layer test'}]
  }, null, 2));
  const boardPath = path.join(project, 'storyboard.json');
  fs.writeFileSync(boardPath, JSON.stringify(board, null, 2));
  return boardPath;
}

beforeEach(() => {project = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'loom-video-')));});
afterEach(() => {fs.rmSync(project, {recursive: true, force: true});});

it('validates video layer schema constraints and rejects invalid trim or non-video controls', () => {
  expect(StoryboardSchema.safeParse(makeBoard()).success).toBe(true);
  expect(StoryboardSchema.safeParse(makeBoard({layer: {trimStartSec: 1.5, trimEndSec: 1.5}})).success).toBe(false);
  expect(StoryboardSchema.safeParse(makeBoard({
    visual: {mediaFocus: {x: 0.1, y: 0.1, width: 0.5, height: 0.5, start: 4, duration: 10, label: '局部'}}
  })).success).toBe(false);
  const badScreenshot = makeBoard({layer: {type: 'screenshot', trimStartSec: 0.5}});
  expect(StoryboardSchema.safeParse(badScreenshot).success).toBe(false);
});

it('checks manifest type, document mode, and ffprobe clip duration coverage', () => {
  const validPath = writeProject(makeBoard());
  expect(validateStoryboard(JSON.parse(fs.readFileSync(validPath, 'utf8')), {storyboardPath: validPath, styleRoot, executionMode: 'fast'}).filter(i => i.severity === 'error')).toEqual([]);
  expect(validateAssets(validPath)).toEqual([]);

  const wrongType = writeProject(makeBoard(), {manifestType: 'image'});
  expect(validateAssets(wrongType).join(' ')).toContain('必须登记为 video');

  const docOnly = writeProject(makeBoard(), {inputMode: 'document'});
  expect(validateAssets(docOnly).join(' ')).toContain('不能使用图片或截图（含视频素材）');

  const tooLong = writeProject(makeBoard({layer: {trimStartSec: 0.5, trimEndSec: 2.0}, durationFrames: 90}));
  expect(validateAssets(tooLong).join(' ')).toContain('短于镜头时长');

  const pastEnd = writeProject(makeBoard({layer: {trimStartSec: 0, trimEndSec: 6}}));
  expect(validateAssets(pastEnd).join(' ')).toContain('超出视频总时长');
});

it('serves local video clips with Range support and stabilizes scene cache keys across runs', async () => {
  const boardPath = writeProject(makeBoard());
  const board = JSON.parse(fs.readFileSync(boardPath, 'utf8'));
  const first = await prepareMediaAssets(board, boardPath);
  const second = await prepareMediaAssets(board, boardPath);
  try {
    const url1 = first.storyboard.scenes[0].layers[0].assetDataUri;
    const url2 = second.storyboard.scenes[0].layers[0].assetDataUri;
    expect(url1).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]+\/[a-f0-9]{64}\.mp4$/u);
    expect(url1).not.toBe(url2);
    expect(normalizeMediaUrlForCache(url1)).toBe(normalizeMediaUrlForCache(url2));

    const rangeRes = await globalThis.fetch(url1, {headers: {Range: 'bytes=0-63'}});
    expect(rangeRes.status).toBe(206);
    expect((await rangeRes.arrayBuffer()).byteLength).toBe(64);
    expect((await globalThis.fetch(url1.replace(/\.mp4$/, '-missing.mp4'))).status).toBe(404);
    expect((await globalThis.fetch(url1, {method: 'POST'})).status).toBe(405);

    const mockLock = {storyboardHash: 'a', planHash: 'b', hash: 'c', rendererBuildHash: 'd'};
    const key = hydrated => sceneCacheKey({
      inputProps: {storyboard: hydrated, styleTokens: {}, audioRuntime: null, renderProfile: {productionLock: mockLock, purpose: 'visual-preview', showReviewMarker: true}},
      composition: {width: 1920, height: 1080, fps: 30, durationInFrames: 30},
      timing: {scene: hydrated.scenes[0], startFrame: 0, endFrame: 30},
      layoutFrames: [20]
    });
    expect(key(first.storyboard)).toBe(key(second.storyboard));
  } finally {
    await first.close();
    await second.close();
  }
});

it('renders a hybrid video layer end-to-end with layout QA and hits scene cache on rerun', () => {
  const boardPath = writeProject(makeBoard());
  const out1 = path.join(project, 'output/hybrid-1.mp4');
  const out2 = path.join(project, 'output/hybrid-2.mp4');
  const runRender = output => spawnSync(process.execPath, [
    '--import', 'tsx/esm', 'scripts/render-storyboard.mjs', boardPath, output, '--mode', 'fast'
  ], {encoding: 'utf8'});

  const first = runRender(out1);
  expect(first.status, first.stderr || first.stdout).toBe(0);
  expect(first.stdout).toContain('SCENE RENDERED demo');
  inspectOutput(out1, JSON.parse(fs.readFileSync(boardPath, 'utf8')), {expectAudio: false});
  const receipt = JSON.parse(fs.readFileSync(`${out1}.render.json`, 'utf8'));
  expect(receipt.profile.layoutQa.issues.filter(item => item.severity === 'error')).toEqual([]);
  expect(receipt.profile.layoutQa.checks.some(sample => sample.checks.some(c => c.images.some(img => img.source.width === 640 && img.source.height === 360)))).toBe(true);

  const second = runRender(out2);
  expect(second.status, second.stderr || second.stdout).toBe(0);
  expect(second.stdout).toContain('SCENE CACHE HIT demo');
}, 60000);
