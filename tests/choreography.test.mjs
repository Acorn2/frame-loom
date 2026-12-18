import fs from 'node:fs';
import {describe, it, expect} from 'vitest';
import {motionPlan} from '../scripts/plan-motion.mjs';
import {checkMotionQuality} from '../scripts/lib/content-quality.mjs';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {compileStoryboardShots} from '../src/shots/compile-shot.ts';
import {checkContinuity, moveBox} from '../src/shots/choreography.ts';
import {editorialDomain, unitCells} from '../src/shots/editorial/layout.ts';
import {partPose, imagePlacement} from '../src/shots/image-led/layout.ts';

const read = (name, file = 'storyboard') => JSON.parse(fs.readFileSync('examples/visual-stories/' + name + '/' + file + '.json'));
const compile = b => compileStoryboardShots(StoryboardSchema.parse(b));

describe('cross-shot continuity', () => {
  it('takes the start box from the previous shot even for an isolated render', () => {
    const scenes = read('scale').scenes;
    const to = scenes[4].shot.elements.chart0;
    expect(moveBox(to, to.carry, 0)).toMatchObject(to.carry);
    expect(moveBox(to, to.carry, .5).x).toBe((to.x + to.carry.x) / 2);
    expect(moveBox(to, to.carry, 1)).toEqual(to);
    expect(() => checkContinuity(scenes[1])).toThrow(/无法承接/);
  });

  it.each([
    ['scale', 1, s => {s.layers.find(l => l.id === 'chart0-a').value = '91';}],
    ['scale', 2, s => {s.shot.elements.chart0.carry.x++;}],
    ['scale', 4, s => {s.shot.charts.chart0.domain.min = 10;}],
    ['search', 3, s => {s.shot.elements.screen.crop.x -= .01;}],
    ['search', 3, s => {s.layers.find(l => l.id === 'screen').asset = 'assets/other.png';}],
    ['search', 3, s => {s.beats.find(b => b.target === 'screen').start++;}]
  ])('rejects mismatched %s carry into scene %i', (name, i, mutate) => {
    const board = read(name);
    mutate(board.scenes[i]);
    expect(() => compile(board)).toThrow(/无法承接/);
  });

  it('eases screen position in place of the numeric lower bound', () => {
    const s = read('scale').scenes[3], beat = s.beats.find(b => b.id === 'axis');
    const position = t => {
      const d = editorialDomain(s, s.shot, 'chart0', beat.start + beat.duration * t);
      return (90 - d.min) / (d.max - d.min);
    };
    const progress = t => (position(t) - position(0)) / (position(1) - position(0));
    expect(progress(.25)).toBeCloseTo(.15625);
    expect(progress(.5)).toBeCloseTo(.5);
  });

  it('checks the source, timing, and arithmetic of a copied value and a count', () => {
    for (const mutate of [
      b => {b.scenes[1].layers.find(l => l.id === 'first').label = '91';},
      b => {b.scenes[1].beats.find(l => l.id === 'first-in').start = 12;},
      b => {b.scenes[5].shot.growthDots.base = 0;},
      b => {b.scenes[5].shot.growthDots.total = 121;},
      b => {b.scenes[5].layers[0].value = '10.0';}
    ]) {
      const b = read('scale');
      mutate(b);
      expect(() => compile(b)).toThrow();
    }
  });
});

describe('segmented illustration', () => {
  it('mirrors the two wings, returning to rest before annotations', () => {
    const board = read('butterfly');
    const [left, right] = board.scenes[4].shot.elements.butterfly.parts;
    expect(partPose(left, .375).hinge).toBe(67);
    expect(partPose(right, .375).hinge).toBe(-67);
    for (const t of [-1, 0, 1, 2]) expect(partPose(left, t).hinge).toBeCloseTo(0);
    expect(compile(board)[4].checkpoints.filter(c => c.id.includes('-part-'))).toHaveLength(15);
  });

  it.each([
    s => {s.shot.elements.chrysalis.parts.pop();},
    s => {s.beats.find(b => b.id === 'zoom').duration = 10;},
    s => {s.beats.find(b => b.id === 'mark-draw').start = 100;}
  ])('rejects invalid motion or premature annotations', mutate => {
    const b = read('butterfly');
    mutate(b.scenes[3]);
    expect(() => compile(b)).toThrow();
  });
});

describe('motion shortlist', () => {
  it('respects exact versions, orientation, fixed styles and manual selection', () => {
    const b = read('scale'), plan = read('scale', 'scene-plan');
    const ids = () => motionPlan(plan, b).scenes.at(-1).candidates.map(c => c.id);
    expect(ids()[0]).toBe('odometer-roll');
    expect(motionPlan(plan, b).scenes[4].handoff).toContain('拆点');
    expect(motionPlan(plan, b).scenes[5].handoff).toContain('新增行');
    b.shotRecipes.pop();
    expect(ids()).toEqual(['editorial-explainer']);
    b.project.width = 720;
    expect(ids()).toEqual([]);
    b.project.width = 1920;
    b.shotRecipes[0].version = '9.9.9';
    expect(ids()).toEqual([]);
    const ill = read('butterfly');
    const planIll = read('butterfly', 'scene-plan');
    expect(motionPlan(planIll, ill).scenes[5].handoff).toContain('缩放移位');
    expect(motionPlan(planIll, ill).scenes[4].handoff).toContain('绕轴开合');
    expect(motionPlan(planIll, {...ill, scenes: []}).scenes[4].handoff).toContain('观察对象');
    ill.shotRecipes.push(...read('scale').shotRecipes);
    expect(motionPlan(read('butterfly', 'scene-plan'), ill).scenes[2].candidates.map(c => c.id)).toContain('annotated-image');
    expect(motionPlan(plan, ill).scenes[3].candidates).toEqual([]);
  });

  it('reports repeated entrances across semantic categories without failing a clean carry', () => {
    for (const [name, index, id] of [['scale', 1, 'chart0'], ['search', 3, 'screen']]) {
      const board = read(name);
      expect(checkMotionQuality(board)).toEqual([]);
      const s = board.scenes[index];
      delete s.shot.elements[id].carry;
      expect(checkMotionQuality(board)).toContainEqual(expect.objectContaining({severity: 'warning', path: 'contentQuality.motion.' + s.id}));
    }
  });
});

describe('transferring the viewer’s focus', () => {
  it('turns a complete bar into equal-size dots without changing the number of units', () => {
    const initial = unitCells(100, 100, 180, 320, 0);
    expect(initial).toHaveLength(100);
    expect(initial[0]).toMatchObject({x: 0, y: -32, width: 18, height: 32, rx: 0});
    expect(initial.at(-1)).toMatchObject({x: 162, y: -320});
    const end = unitCells(100, 100, 180, 320, 1);
    expect(end.slice(0, 90)).toEqual(unitCells(90, 100, 180, 288, 1));
    expect(end.every(dot => Math.abs(dot.width - dot.height) < .001 && dot.rx === dot.width / 2)).toBe(true);
    expect(new Set(end.slice(90).map(dot => dot.y)).size).toBe(1);
  });

  it.each(['truncated', 'partial', 'wrongChart', 'wrongTotal', 'tooFast', 'unsplit'])('rejects %s unit transfers', reason => {
    const b = read('scale'), result = b.scenes[4], ending = b.scenes[5];
    if (reason === 'truncated') result.shot.charts.chart1.unitRows = true;
    if (reason === 'partial') {
      result.layers.find(l => l.id === 'chart0-a').value = 89;
      delete result.shot.elements.chart0.carry;
    }
    if (reason === 'wrongChart') ending.shot.growthDots.fromChart = 'chart1';
    if (reason === 'wrongTotal') {
      ending.shot.growthDots.total = 108;
      ending.layers[0].value = '20.0';
    }
    if (reason === 'tooFast') result.beats.find(b => b.id === 'split-units').duration = 12;
    if (reason === 'unsplit') {
      delete result.shot.charts.chart0.unitRows;
      result.beats = result.beats.filter(b => b.id !== 'split-units');
    }
    expect(() => compile(b)).toThrow(/拆点|承接|标尺/);
  });

  it('moves one layered illustration from the previous framing into the overview', () => {
    const b = read('butterfly'), s = b.scenes[5], image = s.shot.elements.butterfly;
    const at = frame => imagePlacement(s, s.shot, 'butterfly', frame);
    const duration = s.beats.find(x => x.target === 'butterfly' && x.action === 'reveal').duration;
    expect(at(0)).toMatchObject(image.carry);
    expect(at(duration / 2).width).toBeCloseTo((image.width + image.carry.width) / 2);
    expect(at(duration)).toEqual(image);
    expect(() => compile(b)).not.toThrow();
  });

  it.each(['layer', 'position', 'asset', 'occlusion'])('prevents a carry with invalid %s', reason => {
    const b = read('butterfly'), s = b.scenes[5], image = s.shot.elements.butterfly;
    if (reason === 'position') image.carry.width++;
    if (reason === 'layer') image.parts.pop();
    if (reason === 'asset') s.layers.find(l => l.id === 'butterfly').asset = 'assets/butterfly.png';
    if (reason === 'occlusion') s.beats.find(x => x.target === 'title').start = 0;
    expect(() => compile(b)).toThrow(/承接|遮挡/);
  });

  it.each(['miss', 'crop', 'duration'])('rejects spotlight %s errors', reason => {
    const b = read('search'), s = b.scenes[3], f = s.shot.focus[0];
    if (reason === 'miss') f.pointer.spotlight.width = .01;
    if (reason === 'crop') f.pointer.spotlight.height = .5;
    if (reason === 'duration') s.beats.find(b => b.id === f.trigger).duration = 20;
    expect(() => compile(b)).toThrow(/聚光区域/);
  });
});
