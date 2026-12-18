import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {checkScenePlan, readScenePlan, ScenePlanSchema, scenePlanDocuments} from '../scripts/lib/scene-plan.mjs';
import {checkContentQuality} from '../scripts/lib/content-quality.mjs';
import {checkClickResults} from '../scripts/validate-assets.mjs';
import {checkAssetInput, checkStoryboardInput, checkVisualInput} from '../scripts/lib/preflight.mjs';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {compileStoryboardShots} from '../src/shots/compile-shot.ts';
import {directionPlacement, pointerAt, projectScreen} from '../src/shots/directions/layout.ts';

const project = name => path.resolve('examples/visual-stories', name);
const file = name => path.join(project(name), 'storyboard.json');
const board = name => JSON.parse(fs.readFileSync(file(name)));
const compile = b => compileStoryboardShots(StoryboardSchema.parse(b));

describe('source-bound visual explanations', () => {
  it.each(['search', 'butterfly', 'scale'])('checks the %s sample, including its exported narration and local inputs', name => {
    const b = board(name);
    const issues = checkStoryboardInput(b, {storyboardPath: file(name), styleRoot: path.resolve('styles'), executionMode: 'fast'});
    const visual = checkVisualInput(b);
    expect([...issues, ...visual.textLayout, ...visual.safeArea.issues].filter(x => x.severity === 'error')).toEqual([]);
    expect(checkAssetInput(file(name))).toEqual([]);
    expect(compile(b)).toHaveLength(b.scenes.length);
    const plan = readScenePlan(project(name));
    const docs = scenePlanDocuments(plan);
    expect(docs['scene-review.md']).toContain('静音看画面');
    expect(docs['script.md']).not.toContain('静音看画面');
    const row = plan.scenes.find(r => r.evidence);
    row.evidence.layers.push(row.evidence.layers[0]);
    expect(ScenePlanSchema.safeParse(plan).success).toBe(false);
  });

  it.each([
    ['butterfly', 'ending', s => {s.layers.find(l => l.type === 'object').type = 'node';}],
    ['search', 'change', s => {s.shot.focus.find(item => item.pointer?.mode === 'click').pointer.mode = 'point';}],
    ['search', 'change', (s, b) => {b.scenes[4].layers.find(l => l.asset).asset = s.layers.find(l => l.asset).asset;}],
    ['search', 'opening', s => {s.shot.focus.find(item => item.pointer).pointer.mode = 'click';}],
    ['scale', 'change', s => {s.shot.charts.chart0.rescale.domain.min = 80;}]
  ])('rejects a missing or misleading demonstration in %s / %s', (name, id, change) => {
    const b = board(name);
    change(b.scenes.find(s => s.id === id), b);
    expect(checkScenePlan(project(name), b).map(issue => issue.path)).toContain('scene-plan.' + id + '.evidence');
  });

  it('rejects a missing result or a renamed copy of the same screenshot even without a scene plan', () => {
    const scenes = board('search').scenes;
    expect(checkClickResults(scenes, file => file)).toEqual([]);
    expect(checkClickResults(scenes, () => 'same-bytes')).toHaveLength(1);
    expect(checkClickResults(scenes.slice(0, 4), file => file)).toHaveLength(1);
  });

  it('preserves the source-relative hit point through camera travel and letterboxing', () => {
    const s = board('search').scenes[3], f = s.shot.focus.find(item => item.pointer?.mode === 'click'), beat = s.beats.find(b => b.id === f.trigger);
    const at = t => pointerAt(s, s.shot, f.target, t);
    expect(at(beat.start - 1)).toBeUndefined();
    expect(at(beat.start + beat.duration)).toBeUndefined();
    expect(at(beat.start + beat.duration / 2)).toMatchObject({...f.pointer, t: .5});
    const size = {width: 1200, height: 600};
    const crop = {x: .25, y: .25, width: .5, height: .5};
    expect(projectScreen(size, crop, 600, 600)).toEqual({width: 1200, height: 600, left: -300, top: 0});
    const end = directionPlacement(s, s.shot, f.target, beat.start + beat.duration);
    expect(end).toMatchObject(f.box);
    const img = projectScreen(size, end.crop, end.width, end.height - 34);
    expect(img.left + img.width * f.pointer.x).toBeGreaterThan(0);
    expect(img.top + img.height * f.pointer.y).toBeLessThan(end.height - 34);
  });

  it.each(['outside', 'short', 'extra'])('refuses %s pointer declarations', reason => {
    const b = board('search'), s = b.scenes[3], f = s.shot.focus.find(item => item.pointer);
    if (reason === 'outside') f.pointer.y = 0;
    if (reason === 'short') s.beats.find(x => x.id === f.trigger).duration = 10;
    if (reason === 'extra') f.pointer.label = 'fake control';
    expect(() => compile(b)).toThrow();
  });

  it('flags a long whiteboard with just an opening sticker without blocking legitimate diagrams', () => {
    const b = board('butterfly');
    for (const [i, s] of b.scenes.entries()) {
      s.shot.id = 'whiteboard-board';
      if (i > 0) s.layers = s.layers.filter(l => !l.asset);
    }
    expect(checkContentQuality(b)).toContainEqual(expect.objectContaining({severity:'warning', path:'contentQuality.subjects', message:expect.stringContaining('5/6')}));
    expect(checkContentQuality({...b, schemaVersion:'2.3'})).toEqual([]);
  });
});
