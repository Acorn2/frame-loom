import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import {stageSample, samples} from '../examples/style-motion/samples.mjs';
import {runQa} from './qa-storyboard.mjs';
import {bundle} from '@remotion/bundler';
import {getCompositions, openBrowser, renderMedia} from '@remotion/renderer';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {StylePackSchema, MotionPackSchema} from '../src/schemas/style-pack.ts';
import {createStyleTokens} from '../src/styles/style-loader.ts';
import {styleMediaSources} from './lib/style-media.mjs';
import {assertProductionLock, resolveProductionLock, writeProductionLock, productionDirectory} from './lib/production-lock.mjs';
import {hydrateLibraryAssets} from './lib/library-assets.mjs';
import {checkStoryboardInput, checkAssetInput, checkVisualInput} from './lib/preflight.mjs';
import {layoutCollector} from './lib/layout-qa.mjs';
import {renderToVerifiedOutput} from './lib/verified-render-output.mjs';
import {inspectOutput} from './inspect-output.mjs';
import {renderCover} from './render-cover.mjs';

// Same controlled runtime as public recipe previews. These are public samples,
// not visual-master delivery approvals or a replacement production workflow.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lockFiles = ['.production/resolved-shot-plan.json', '.production/production-lock.json'];

function validateBoard(board, boardPath) {
  const visual = checkVisualInput(board);
  const issues = checkStoryboardInput(board, {storyboardPath: boardPath, styleRoot: path.join(root, 'styles'), executionMode: 'fast'});
  const errors = [...issues, ...visual.safeArea.issues, ...visual.textLayout]
    .filter(issue => issue.severity === 'error').map(issue => issue.message);
  errors.push(...checkAssetInput(boardPath));
  if (errors.length) throw new Error(`${board.style.id}: ${errors.join('；')}`);
}

export async function renderStyleSamples(ids, {check = false, parent = path.join(root, '.tmp/style-motion')} = {}) {
  if (ids.some(id => !Object.hasOwn(samples, id)) || !ids.length || new Set(ids).size !== ids.length) throw new Error('请选择已注册且不重复的风格。');
  fs.mkdirSync(parent, {recursive:true});
  const staging = fs.mkdtempSync(path.join(parent, 'render-'));
  console.log('STAGING ' + staging);
  const serveUrl = await bundle({entryPoint:path.join(root,'src/index.ts'), outDir:path.join(staging, 'bundle')});
  const browser = await openBrowser('chrome');
  const results = [];
  try {
    for (const slug of ids) {
      const project = path.join(staging, slug);
      const boardPath = stageSample(slug, project, check);
      const out = path.join(project, 'output');
      fs.mkdirSync(out);
      const board = StoryboardSchema.parse(JSON.parse(fs.readFileSync(boardPath)));
      validateBoard(board, boardPath);
      const video = path.join(out, `${slug}.mp4`), cover = path.join(out, `${slug}.png`);
      const style = StylePackSchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'styles', board.style.id, 'style.json'))));
      const motion = MotionPackSchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'styles', board.style.id, 'motion.json'))));
      const resolved = resolveProductionLock(board, root, project), layout = layoutCollector(board);
      const profile = {purpose: 'visual-preview', showReviewMarker: false, publicSample: true, layoutCheckFrames: layout.frames,
        productionLockHash: resolved.lock.hash, productionLock: resolved.lock, resolvedShotPlan: resolved.plans};
      const inputProps = {storyboard: hydrateLibraryAssets(board, boardPath), styleTokens: createStyleTokens(style, motion, board.project.width, board.project.height, board.font, board.palette), renderProfile: profile};
      const composition = (await getCompositions(serveUrl, {inputProps, puppeteerInstance: browser})).find(c => c.id === 'StoryboardV2');
      if (!composition) throw new Error('Missing controlled composition');
      let last = -1;
      await renderToVerifiedOutput({outputPath: video, outputRoot: out, profile,
        artifactSuffixes: lockFiles,
        prepareArtifacts: async temporary => writeProductionLock(board, productionDirectory(temporary), resolved),
        render: temporary => renderMedia({serveUrl, composition, inputProps, puppeteerInstance: browser, codec: 'h264', muted: true, audioCodec: null,
          outputLocation: temporary, concurrency: 4, crf: 18, x264Preset: 'veryfast', onBrowserLog: layout.onBrowserLog, logLevel: 'error', onProgress: ({progress}) => {
            const bucket = Math.floor(progress * 10); if (bucket !== last) {last = bucket; console.log(`${slug} ${bucket * 10}%`);}
          }}),
        verify: temporary => {
          profile.layoutQa = layout.finish();
          inspectOutput(temporary, board);
          if (resolveProductionLock(board, root, project).lock.hash !== resolved.lock.hash) throw new Error('渲染期间公开样片输入发生变化。');
        }
      });
      await renderCover(boardPath, video, cover);
      const {report} = runQa({storyboardPath: boardPath, videoPath: video, reviewDir: path.join(out, 'review'), executionMode:'fast', outputPurpose:'visual-preview'});
      if (!report.automatedPassed) throw new Error(slug + ' QA ' + report.errors.join(' / '));
      results.push({id:slug, video, cover});
    }
  } finally {await browser.close({silent:true});}
  return results;
}

// Recompute the public input before replacing any file. This also keeps
// alternative regression cases and stale outputs out of the gallery.
export async function installStyleSamples(results) {
  const parent = path.join(root, '.tmp/style-motion');
  fs.mkdirSync(parent, {recursive:true});
  const staging = fs.mkdtempSync(path.join(parent, 'install-'));
  const jobs = results.map(({id, video}) => {
    const project = path.join(staging, id);
    const boardPath = stageSample(id, project);
    const board = StoryboardSchema.parse(JSON.parse(fs.readFileSync(boardPath)));
    validateBoard(board, boardPath);
    const qa = JSON.parse(fs.readFileSync(path.join(path.dirname(video), 'review/qa-report.json')));
    const {profile} = JSON.parse(fs.readFileSync(video + '.render.json'));
    if (!qa.automatedPassed || qa.video !== video || !profile.publicSample || profile.purpose !== 'visual-preview' || profile.showReviewMarker !== false) {
      throw new Error('未通过公开样片检查：' + id);
    }
    assertProductionLock(board, video, undefined, project);
    const {videoSource, posterSource} = styleMediaSources({id});
    return {board, boardPath, project, video, profile, target:path.join(root, videoSource), poster:path.join(root, posterSource)};
  });
  for (const {board, boardPath, project, video, profile, target, poster} of jobs) {
    const resolved = resolveProductionLock(board, root, project);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    await renderToVerifiedOutput({outputPath:target, force:true, profile,
      artifactSuffixes: lockFiles,
      prepareArtifacts: async temporary => writeProductionLock(board, productionDirectory(temporary), resolved),
      render: async temporary => fs.copyFileSync(video, temporary),
      verify: temporary => {
        inspectOutput(temporary, board);
        if (!fs.readFileSync(video).equals(fs.readFileSync(temporary))) throw new Error('样片复制不一致。');
        assertProductionLock(board, video, undefined, project);
      }
    });
    await renderCover(boardPath, target, poster, {force:true});
    if (board.style.id === 'whiteboard') {
      const prefix = target.slice(0, -4);
      fs.copyFileSync(poster, prefix + '-curiosity.png');
      fs.writeFileSync(prefix + '.layout-qa.json', JSON.stringify(profile.layoutQa, null, 2) + '\n');
    }
  }
  execFileSync(process.execPath, [path.join(root, 'scripts/prepare-style-covers.mjs')], {stdio:'inherit'});
}

export async function previewStyleMotion(filters = null) {
  const args = process.argv.slice(2);
  const check = args.includes('--checks'), force = args.includes('--force');
  const allowed = filters ? Object.keys(filters) : ['--checks'];
  if ((check && force) || args.some(a => a !== '--force' && !allowed.includes(a))) {
    throw new Error('请选择有效的风格参数。回归样片不能覆盖公开文件。');
  }
  const selected = allowed.filter(flag => args.includes(flag));
  const ids = filters ? (selected.length ? selected : allowed).map(flag => filters[flag]) : Object.keys(samples);
  const results = await renderStyleSamples(ids, {check});
  if (force) await installStyleSamples(results);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await previewStyleMotion();
