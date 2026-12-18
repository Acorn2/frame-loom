import {composeMotion} from '../../scripts/lib/compose-motion.mjs';

// Art direction for these public examples only. The two targets are measured
// on the archived screenshots, not on the current live library.
export function composeShowcase(source) {
  const input = structuredClone(source);
  if (input.style.id === 'studio-frame') {
    const style = input.scenes.find(s => s.id === 'style').shot;
    style.focus[0].verticalDelay = .72;
    style.focus[0].pointer = {mode: 'point', x: .94, y: .824,
      spotlight: {x: .898, y: .789, width: .067, height: .058}};
    const font = input.scenes.find(s => s.id === 'font').shot;
    font.focus[0].pointer = {mode: 'point', x: .05, y: .417,
      spotlight: {x: .035, y: .384, width: .10, height: .053}};
  }
  if (input.style.id === 'retro-zine') {
    const opening = input.scenes[0], compare = input.scenes.find(s => s.id === 'compare');
    opening.shot.charts.figure.measure = 'difference';
    opening.beats.push({id:'measure-gap', target:'figure', action:'highlight', start:106, duration:34});
    compare.shot.charts.zero.unitRows = true;
    compare.beats.push({id:'split-units', target:'zero', action:'highlight', start:165, duration:60});
    compare.shot.charts.cut.measure = 'baseline';
    compare.beats.push({id:'mark-axis', target:'cut', action:'highlight', start:139, duration:32});
  }
  input.motionPolicy = 'style-directed-v1';
  input.project.status = 'draft';
  return composeMotion(input);
}
