import fs from 'node:fs';
import path from 'node:path';
import {projectRoot} from '../../scripts/lib/style-catalog.mjs';
import {DEMO_BRAND} from '../../src/branding/config.ts';
import {recommendedFont} from '../../src/fonts/catalog.ts';
import {composeMotion} from '../../scripts/lib/compose-motion.mjs';
import {composeShowcase} from './compose.mjs';

export const samples = {
  whiteboard: 'whiteboard-original',
  'annotated-reasoning': 'shot-recipes/annotated-image',
  'editorial-typography': 'shot-recipes/scene-narrative',
  'retro-zine': 'shot-recipes/editorial-explainer',
  'signal-noir': 'shot-recipes/mechanism-map',
  'studio-frame': 'shot-recipes/product-showcase',
  signal: 'style-motion/signal',
  'archive-grid': 'style-motion/archive-grid',
  scatterbrain: 'style-motion/scatterbrain'
};

// Second full-length case for each style. These are regression inputs only.
// In particular the upstream whiteboard reference never enters public media.
const checks = {
  whiteboard: 'whiteboard-reference',
  'annotated-reasoning': 'visual-stories/butterfly',
  'editorial-typography': 'visual-stories/butterfly',
  'retro-zine': 'visual-stories/scale',
  'studio-frame': 'visual-stories/search',
  'signal-noir': 'style-motion/signal',
  signal: 'style-motion/archive-grid',
  'archive-grid': 'style-motion/scatterbrain',
  scatterbrain: 'style-motion/signal'
};

function composeCheck(id, board) {
  if (board.style.id !== id) {
    board.style.id = id;
    board.font = recommendedFont(id);
    if (id === 'editorial-typography') {
      // Retain the same art, copy and clock while removing annotation-only
      // routes. The narrative shot has no callout layer.
      board.shotRecipes.find(r => r.id === 'annotated-image').id = 'scene-narrative';
      for (const scene of board.scenes) {
        scene.shot.id = 'scene-narrative';
        delete scene.shot.annotations;
        scene.beats = scene.beats.filter(b => !scene.connections.some(c => c.id === b.target));
        scene.connections = [];
      }
    }
  }
  board.project.status = 'draft';
  board.motionPolicy = 'style-directed-v1';
  return composeMotion(board);
}

export function planSample(id, check = false) {
  if (!Object.hasOwn(samples, id)) throw new Error('未知公开风格。');
  const source = path.join(projectRoot, 'examples', check ? checks[id] : samples[id]);
  const original = JSON.parse(fs.readFileSync(path.join(source, 'storyboard.json')));
  if (!check && original.style.id !== id) throw new Error('公开分镜风格不一致。');
  const plan = check ? composeCheck(id, original) : composeShowcase(original);
  return {source, ...plan};
}

// Stage only public source files. Never copy output, local audio, approval
// records, a private brand configuration or cached production metadata.
export function stageSample(id, directory, check = false) {
  const {source, board, decisions} = planSample(id, check);
  fs.mkdirSync(directory, {recursive:true});
  for (const name of ['assets', 'scene-plan.json', 'scene-review.md', 'script.md', 'asset-manifest.json', 'project-input.json', 'source.md', 'source-imagegen-requests.json',
    'source-imagegen-bytes.json', 'illustration-plan.json', 'illustration-prompts.json', 'imagegen-requests.json', 'capture-sources.json']) {
    const file = path.join(source, name);
    if (fs.existsSync(file)) fs.cpSync(file, path.join(directory, name), {recursive:true});
  }
  const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n', {flag:'wx'});
  write('config.json', {schemaVersion:'1.0', brand:DEMO_BRAND});
  write('storyboard.json', board);
  write('decisions.json', decisions);
  return path.join(directory, 'storyboard.json');
}
