import fs from 'node:fs';
import {describe, expect, it} from 'vitest';
import {composeMotion} from '../scripts/lib/compose-motion.mjs';
import {checkMotionQuality} from '../scripts/lib/content-quality.mjs';
import {compileStoryboardShots} from '../src/shots/compile-shot.ts';
import {lensCrop} from '../src/shots/choreography.ts';
import {editorialDomain, unitCells} from '../src/shots/editorial/layout.ts';
import {gridOrigin} from '../src/shots/shortlist/DataP1.tsx';
import {brakePosition} from '../src/shots/p2/P2Scene.tsx';
import {liftedTip, travelTip} from '../src/shots/whiteboard-board/drawing.ts';
import {partPose} from '../src/shots/image-led/layout.ts';
import {pointerAt} from '../src/shots/directions/layout.ts';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';

function draft(name) {
  const b = JSON.parse(fs.readFileSync('examples/visual-stories/' + name + '/storyboard.json'));
  b.project.status = 'draft';
  b.motionPolicy = 'style-directed-v1';
  return b;
}

describe('continuous style motion', () => {
  it('retains each unit in its original position across the cut and rejects a stale origin', () => {
    const b = draft('scale');
    const {board} = composeMotion(b);
    const {sourceBar, total} = board.scenes.at(-1).shot.growthDots;
    const cells = unitCells(total, total, sourceBar.width, sourceBar.height, 1, true);
    expect(cells).toHaveLength(100);
    for (const [index, cell] of cells.entries()) {
      const point = gridOrigin(sourceBar, total, index);
      expect(point.x).toBeCloseTo(sourceBar.x + cell.x + cell.width / 2);
      expect(point.y).toBeCloseTo(sourceBar.y + sourceBar.height + cell.y + cell.height / 2);
      expect(point.r).toBeCloseTo(cell.rx);
    }
    const plan = compileStoryboardShots(board).at(-1);
    expect(plan.checkpoints).toContainEqual({id:'dots-origin',frame:0});
    sourceBar.x++;
    expect(() => compileStoryboardShots(board)).toThrow(/柱体范围/);
    expect(b.scenes.at(-1).shot.growthDots.sourceBar).toBeUndefined();
  });

  it('eases rescaling at both ends without changing the displayed domain endpoints', () => {
    const {board} = composeMotion(draft('scale'));
    const s = board.scenes[3], chart = s.shot.charts.chart0;
    const axis = s.beats.find(b => b.id === chart.rescale.trigger);
    const at = f => editorialDomain(s, s.shot, 'chart0', axis.start + axis.duration * f);
    expect(at(0)).toEqual(chart.domain);
    expect(at(1)).toEqual(chart.rescale.domain);
    const y = t => (90 - at(t).min) / (at(t).max - at(t).min);
    expect((y(.25)-y(0))/(y(1)-y(0))).toBeCloseTo(.103515625);
  });

  it('keeps the previous route for old inputs and rejects an unbound source', () => {
    const b = draft('scale');
    const {board} = composeMotion(b);
    delete board.scenes.at(-1).shot.growthDots.fromChart;
    expect(() => compileStoryboardShots(board)).toThrow(/来源柱体/);
    const original = StoryboardSchema.parse(b);
    expect(original.scenes.every(s => !s.shot.motionDetail)).toBe(true);
    expect(compileStoryboardShots(original).at(-1).checkpoints.some(c => c.id === 'dots-origin')).toBe(false);
  });

  it('keeps the zoom inside the source, with symmetric log magnification and exact endpoints', () => {
    const full = {x:0,y:0,width:1,height:1}, crop = {x:.75,y:.5,width:.25,height:.25};
    expect(lensCrop(full,crop,0)).toEqual(full);
    expect(lensCrop(full,crop,.5).width).toBeCloseTo(.5);
    expect(lensCrop(full,crop,1)).toEqual(crop);
    for (let i = 0; i <= 100; i++) {
      const p = lensCrop(full,crop,i/100);
      expect(p.x + p.width).toBeLessThanOrEqual(1.000001);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.width).toBeCloseTo(lensCrop(crop,full,1-i/100).width);
    }
  });

  it('keeps the pointer approach stable and samples click contact and release', () => {
    const {board} = composeMotion(draft('search'));
    const scene = board.scenes[3];
    const click = scene.shot.focus[1];
    const beat = scene.beats.find(b => b.id === click.trigger);
    for (const t of [.2,.5,.87]) expect(pointerAt(scene,scene.shot,click.target,beat.start+t*beat.duration).landing).toEqual(click.crop);
    expect(compileStoryboardShots(board)[3].checkpoints.map(c=>c.id)).toContain(click.trigger+'-motion-89');
    expect(checkMotionQuality(board)).toEqual([]);
    beat.duration = 4;
    expect(checkMotionQuality(board).some(w => w.message.includes('取景变化较快'))).toBe(true);
  });

  it('separates translation axes and keeps articulated pairs mirrored and at rest at both boundaries', () => {
    const {board} = composeMotion(draft('butterfly'));
    const [left,right] = board.scenes[4].shot.elements.butterfly.parts;
    const segment = board.scenes[2].shot.elements.caterpillar.parts[1];
    expect(partPose(segment,.25,true).x).toBeCloseTo(0);
    expect(partPose(segment,.25,true).y).toBeCloseTo(segment.travel[1]);
    for (const t of [0,.2,.37,.62,1]) {
      expect(partPose(left,t,true).hinge).toBeCloseTo(-partPose(right,t,true).hinge);
      if (t === 0 || t === 1) expect(partPose(left,t,true).hinge).toBeCloseTo(0);
    }
  });

  it('holds the right row and smoothly resumes even on a long scroll', () => {
    const motion = {start:0,duration:100}, hold = {start:40,duration:20};
    const at = frame => brakePosition(frame,motion,hold,7);
    expect(at(0)).toBe(0);
    expect(at(100)).toBe(1);
    expect(at(40)).toBe(at(60));
    expect(700 - 510*at(40)).toBeLessThan(338);
    expect(at(40)-at(39)).toBeLessThan(.002);
    expect(at(61)-at(60)).toBeLessThan(.002);
  });

  it('returns the pencil to the next line without drawing during travel', () => {
    const a = {x:600,y:200}, b = {x:300,y:270};
    const stages = [{first:b,last:a,start:0,duration:10},{first:b,last:a,start:20,duration:20}];
    expect(liftedTip(a,b,0)).toEqual(a);
    expect(travelTip(15,stages,30,true).y).toBeLessThan(235);
    expect(travelTip(20,stages,30,true)).toEqual(b);
    expect(travelTip(15,stages,30)).toEqual({x:450,y:235});
  });
});
