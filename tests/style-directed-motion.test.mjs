import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {describe, expect, it} from 'vitest';
import {initProject} from '../scripts/init-project.mjs';
import {promoteDraftStoryboard} from '../scripts/produce.mjs';
import {composeMotion} from '../scripts/lib/compose-motion.mjs';
import {motionPlan} from '../scripts/plan-motion.mjs';
import {SHOT_CATALOG} from '../src/shots/catalog.ts';
import {sceneAuxiliaries} from '../src/shots/auxiliary-catalog.ts';
import {compileStoryboardShots} from '../src/shots/compile-shot.ts';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';

const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const policy = 'style-directed-v1';
function draft(name, style) {
  const dir = name === 'whiteboard-original' ? name : 'shot-recipes/' + name;
  const b = read('examples/' + dir + '/storyboard.json');
  if (style) b.style.id = style;
  b.project.status = 'draft';
  b.shotRecipes ??= [{id: name, version: b.scenes[0].shot.version}];
  b.motionPolicy = policy;
  return b;
}

describe('style-directed 2.4 authoring', () => {
  it.each([
    ['whiteboard-original', 'whiteboard', '书写与移笔'],
    ['annotated-image', 'annotated-reasoning', 'carry/picture'],
    ['scene-narrative', 'editorial-typography', 'carry/picture'],
    ['editorial-explainer', 'retro-zine', '平滑取景'],
    ['mechanism-map', 'signal-noir', '路径到达后强调终点'],
    ['product-showcase', 'studio-frame', '平滑取景'],
    ['scroll-brake', 'signal', 'speed-ramp-freeze'],
    ['document-write', 'archive-grid', 'scan-bracket-sweep'],
    ['row-embed', 'scatterbrain', 'paper-tape']
  ])('compiles %s for %s without changing content or duration', (name, style, action) => {
    const b = draft(name, style);
    if (name === 'document-write') {
      b.project.durationFrames = b.scenes[0].durationFrames = 180;
      b.project.durationSec = 6;
    }
    if (name === 'row-embed') {
      delete b.scenes[0].shot.treatment;
      b.scenes[0].beats = b.scenes[0].beats.filter(x => x.action !== 'tape');
    }
    const source = structuredClone(b);
    const {board, decisions} = composeMotion(b);
    expect(b).toEqual(source);
    expect(promoteDraftStoryboard(b)).toEqual(board);
    expect(board.motionPolicy).toBeUndefined();
    expect(decisions.flatMap(d => d.applied)).toContain(action);
    expect(board.scenes.some(s => s.shot.motionDetail === 'continuous-v1')).toBe(true);
    const plans = compileStoryboardShots(board);
    for (const [i, s] of board.scenes.entries()) {
      const original = StoryboardSchema.parse(source).scenes[i];
      for (const key of ['layers','narration','captions','durationFrames','connections','transitionIn']) expect(s[key]).toEqual(original[key]);
      expect(s.shot.slots).toEqual(original.shot.slots);
      expect(decisions[i].readFrames).toBe(plans[i].stableEndFrame - plans[i].completeFrame);
      if (s.shot.id === 'whiteboard-board') {
        const beats = [...s.beats].sort((a,b) => a.start - b.start);
        expect(beats.slice(1).every((beat,j) => beats[j].start + beats[j].duration <= beat.start)).toBe(true);
      }
    }
    if (style === 'studio-frame') expect(decisions.some(d => d.skipped.some(s => /遮挡/.test(s.reason)))).toBe(true);
    if (['signal', 'archive-grid', 'scatterbrain'].includes(style)) expect(sceneAuxiliaries(board.scenes[0]).map(a => a.id)).toContain(action);
  });

  it('respects authored focus, timing constraints and existing effects', () => {
    const b = draft('document-write', 'archive-grid');
    expect(composeMotion(b).board.scenes[0].shot.effects).toBeUndefined();
    const supplied = draft('row-embed', 'scatterbrain');
    expect(composeMotion(supplied).board.scenes[0].beats).toEqual(supplied.scenes[0].beats);
    const old = draft('scene-narrative');
    delete old.motionPolicy;
    expect(promoteDraftStoryboard(old).scenes).toEqual(StoryboardSchema.parse(old).scenes);
    const unchanged = promoteDraftStoryboard(old);
    expect(promoteDraftStoryboard(unchanged)).toEqual(unchanged);
    expect(() => composeMotion({...unchanged, motionPolicy: policy})).toThrow();
  });

  it('keeps paired events synchronized and rejects broken inputs before trying any actions', () => {
    const b = draft('evidence-relay');
    expect(composeMotion(b).board.scenes[0].beats).toEqual(b.scenes[0].beats);
    b.scenes[0].beats[0].duration = 10000;
    expect(() => composeMotion(b)).toThrow();
    expect(() => composeMotion(draft('whiteboard-process','whiteboard'))).toThrow(/固定范围/);
  });

  it('ranks by style and diversifies repeated unbound tasks within a manual pool', () => {
    const b = draft('document-write');
    b.shotRecipes = ['document-write','paper-title','concept-matrix','row-embed'].map(id => ({id, version: SHOT_CATALOG.find(r => r.id === id).version}));
    b.scenes = [];
    const plan = {scenes:['a','b'].map(id => ({kind:'statement', id}))};
    for (const [style, first] of [['retro-zine','paper-title'],['archive-grid','concept-matrix'],['scatterbrain','row-embed']]) {
      b.style.id = style;
      const [a, next] = motionPlan(plan, b).scenes;
      expect(a.recommended).toBe(first);
      expect(next.recommended).not.toBe(first);
      expect(a.candidates.every(c => b.shotRecipes.some(r => r.id === c.id))).toBe(true);
    }
  });

  it('composes a new draft via the CLI, preserving both draft and any existing formal board', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'frame-loom-motion-'));
    try {
      const dir = initProject(['motion-test','--style','retro-zine','--shots','editorial-explainer,odometer-roll','--projects-dir',root]);
      const file = path.join(dir,'storyboard.draft.json'), target = path.join(dir,'storyboard.json');
      const fresh = read(file);
      expect(fresh.motionPolicy).toBe(policy);
      const b = read('examples/visual-stories/scale/storyboard.json');
      b.motionPolicy = fresh.motionPolicy;
      b.project.status = 'draft';
      delete b.scenes[1].shot.elements.chart0.carry;
      for (const doc of ['scene-plan.json','script.md','scene-review.md','source.md']) fs.copyFileSync('examples/visual-stories/scale/' + doc,path.join(dir,doc));
      fs.writeFileSync(file,JSON.stringify(b));
      const run = (...args) => spawnSync(process.execPath,['--import','tsx/esm','scripts/plan-motion.mjs',dir,'--json',...args],{encoding:'utf8'});
      const preview = run();
      expect(preview.status, preview.stderr).toBe(0);
      expect(JSON.parse(preview.stdout).decisions[1].applied).toContain('carry/chart0');
      expect(fs.existsSync(target)).toBe(false);
      const generated = run('--compose');
      expect(generated.status, generated.stderr).toBe(0);
      expect(read(target)).toEqual(promoteDraftStoryboard(b));
      expect(read(file)).toEqual(b);
      const before = fs.readFileSync(target,'utf8');
      expect(run('--compose').status).not.toBe(0);
      expect(fs.readFileSync(target,'utf8')).toBe(before);
    } finally {
      fs.rmSync(root,{recursive:true,force:true});
    }
  }, 20000);
});
