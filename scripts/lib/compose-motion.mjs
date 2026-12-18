import {StoryboardSchema, StoryboardSceneSchema} from '../../src/schemas/storyboard.ts';
import {compileShot, compileStoryboardShots} from '../../src/shots/compile-shot.ts';
import {sourceBar} from '../../src/shots/editorial/geometry.ts';
import {CAPABILITY_MANIFEST} from '../../src/renderer/capability-manifest.ts';
import {imagePlacement} from '../../src/shots/image-led/layout.ts';
import {overlaps} from '../../src/layout/scene-layout.ts';
import {checkContinuity} from '../../src/shots/choreography.ts';
import {resolveShot} from '../../src/shots/catalog.ts';
import {AUXILIARY_CATALOG, sceneAuxiliaries} from '../../src/shots/auxiliary-catalog.ts';
import {compatibleCanvases} from '../../src/shots/compatibility.ts';
import {getSceneTimeline} from '../../src/timeline/scene-timeline.ts';
import {fixedStyleRecipeIds} from '../../library/style-policy.mjs';
import {motionProfile} from './motion-profiles.mjs';

const end = b => b.start + b.duration;
const entering = b => ['enter', 'reveal'].includes(b.action);
const bounds = ({x, y, width, height}) => ({x, y, width, height});
const full = {x: 0, y: 0, width: 1, height: 1};
const imageShots = ['annotated-image', 'scene-narrative'];
const elementShots = [...imageShots, 'editorial-explainer', 'mechanism-map', 'product-showcase'];

function addBeat(scene, target, action, start, duration) {
  let index = scene.beats.length;
  while (scene.beats.some(b => b.id === 'motion-' + index)) index++;
  const beat = {id: 'motion-' + index, target, action, start, duration};
  scene.beats.push(beat);
  return beat;
}

// No added transition, change to the final crop, or inference from similar labels.
// The compiler checks exact data, box, asset, route, duration and source identity.
function carrySubject(scene, previous, id, fps) {
  const {shot} = scene, before = previous.shot, e = shot.elements[id], source = before.elements[id];
  const entry = scene.beats.find(b => b.target === id && entering(b));
  if (!source || !entry || e.entrance || e.carry || source.kind !== e.kind) return false;
  if (e.kind === 'chart') {
    if (scene.layers.find(l => l.id === id)?.label !== previous.layers.find(l => l.id === id)?.label) return false;
    e.carry = bounds(source);
  } else if (e.kind === 'media' || e.kind === 'image') {
    if (scene.layers.find(l => l.id === id)?.asset !== previous.layers.find(l => l.id === id)?.asset) return false;
    const last = before.focus.filter(f => f.target === id).at(-1);
    const crop = last?.crop ?? source.crop ?? full;
    const oldCrop = e.crop ?? full;
    const same = Object.keys(full).every(k => crop[k] === oldCrop[k]);
    if (e.kind === 'image') {
      e.carry = bounds(source);
      entry.duration = Math.max(end(entry), Math.ceil(fps * .6));
      entry.start = 0;
      if (!same && (e.crop || !shot.focus.some(f => f.target === id))) {
        const beat = addBeat(scene, id, 'focus', 0, entry.duration);
        shot.focus.unshift({trigger: beat.id, target: id, pace: 'glide', crop: oldCrop});
      }
      // Keep newly arriving copy clear of a moving subject. Do not move
      // existing focus/draw/highlight anchors or a second image.
      for (const b of scene.beats.filter(b => entering(b) && shot.elements[b.target]?.kind === 'text')) {
        for (let frame = b.start; frame < entry.duration; frame++) {
          if (overlaps(imagePlacement(scene, shot, id, frame), shot.elements[b.target], 3)) b.start = frame + 1;
        }
      }
    } else {
      if (!same && (e.crop || !shot.focus.some(f => f.target === id))) return false;
      e.carry = true;
    }
    e.crop = {...crop};
  } else return false;
  entry.start = 0;
  return true;
}

function dress(scene, profile, repeated) {
  const {shot} = scene;
  let count = 0;
  if (!elementShots.includes(shot.id)) return false;
  for (const [id, e] of Object.entries(shot.elements)) {
    if (e.kind !== 'text' || e.entrance || e.flyFrom) continue;
    const lead = id === shot.slots.items[0];
    const accent = e.color === 'accent' && !lead;
    // Keep prose readable; reserve the strongest cue for the focal item.
    if (!lead && !accent) continue;
    e.entrance = lead !== repeated ? profile.lead : profile.support;
    count++;
  }
  return count > 0;
}

function camera({shot}) {
  if (!elementShots.includes(shot.id)) return false;
  let count = 0;
  for (const focus of shot.focus ?? []) {
    if (!focus.pace) {focus.pace = 'glide'; count++;}
  }
  for (const chart of Object.values(shot.charts ?? {})) {
    if (chart.rescale && !chart.rescale.pace) {chart.rescale.pace = 'screen'; count++;}
  }
  return count > 0;
}

// Change only the interior of an authored interval. Keep every original end
// (including dependencies) and leave the scene, speech and caption clocks alone.
function rhythm(scene, profile, fps, timing) {
  const {shot} = scene;
  let changed = false;
  if (shot.id === 'whiteboard-board') {
    const ordered = [...scene.beats].sort((a, b) => a.start - b.start);
    for (const [i, b] of ordered.entries()) {
      const next = ordered[i + 1];
      if (!next || next.start - end(b) > fps * .55) continue;
      // Preserve the one-pencil travel interval, especially on long jumps.
      const penPoint = (id, last) => {
        const e = shot.elements[id];
        if (!e) return shot.routes[id].points.at(last ? -1 : 0);
        return [e.x + (last ? e.width : 0), e.y + e.height / 2];
      };
      const [x, y] = penPoint(b.target, true), [nx, ny] = penPoint(next.target, false);
      const travel = Math.ceil(fps * Math.min(.5, profile.stagger + Math.hypot(nx - x, ny - y) / 2800));
      const slack = next.start - end(b) - travel;
      const budget = timing.actions[b.action];
      const min = Math.max(Math.ceil(budget.minSec * fps), Math.ceil(b.duration * .88));
      const max = Math.min(Math.ceil(budget.maxSec * fps), Math.floor(b.duration * 1.18));
      const duration = Math.max(min, Math.min(max, b.duration + slack));
      if (duration !== b.duration) {b.duration = duration; changed = true;}
    }
    return changed;
  }
  // These recipes couple their beats (one reveal clock, or text paired with
  // evidence). Changing just one member would break the visual relationship.
  if (['evidence-relay', 'integration-hub', 'type-and-filter', 'unit-dot-regroup'].includes(shot.id)) return false;
  const groups = new Map();
  for (const b of scene.beats) {
    if (!entering(b) || b.state || shot.elements?.[b.target]?.carry || shot.elements?.[b.target]?.flyFrom) continue;
    const group = groups.get(b.start) ?? [];
    group.push(b);
    groups.set(b.start, group);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const priority = b => ['image', 'media'].includes(shot.elements?.[b.target]?.kind) ? 0 : 1;
    group.sort((a, b) => priority(a) - priority(b));
    for (const [i, beat] of group.entries()) {
      const minimum = Math.ceil(timing.actions[beat.action].minSec * fps);
      const shift = Math.min(Math.round(i * profile.stagger * fps), Math.floor(beat.duration * .32), beat.duration - minimum);
      if (shift > 0) {beat.start += shift; beat.duration -= shift; changed = true;}
    }
  }
  return changed;
}

// Overlap the tail of one entrance with the next when the draft uses
// mechanical, back-to-back reveals. Never displace the next action.
function overlapReveals(scene, profile, fps, timing) {
  if (['whiteboard-board', 'word-roll', 'pill-slot-cycle', 'text-column-converge', 'evidence-relay'].includes(scene.shot.id)) return false;
  const beats = scene.beats.filter(entering).sort((a, b) => a.start - b.start);
  let changed = false;
  for (const [index, beat] of beats.entries()) {
    const next = beats[index + 1];
    if (!next || beat.action !== next.action || beat.state || next.state ||
        Math.abs(next.start - end(beat)) > fps * .05 || next.start === beat.start) continue;
    const e = scene.shot.elements?.[beat.target];
    if (e && (e.kind !== 'text' || e.flyFrom)) continue;
    const remaining = Math.ceil(timing.actions[beat.action].maxSec * fps) - beat.duration;
    const slack = Math.min(remaining, Math.floor(next.duration / 3), Math.round(fps * profile.stagger));
    if (slack <= 0 || scene.beats.some(b => !entering(b) && b.start >= end(beat) && b.start < end(beat) + slack)) continue;
    beat.duration += slack;
    changed = true;
  }
  return changed;
}

// Lists and comparisons often have uniform, widely spaced entrances. Let
// the leading item settle more slowly, never consuming the next cue.
function phraseTiming(scene, profile, fps, timing, limit) {
  const {shot} = scene;
  if (!['list-reveal', 'list-stack-press', 'research-stack', 'compare-reveal',
    'timeline-travel', 'network-expand', 'document-conclusions', 'title-to-label',
    'semantic-default', 'document-write'].includes(shot.id)) return false;
  const entries = scene.beats.filter(entering).sort((a, b) => a.start - b.start);
  let changed = false;
  for (const [i, beat] of entries.entries()) {
    if (beat.state || !entries[i + 1] || beat.duration !== entries[i + 1].duration) continue;
    if (scene.beats.some(other => other !== beat && other.start <= beat.start && end(other) > beat.start)) continue;
    const until = Math.min(limit, ...scene.beats.filter(b => b.start > beat.start).map(b => b.start));
    const spare = until - end(beat) - Math.ceil(.12 * fps);
    const extension = Math.min(spare, Math.round(profile.stagger * fps * (i ? .65 : 1)),
      Math.ceil(timing.actions[beat.action].maxSec * fps) - beat.duration);
    if (extension > 0) {beat.duration += extension; changed = true;}
  }
  return changed;
}

function accent(scene, effect, fps, limit) {
  const {shot, beats} = scene;
  const window = Math.round(fps * .46);
  const finish = Math.max(...beats.map(end));
  if (effect === 'paper-tape') {
    if (shot.treatment) return false;
    const focus = beats.find(b => b.action === 'focus');
    for (const target of shot.slots.items) {
      const start = end(beats.find(b => b.target === target && entering(b)));
      if (start + window > (focus?.start ?? limit)) return false;
      addBeat(scene, target, 'tape', start, window);
    }
    shot.treatment = 'masking-tape';
    return true;
  }
  if (effect === 'speed-ramp-freeze') {
    const focus = beats.find(b => b.action === 'focus' && b.target === shot.focusId);
    const duration = Math.ceil(.65 * fps);
    if (!focus || focus.duration < duration + fps * .65) return false;
    shot.effects = [{id: effect, target: shot.focusId}];
    addBeat(scene, shot.focusId, 'highlight', Math.round(focus.start + (focus.duration - duration) / 2), duration);
    return true;
  }
  if (finish + window > limit) return false;
  let target;
  if (effect === 'marker-underline') target = shot.slots.emphasis;
  else if (effect === 'line-boil') target = shot.slots.subject;
  else if (effect === 'mosaic-reframe' && shot.slots.items.length <= 7) target = shot.slots.items[0];
  else if (effect.startsWith('scan')) target = scene.visual.anchorId ?? shot.slots.blocks.at(-1);
  if (!target || beats.some(b => b.target === target && b.action === 'highlight')) return false;
  if (effect !== 'marker-underline') shot.effects = [{id: effect, target}];
  addBeat(scene, target, 'highlight', finish, window);
  return true;
}

export function composeMotion(input) {
  const draft = StoryboardSchema.parse(input);
  if (draft.project.status !== 'draft' || !draft.motionPolicy) throw new Error('需要启用 style-directed-v1 的完整 2.4 草稿。');
  const {motionPolicy, ...board} = draft;
  const style = board.style.id, profile = motionProfile(style), fixed = fixedStyleRecipeIds(style);
  if (!profile) throw new Error('当前风格没有自动编排规则。');
  if (fixed && board.shotRecipes.some(r => !fixed.includes(r.id))) throw new Error('镜头超出该风格的固定范围。');
  board.project.status = 'generated';
  // An invalid source is an error. Only speculative additions may be declined.
  const plans = compileStoryboardShots(board);
  const {fps, width, height} = board.project;
  const canvas = width < height ? 'portrait' : 'landscape';
  const decisions = [];
  for (const [i, {overlapOutFrames}] of getSceneTimeline(board).entries()) {
    let scene = board.scenes[i];
    const previous = board.scenes[i - 1];
    const {id, version} = scene.shot;
    const recipe = resolveShot(id, version);
    const limit = plans[i].stableEndFrame - Math.ceil(recipe.timing.readingSec * fps);
    const applied = [], skipped = [];
    function attempt(label, edit) {
      const candidate = structuredClone(scene);
      if (!edit(candidate)) return;
      try {
        const next = StoryboardSceneSchema.parse(candidate);
        checkContinuity(next, previous);
        compileShot(next, {...board.project, style: board.style, overlapOutFrames});
        scene = next;
        applied.push(label);
      } catch (error) {
        skipped.push({label, reason: error.message});
      }
    }
    const repeated = previous?.shot.id === id;
    if (repeated && !scene.transitionIn && !previous.outro && !previous.transitionOut && elementShots.includes(id)) {
      for (const [key, e] of Object.entries(scene.shot.elements)) {
        if (['image', 'media', 'chart'].includes(e.kind)) attempt('carry/' + key, s => carrySubject(s, previous, key, fps));
      }
    }
    if (id === 'odometer-roll' && scene.shot.growthDots && !scene.shot.growthDots.fromChart &&
        previous?.shot.id === 'editorial-explainer' && !scene.transitionIn && !previous.outro && !previous.transitionOut) {
      const rows = Object.keys(previous.shot.charts).filter(k => previous.shot.charts[k].unitRows);
      if (rows.length === 1) attempt('growthDots', s => {s.shot.growthDots.fromChart = rows[0]; return true;});
    }
    const dots = scene.shot.growthDots;
    if (dots?.fromChart && !dots.sourceBar && previous?.shot.id === 'editorial-explainer') {
      attempt('原位接续点阵', s => {
        s.shot.growthDots.sourceBar = sourceBar(previous.shot, dots.fromChart, dots.total);
        return true;
      });
    }
    const run = repeated ? (decisions[i - 1].run + 1) : 1;
    attempt('入场', s => dress(s, profile, run % 2 === 0));
    attempt('平滑取景', camera);
    attempt(id === 'whiteboard-board' ? '书写与移笔' : '错峰显现', s => rhythm(s, profile, fps, recipe.timing));
    attempt('主次节奏', s => phraseTiming(s, profile, fps, recipe.timing, limit));
    attempt('相邻入场交叠', s => overlapReveals(s, profile, fps, recipe.timing));
    if (id === 'mechanism-map') {
      attempt('路径到达后强调终点', s => {
        const route = [...s.beats].filter(b => b.action === 'draw').sort((a, b) => end(b) - end(a))[0];
        const target = s.connections.find(c => c.id === route?.target)?.to;
        const duration = Math.ceil(fps * .35);
        if (!target || s.beats.some(b => b.action === 'highlight') || end(route) + duration > limit ||
            !['panel', 'gate', 'film'].includes(s.shot.elements[target].kind)) return false;
        addBeat(s, target, 'highlight', end(route), duration);
        return true;
      });
    }
    if (version === '1.2.0' && !sceneAuxiliaries(scene).length && !scene.shot.effects?.length) {
      const effect = profile.accents.find(key => AUXILIARY_CATALOG.some(a => a.id === key && a.hosts.includes(id) && compatibleCanvases(a, style).includes(canvas)));
      if (effect) attempt(effect, s => accent(s, effect, fps, limit));
    }
    const detail = CAPABILITY_MANIFEST.continuousMotion;
    if (version === '1.2.0' && detail.hosts.includes(id) && !scene.shot.motionDetail) {
      attempt('连续动作', s => {
        if (id === 'mechanism-map' && !s.connections.length && !s.beats.some(b => b.action === 'highlight')) return false;
        if (id === 'editorial-explainer' && !Object.values(s.shot.charts).some(c => c.measure || c.unitRows || c.rescale?.pace)) return false;
        if ((imageShots.includes(id) || id === 'product-showcase') && !s.shot.focus.length && !s.connections.length) return false;
        if (id === 'row-embed' && !s.shot.treatment) return false;
        s.shot.motionDetail = detail.version;
        return true;
      });
    }
    board.scenes[i] = scene;
    decisions.push({id: scene.id, run, applied, skipped});
  }
  const final = StoryboardSchema.parse(board);
  const compiled = compileStoryboardShots(final);
  decisions.forEach((d, i) => {d.readFrames = compiled[i].stableEndFrame - compiled[i].completeFrame;});
  return {board: final, decisions, policy: motionPolicy};
}
