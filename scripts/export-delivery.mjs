import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {workflowStatus} from './workflow-status.mjs';
import {acquireProjectLock, assertProjectOutput} from './lib/project-files.mjs';
import {fingerprintFiles} from './lib/input-fingerprint.mjs';
import {AudioConfigSchema} from '../src/schemas/audio-config.ts';
import {getSceneTimeline} from '../src/timeline/scene-timeline.ts';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const purposes = {
  'visual-master': {name: '底片', pending: 'visual-handoff-pending', approved: 'visual-handoff-ready'},
  'in-project-video': {name: '有声视频', pending: 'manual-review-pending', approved: 'release-ready'}
};

function titleFileName(title) {
  const clean = [...title.replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, '-').trim().replace(/^[. ]+|[. ]+$/gu, '')]
    .slice(0, 45).join('').replace(/[. ]+$/gu, '') || '视频';
  return /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu.test(clean) ? `_${clean}` : clean;
}

function csvCell(value) {
  const plain = typeof value === 'string' && /^(?:[\s\p{Cc}]*[=+@-]|[\t\r\n])/u.test(value) ? `'${value}` : String(value);
  return `"${plain.replaceAll('"', '""')}"`;
}

function shotTimingCsv(timing, board) {
  const timeline = getSceneTimeline(board);
  const {fps, durationSec} = board.project;
  if (timing.schemaVersion !== '1.0' || timing.fps !== fps || timing.durationSec !== durationSec ||
      timing.scenes?.length !== timeline.length) throw new Error('逐镜时间表与当前底片时基或场数不一致。');
  const rows = [['镜头序号', '场景 ID', '起始帧（含）', '结束帧（不含）', '开始时码', '结束时码', '旁白']];
  const timecode = frame => new Date(Math.round(frame / fps * 1000)).toISOString().slice(11, 23);
  for (const [index, {scene, startFrame, endFrame}] of timeline.entries()) {
    const recorded = timing.scenes[index];
    if (recorded?.sceneId !== scene.id || recorded.startFrame !== startFrame || recorded.endFrame !== endFrame ||
        recorded.startSec !== startFrame / fps || recorded.endSec !== endFrame / fps || recorded.narration !== scene.narration) {
      throw new Error(`逐镜时间表与当前底片第 ${index + 1} 场的帧区间或旁白不一致。`);
    }
    rows.push([index + 1, scene.id, startFrame, endFrame, timecode(startFrame), timecode(endFrame), scene.narration]);
  }
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

function readOrder(project) {
  const artifact = name => {
    if (typeof name !== 'string' || !name) throw new Error('生产记录缺少交付所需的产物路径。');
    return assertProjectOutput(project, path.resolve(project, name));
  };
  const runPath = artifact('run.json');
  const runBytes = fs.readFileSync(runPath, 'utf8');
  const run = JSON.parse(runBytes);
  if (!Object.hasOwn(purposes, run.outputPurpose)) throw new Error('仅支持导出当前有声视频或画面底片。');
  const route = purposes[run.outputPurpose];
  const approved = run.deliveryStatus === route.approved;
  if (run.status !== 'completed' || run.stages?.qa !== 'completed' ||
      (!approved && run.deliveryStatus !== route.pending)) throw new Error('当前生产尚未进入可审片或已批准状态。');
  const source = artifact(run.artifacts.video);
  const qaPath = artifact(run.artifacts.qaReport);
  const qaBytes = fs.readFileSync(qaPath, 'utf8');
  const qa = JSON.parse(qaBytes);
  const status = workflowStatus(project);
  if (status.owner !== '创作者' || status.file !== source) throw new Error(status.next);
  const board = readJson(artifact('storyboard.json'));
  const master = run.outputPurpose === 'visual-master';
  const attachments = new Map();
  if (master) {
    if (qa.mode !== 'visual-master' || qa.checks.output.audioStreams !== 0 || qa.checks.visualMasterProfile?.passed !== true) {
      throw new Error('底片须通过无音轨画面底片 QA。');
    }
    const handoff = readJson(artifact(run.artifacts.visualHandoff));
    if (handoff.videoFingerprint !== run.outputFingerprint || path.resolve(project, handoff.video ?? '') !== source ||
        handoff.storyboardFingerprint !== fingerprintFiles([artifact('storyboard.json')], project) ||
        handoff.scriptFingerprint !== fingerprintFiles([artifact('script.md')], project)) {
      throw new Error('底片、分镜和讲稿的交接版本不一致。');
    }
    attachments.set('讲稿.md', fs.readFileSync(artifact(run.artifacts.narrationScript)));
    attachments.set('逐镜时间表.csv', shotTimingCsv(readJson(artifact(run.artifacts.shotTiming)), board));
  } else {
    if (!['tts', 'external'].includes(run.audioModeResolved) || qa.mode !== 'audio-pilot' ||
        !(qa.checks.output.audioStreams > 0) || qa.checks.narratedRenderProfile?.passed !== true || qa.checks.audio?.passed !== true) {
      throw new Error('有声视频须通过旁白和有声渲染 QA。');
    }
    const configPath = run.audioModeResolved === 'tts' ? artifact('audio/audio-config.tts.json') :
      run.audioConfigPath ? path.resolve(project, run.audioConfigPath) : artifact('audio/audio-config.json');
    if (typeof configPath !== 'string' || !fs.existsSync(configPath) || !fs.statSync(configPath).isFile()) {
      throw new Error('有声交付缺少有效的音频配置文件。');
    }
    if (!AudioConfigSchema.parse(readJson(configPath)).voiceover?.enabled) throw new Error('有声交付要求匹配的旁白音轨。');
  }
  const videoName = titleFileName(board.project.title) + (master ? '-底片' : '') + (approved ? '' : '-待审') + '.mp4';
  const identity = sha256(JSON.stringify([run.inputFingerprint, run.outputFingerprint, run.deliveryStatus, videoName,
    ...[...attachments].map(([name, bytes]) => [name, sha256(bytes)])])).slice(0, 24);
  const unchanged = () => {
    if (fs.readFileSync(runPath, 'utf8') !== runBytes || fs.readFileSync(qaPath, 'utf8') !== qaBytes) {
      throw new Error('生产或审核记录在导出期间变化，请按当前版本重试。');
    }
    const current = workflowStatus(project);
    if (current.owner !== '创作者' || current.file !== source) throw new Error(current.next);
  };
  return {source, videoName, attachments, identity, approved, route, run, unchanged};
}

export function exportDelivery(directory) {
  const project = fs.realpathSync(directory);
  const release = acquireProjectLock(project, 'production');
  try {
    const order = readOrder(project);
    const root = path.join(project, '交付');
    assertProjectOutput(project, path.join(root, order.identity, order.videoName));
    const names = [order.videoName, ...order.attachments.keys()];
    const matchesVideo = file => fingerprintFiles([order.source], project, new Map([[order.source, file]])) === order.run.outputFingerprint;
    const matchingPackage = target => {
      const actual = fs.readdirSync(target);
      return actual.length === names.length && names.every(name => actual.includes(name)) &&
        names.every(name => fs.lstatSync(path.join(target, name)).isFile()) &&
        matchesVideo(path.join(target, order.videoName)) && [...order.attachments].every(([name, bytes]) =>
          sha256(fs.readFileSync(path.join(target, name))) === sha256(bytes));
    };
    let target;
    let reused = false;
    for (let version = 1; ; version++) {
      target = path.join(root, order.identity + (version === 1 ? '' : `-${version}`));
      try {
        if (!fs.lstatSync(target).isDirectory() || !matchingPackage(target)) continue;
        reused = true;
        break;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        if (!fs.existsSync(target)) break;
      }
    }
    assertProjectOutput(project, path.join(target, order.videoName));
    if (reused) order.unchanged();
    else {
      fs.mkdirSync(root, {recursive: true});
      const staging = fs.mkdtempSync(path.join(project, '.delivery-'));
      try {
        fs.copyFileSync(order.source, path.join(staging, order.videoName), fs.constants.COPYFILE_EXCL);
        for (const [name, bytes] of order.attachments) fs.writeFileSync(path.join(staging, name), bytes, {flag: 'wx'});
        if (!matchingPackage(staging)) throw new Error('交付文件的字节校验未通过。');
        order.unchanged();
        assertProjectOutput(project, path.join(target, order.videoName));
        if (fs.existsSync(target)) throw new Error('交付目录在导出期间出现，请重试。');
        fs.renameSync(staging, target);
      } finally {
        if (fs.existsSync(staging)) {
          for (const name of names) if (fs.existsSync(path.join(staging, name))) fs.unlinkSync(path.join(staging, name));
          fs.rmdirSync(staging);
        }
      }
    }
    return {directory: target, files: names.map(name => path.join(target, name)), reused, approved: order.approved,
      status: order.approved ? (order.route.name === '底片' ? '可交后期底片' : '已复核有声成片') : order.route.name + '待审'};
  } finally {
    release();
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [project, ...extra] = process.argv.slice(2);
    if (!project || extra.length) throw new Error('Usage: npm run export:delivery -- <project-dir>');
    const delivery = exportDelivery(project);
    console.log(JSON.stringify(delivery, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
