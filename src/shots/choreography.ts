import {sourceBar} from './editorial/geometry';
import {z} from 'zod';
import type {StoryboardScene} from '../schemas/storyboard';
import {curves} from './motion';

export const Entrance = z.enum(['rise', 'settle', 'wipe']);
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const glide = (x: number) => {const t = clamp(x); return t * t * (3 - 2 * t);};
// Zero velocity and acceleration at both ends, including a held frame.
export function smoothStep(phase: number) {
  const t = clamp(phase);
  return t * t * t * (10 + t * (6 * t - 15));
}

// Interpolate zoom in log space. Interpolating the viewport edges linearly
// instead makes most of a close-up happen just before the shot settles.
export function lensCrop(a: Box, b: Box, phase: number): Box {
  if (phase <= 0) return a;
  if (phase >= 1) return b;
  const t = smoothStep(phase);
  const width = a.width * (b.width / a.width) ** t, height = a.height * (b.height / a.height) ** t;
  const x = (a.x + a.width / 2) * (1 - t) + (b.x + b.width / 2) * t - width / 2;
  const y = (a.y + a.height / 2) * (1 - t) + (b.y + b.height / 2) * t - height / 2;
  return {x, y, width, height};
}
export function beatPhase(scene: StoryboardScene, target: string, frame: number) {
  const beat = scene.beats.find(b => b.target === target && b.action === 'reveal')!;
  return clamp((frame - beat.start) / beat.duration);
}

export function entranceStyle(mode: z.infer<typeof Entrance> | undefined, phase: number) {
  if (!mode || phase >= 1) return {};
  const t = glide(phase);
  if (mode === 'wipe') return {clipPath: 'inset(0 ' + 100 * (1 - t) + '% 0 0)', opacity: 1};
  if (mode === 'rise') return {transform: 'translateY(' + 42 * (1 - curves.flight(phase)) + 'px)', opacity: glide(phase * 2)};
  return {transform: 'scale(' + (.78 + .22 * curves.back(phase)) + ')', opacity: glide(phase * 3), transformOrigin: 'center center'};
}

// A carried shot stores its own starting bounds. This makes frame zero
// reproducible when seeking, rendering in parallel or reusing a cached clip.
type Box = {x: number; y: number; width: number; height: number};
export function moveBox<T extends Box>(to: T, from: Box | undefined, phase: number): T {
  if (!from || phase >= 1) return to;
  const p = glide(phase), lerp = (k: keyof Box) => from[k] + (to[k] - from[k]) * p;
  return {...to, x: lerp('x'), y: lerp('y'), width: lerp('width'), height: lerp('height')};
}
const sameBox = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
const full = {x: 0, y: 0, width: 1, height: 1};

export function checkContinuity(scene: StoryboardScene, prev?: StoryboardScene) {
  const shot = scene.shot, last = prev?.shot;
  if (shot?.id === 'odometer-roll' && shot.growthDots?.fromChart) {
    const dots = shot.growthDots;
    const chart = last?.id === 'editorial-explainer' ? last.charts[dots.fromChart!] : undefined;
    const values = chart?.metrics.map(key => prev?.layers.find(l => l.id === key)?.value);
    if (dots.sourceBar && last?.id === 'editorial-explainer' && chart?.unitRows &&
        (!last.elements[dots.fromChart!] || !sameBox(dots.sourceBar, sourceBar(last, dots.fromChart!, dots.total)))) {
      throw new Error(scene.id + ' 点阵起点与上一场柱体范围不一致。');
    }
    if (!chart?.unitRows || values?.[0] !== dots.base || values[1] !== dots.total ||
        scene.transitionIn || prev?.outro || scene.beats.find(b => b.target === shot.slots.metric && b.action === 'enter')?.start !== 0) {
      throw new Error(scene.id + ' 增幅点阵必须承接上一场已拆分的图表和相同数值。');
    }
  }
  if (!shot || !('elements' in shot)) return;
  for (const [id, e] of Object.entries(shot.elements)) {
    if (!('carry' in e) || !e.carry) continue;
    const error = () => {throw new Error(scene.id + '.' + id + ' 无法承接上一场，请核对来源、数据、量程、取景、起始框和切换方式。');};
    if (!prev || !last || last.id !== shot.id || scene.transitionIn || prev.outro ||
        scene.beats.find(b => b.target === id && b.action === 'reveal')?.start !== 0) return error();
    if (shot.id === 'editorial-explainer' && last.id === shot.id) {
      const a = last.charts[id], b = shot.charts[id];
      if (!a || a.unitRows || !b || !sameBox(last.elements[id]!, shot.elements[id]!.carry!)) return error();
      const domain = a.rescale?.domain ?? a.domain;
      if (domain.min !== b.domain.min || domain.max !== b.domain.max || a.accent !== b.accent ||
          a.metrics.length !== b.metrics.length || a.metrics.some((key, i) => {
            const l = prev.layers.find(v => v.id === key), r = scene.layers.find(v => v.id === key);
            return key !== b.metrics[i] || !l || !r || l.label !== r.label || l.value !== r.value || l.text !== r.text;
          })) return error();
      const before = last.elements[id]!, after = shot.elements[id]!;
      if (before.barWidth !== after.barWidth || before.axisWidth !== after.axisWidth ||
          before.fontSize !== after.fontSize || before.valueSize !== after.valueSize ||
          before.bodySize !== after.bodySize || before.grid !== after.grid) return error();
    } else if ((shot.id === 'annotated-image' || shot.id === 'scene-narrative') && last.id === shot.id) {
      const before = last.elements[id], after = shot.elements[id]!;
      const crop = last.focus.filter(f => f.target === id).at(-1)?.crop ?? before?.crop ?? full;
      if (!before || before.kind !== 'image' || !sameBox(before, after.carry!) ||
          !sameBox(crop, after.crop ?? full) || before.parts?.length !== after.parts?.length ||
          prev.layers.find(l => l.id === id)?.asset !== scene.layers.find(l => l.id === id)?.asset) return error();
    } else if (shot.id === 'product-showcase' && last.id === shot.id) {
      const before = last.elements[id], after = shot.elements[id]!;
      const focus = last.focus.filter(f => f.target === id).at(-1);
      if (!before || !sameBox(focus?.box ?? before, after) ||
          !sameBox(focus?.crop ?? before.crop ?? full, after.crop ?? full) ||
          prev.layers.find(l => l.id === id)?.asset !== scene.layers.find(l => l.id === id)?.asset) return error();
    } else return error();
  }
}
