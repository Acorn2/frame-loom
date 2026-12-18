import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {getSceneTimeline} from '../src/timeline/scene-timeline.ts';
import {assertProjectOutput, writeProjectFile, writeProjectJson} from './lib/project-files.mjs';
import {reviewCandidate} from './lib/review-candidate.mjs';
import {inspectOutput} from './inspect-output.mjs';
import {balancedSum, supportsFpsMode} from './extract-review-frames.mjs';

// Match each author-selected focus to the phrase actually playing at its midpoint.
// Make the binding visible for human review, without inferring meaning from a keyword.
export function phoneReview(board) {
  const {width,height,fps} = board.project;
  if (width * 16 !== height * 9) throw new Error('手机审片仅支持 9:16。');
  const notes = [];
  const samples = [];
  for (const {scene,startFrame} of getSceneTimeline(board)) {
    const focus = scene.beats.filter(b => b.action === 'focus');
    const frames = new Set([Math.min(scene.durationFrames - 1, Math.round(fps * .7)), Math.floor(scene.durationFrames * .5), Math.floor(scene.durationFrames * .9)]);
    const stops = [0, ...scene.beats.map(b => b.start + b.duration), scene.durationFrames].sort((a,b) => a-b);
    if (stops.some((t,i) => i && t-stops[i-1] > fps*5)) notes.push(`${scene.id} · 动作间隔超过 5 秒，核对是否需要这段停留。`);
    for (const beat of focus) frames.add(Math.floor(beat.start + beat.duration / 2));
    for (const cue of scene.captions) {
      if (scene.mobile && [...cue.text].length > 19) notes.push(`${scene.id} · ${cue.id} 在 360 像素宽预览下可能小于 15 像素，请拆句。`);
    }
    for (const f of [...frames].sort((a,b)=>a-b)) {
      const cue = scene.captions.find(c => c.start <= f && c.end > f);
      const beat = focus.find(b => Math.floor(b.start+b.duration/2) === f);
      const item = scene.layers.find(l => l.id === beat?.target);
      if (beat && !cue && scene.captions.length) notes.push(`${scene.id} · ${beat.id} 聚焦时无对应场景字幕。`);
      samples.push({scene:scene.id,frame:startFrame+f,seconds:(startFrame+f)/fps,
        focus:item?.label ?? beat?.target,plannedCaption:cue?.text});
    }
  }
  return {samples,notes};
}

export function exportPhoneReview(root) {
  const file = name => assertProjectOutput(root, path.join(root,name));
  const board = StoryboardSchema.parse(JSON.parse(fs.readFileSync(file('storyboard.json'),'utf8')));
  const report = phoneReview(board);
  const video = reviewCandidate(root, {requireCurrentInputs:true}).file;
  inspectOutput(video, board, {expectAudio:true});
  const output = file('output/mobile-' + Date.now());
  const frames = [...new Set(report.samples.map(s => s.frame))].sort((a,b)=>a-b);
  if (!frames.length || frames.length > 600) throw new Error('一次审片支持 1 至 600 个采样帧，请按章节拆分。');
  const filter = `select='${balancedSum(frames.map(f=>`eq(n,${f})`))}',scale=360:640,tile=3x2:padding=8:color=0x252932`;
  fs.mkdirSync(output);
  const fpsArgs = supportsFpsMode() ? ['-fps_mode', 'passthrough'] : ['-vsync', '0'];
  const result = spawnSync('ffmpeg',['-nostdin','-v','error','-i',video,'-vf',filter,...fpsArgs,'-q:v','2',path.join(output,'sheet-%03d.jpg')],{encoding:'utf8'});
  if (result.error) throw result.error;
  if (result.status || fs.readdirSync(output).length !== Math.ceil(frames.length/6)) throw new Error(result.stderr || '手机采样不完整。');
  writeProjectJson(root,path.join(output,'index.json'),{...report,frames},{overwrite:false});
  writeProjectFile(root,path.join(output,'review.txt'),[...report.notes,
    '按帧号从左到右、从上到下看。对照实际字幕与计划，检查焦点、字号、取景和界面遮挡。',
    ...frames.map(f => report.samples.filter(s=>s.frame===f).map(s=>`${s.seconds.toFixed(2)}s  ${s.scene}  ${s.focus ?? ''}  ${s.plannedCaption ?? ''}`).join(' / '))].join('\n')+'\n',{overwrite:false});
  return output;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.length !== 3) throw new Error('Usage: npm run review:mobile -- <project-dir>');
  console.log(exportPhoneReview(fs.realpathSync(process.argv[2])));
}
