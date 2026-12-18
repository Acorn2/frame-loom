import {imageCropAt} from '../../src/shots/image-led/layout.ts';
import {directionPlacement} from '../../src/shots/directions/layout.ts';
import {getSceneTimeline} from '../../src/timeline/scene-timeline.ts';

// Detect repeated visual states independently of a scene's semantic category.
export function checkMotionQuality(board) {
  const issues = [];
  if (board.schemaVersion !== '2.4') return issues;
  const warn = (id, message) => issues.push({severity: 'warning', path: 'contentQuality.motion.' + id, message: id + ' ' + message});
  for (const [i, scene] of board.scenes.entries()) {
    const prev = board.scenes[i - 1], shot = scene.shot;
    if (shot?.motionDetail && ['annotated-image', 'scene-narrative', 'product-showcase'].includes(shot.id)) {
      // Inspect the same trajectory as the renderer. Normalize to an
      // equivalent 30 fps step so higher frame rates don't hide a fast pan.
      for (const focus of shot.focus) {
        const beat = scene.beats.find(b => b.id === focus.trigger);
        if (!beat || !shot.elements[focus.target]) continue;
        const crop = frame => shot.id === 'product-showcase'
          ? directionPlacement(scene, shot, focus.target, frame).crop
          : imageCropAt(scene, shot, focus.target, frame);
        let a = crop(beat.start), peak = 0, at = beat.start;
        for (let f = beat.start + 1; f <= beat.start + beat.duration; f++) {
          const b = crop(f);
          const step = Math.max(Math.abs(b.x - a.x) / a.width, Math.abs(b.y - a.y) / a.height,
            Math.abs(Math.log(b.width / a.width)), Math.abs(Math.log(b.height / a.height))) * board.project.fps / 30;
          if (step > peak) {peak = step; at = f;}
          a = b;
        }
        if (peak > .09) warn(scene.id, focus.trigger + ' 在场内第 ' + at + ' 帧附近取景变化较快，检查主体是否容易跟随，必要时延长取景或减小跨度。');
      }
    }
    if (!shot || !prev || prev.shot?.id !== shot.id || scene.transitionIn) continue;
    if (shot.id === 'editorial-explainer') {
      for (const [id, chart] of Object.entries(shot.charts)) {
        const before = prev.shot.charts[id];
        if (!before || shot.elements[id]?.carry) continue;
        const values = (s, keys) => keys.map(key => {
          const l = s.layers.find(item => item.id === key);
          return [l?.label, l?.value, l?.text];
        });
        if (JSON.stringify(values(scene, chart.metrics)) === JSON.stringify(values(prev, before.metrics))) {
          warn(scene.id, id + ' 重绘了相同指标。若需要连续阅读，复用上一场终态并标明 carry。');
        }
      }
    }
    if (shot.id === 'product-showcase' && scene.layers.some(l => l.type === 'screenshot' && l.asset &&
        !shot.elements[l.id]?.carry && prev.layers.some(p => p.id === l.id && p.asset === l.asset))) {
      warn(scene.id, '同一张截图又从头进入，核对是否应接续上一场取景。');
    }
    if (['product-showcase', 'annotated-image', 'scene-narrative'].includes(shot.id) && i >= 2 &&
        board.scenes[i - 2].shot?.id === shot.id && board.scenes.slice(i - 2, i + 1).every(s =>
          s.shot.focus?.length === 1 && !s.shot.focus[0].pace && !Object.values(s.shot.elements).some(e => e.parts))) {
      warn(scene.id, '连续三场使用相同的默认取景节奏，检查主动作是否与讲解重点同时出现。');
    }
  }
  return issues;
}

// Editorial prompts, not delivery gates: repeated layouts and reading holds can be intentional.
export function checkContentQuality(storyboard) {
  const issues = checkMotionQuality(storyboard);
  if (storyboard.schemaVersion !== '2.4' || storyboard.scenes.length < 4 || storyboard.project.durationSec < 30) return issues;
  const warn = (path, message) => issues.push({path: `contentQuality.${path}`, message, severity: 'warning'});
  const boards = storyboard.scenes.filter(s => s.shot.id === 'whiteboard-board');
  if (boards.length >= 4) {
    const withoutSubjects = boards.filter(s => !s.layers.some(l => l.type === 'object' && l.asset));
    if (withoutSubjects.length >= boards.length / 2) {
      warn('subjects', `白板有 ${withoutSubjects.length}/${boards.length} 场没有可见插画（${withoutSubjects.map(s => s.id).join('、')}）。核对要观察的对象能否直接看见，保留能独立解释关系的文字图解。`);
    }
  }
  const groups = new Map();
  for (const scene of storyboard.scenes) {
    const key = `${scene.shot.id}/${scene.visual.kind}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  const [dominant, count] = [...groups].sort((a, b) => b[1] - a[1])[0];
  if (count / storyboard.scenes.length >= .8) {
    warn('repetition', `${count}/${storyboard.scenes.length} 场使用同一配方与画面类型（${dominant}）；核对正文是否需要流程、对比、数据或素材表达。不要按分类凑齐；用户限定或内容确有需要时，在 shot-map.md 说明重复理由。`);
  }
  const fps = storyboard.project.fps;
  const titleHolds = getSceneTimeline(storyboard).filter(({scene, overlapOutFrames}) => {
    if (scene.visual.kind !== 'statement' || !scene.layers.length || !scene.layers.every(layer => layer.type === 'label')) return false;
    const lastAction = Math.max(0, ...scene.beats.map(beat => beat.start + beat.duration));
    const contentEnd = scene.durationFrames - Math.max(overlapOutFrames, scene.outro?.fadeFrames ?? 0);
    const hold = contentEnd - lastAction;
    return hold >= 5 * fps && hold / scene.durationFrames >= .6;
  });
  if (titleHolds.length) {
    warn('titleHolds', `${titleHolds.length} 场只有标题文字，动作结束后停留至少 5 秒且占该场至少 60%（${titleHolds.map(({scene}) => scene.id).join('、')}）；字幕变化不等于正文画面解释。按讲解安排关键内容提示，或说明必要阅读停留，勿用装饰动画消除警告。`);
  }
  return issues;
}
