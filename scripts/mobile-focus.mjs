// An author chooses which item a spoken phrase refers to. Cue IDs are stable
// across retiming. Return ordinary focus beats for the existing shot compiler.
export function mobileFocusBeats(scene, bindings, fps) {
  if (!scene.mobile || !['compare','sequence'].includes(scene.visual?.kind) || !Number.isFinite(fps) || fps <= 0) {
    throw new Error('请选择有手机编排的对照或顺序场景和有效帧率。');
  }
  const duration = Math.max(1, Math.round(fps / 3));
  const deadline = scene.durationFrames - Math.ceil(fps * .8);
  const used = new Set();
  let last = 0;
  return bindings.map(({target,cueId,offset = 0}) => {
    const cues = scene.captions.filter(c => c.id === cueId);
    const entry = scene.beats.find(b => b.target === target && b.action === 'enter');
    if (cues.length !== 1 || !entry || !scene.layers.some(l => l.id === target) || used.has(target)) {
      throw new Error(`${scene.id} · 核对字幕和图层 ID，每项只聚焦一次。`);
    }
    if (!Number.isFinite(offset) || offset < 0 || offset >= 1) throw new Error('句内偏移应在 [0,1) 范围。');
    const cue = cues[0];
    const start = Math.max(Math.ceil(entry.start + entry.duration), Math.round(cue.start + (cue.end-cue.start)*offset));
    if (start < last || start + duration > Math.min(deadline, cue.end)) {
      throw new Error(`${scene.id} · ${target} 的聚焦与上一动作重叠或缺少阅读时间，请拆句或调整镜头。`);
    }
    used.add(target);
    last = start + duration;
    return {id:target+'-focus',target,action:'focus',start,duration};
  });
}
