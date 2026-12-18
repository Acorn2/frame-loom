import type {StoryboardScene} from '../../schemas/storyboard';
import type {EditorialShot} from './schema';
import {glide, smoothStep} from '../choreography';
import {directionEase} from '../directions/layout';

export const editorialNumber = (value: number) => String(value);
export const editorialTick = (value: number) => String(Number(value.toFixed(3)));
export {editorialChartLayout} from './geometry';
export function editorialDomain(scene: StoryboardScene, shot: EditorialShot, id: string, frame: number) {
  const chart = shot.charts[id]!;
  if (!chart.rescale) return chart.domain;
  const beat = scene.beats.find(b => b.id === chart.rescale!.trigger)!;
  const phase = (frame - beat.start) / beat.duration;
  if (chart.rescale.pace === 'screen') {
    // Interpolate the axis transform (pixels per unit and translation).
    // Linear interpolation of the minimum front-loads most of the travel.
    const a = chart.domain, b = chart.rescale.domain;
    if (phase <= 0) return a;
    if (phase >= 1) return b;
    const t = shot.motionDetail ? smoothStep(phase) : glide(phase);
    const left = (1 - t) / (a.max - a.min), right = t / (b.max - b.min);
    return {min: (left * a.min + right * b.min) / (left + right),
      max: (left * a.max + right * b.max) / (left + right)};
  }
  const p = directionEase(phase);
  return {min: chart.domain.min + (chart.rescale.domain.min - chart.domain.min) * p,
    max: chart.domain.max + (chart.rescale.domain.max - chart.domain.max) * p};
}

// The first frame covers the original bar. Both series retain the same vertical scale.
export function unitCells(count: number, total: number, width: number, height: number, phase: number, continuous = false) {
  const columns = Math.ceil(Math.sqrt(total)), w = width / columns, h = height * columns / count;
  const diameter = Math.min(w, h) * .76;
  return Array.from({length: count}, (_, i) => {
    const row = Math.floor(i / columns), col = i % columns;
    // Open from the baseline in a shallow chevron so corresponding rows
    // on both bars become countable together, even for unequal totals.
    const delay = continuous ? .38 * row * columns / total + .14 * Math.abs((2 * col + 1) / columns - 1)
      : .36 * row * columns / total + .1 * col / columns;
    const t = glide((phase - delay) / (continuous ? .48 : .54));
    const dx = (w - diameter) * t, dy = (h - diameter) * t;
    return {x: col * w + dx / 2, y: -(row + 1) * h + dy / 2, width: w - dx, height: h - dy, rx: diameter * t / 2};
  });
}
