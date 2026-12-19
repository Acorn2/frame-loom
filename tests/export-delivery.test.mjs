import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {exportDelivery} from '../scripts/export-delivery.mjs';
import {fingerprintFiles, fingerprintProjectInputs} from '../scripts/lib/input-fingerprint.mjs';

let project;
const file = name => path.join(project, name);
const json = (name, content) => fs.writeFileSync(file(name), JSON.stringify(content));
const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const fingerprint = names => fingerprintFiles(names.map(file), project);
const attachments = ['handoff/讲稿.md', 'handoff/narration-manifest.json', 'handoff/timing.json', 'handoff/handoff.json'];

beforeEach(() => {project = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'loom-delivery-')));});
afterEach(() => {vi.restoreAllMocks(); fs.rmSync(project, {recursive: true});});

function prepareOrder(master) {
  const video = master ? 'visual-master.mp4' : 'pilot-audio.mp4';
  const purpose = master ? 'visual-master' : 'in-project-video';
  const narration = '=一句"旁白"\n下一行';
  const projectDetails = {title: '读/写', fps: 30, durationSec: 1};
  json('storyboard.json', {schemaVersion: '2.3', project: projectDetails, scenes: [{id: 'first', durationFrames: 30, narration}]});
  fs.writeFileSync(file('script.md'), 'first\n' + narration);
  fs.writeFileSync(file(video), 'fixed video bytes');
  fs.writeFileSync(file('more-recent.mp4'), 'unrelated file');
  const checks = master ? {output: {passed: true, audioStreams: 0}, visualMasterProfile: {passed: true}} :
    {output: {passed: true, audioStreams: 1}, audio: {passed: true}, narratedRenderProfile: {passed: true}};
  json('qa.json', {automatedPassed: true, outputPurpose: purpose, video: file(video), mode: master ? 'visual-master' : 'audio-pilot', checks});
  const run = {status: 'completed', stages: {qa: 'completed'}, outputPurpose: purpose, outputPurposeRequested: purpose,
    audioModeResolved: master ? 'silent' : 'external', deliveryStatus: master ? 'visual-handoff-pending' : 'manual-review-pending',
    outputFingerprint: fingerprint([video]), artifacts: {video, qaReport: 'qa.json'}};
  if (master) {
    fs.mkdirSync(file('handoff'));
    fs.writeFileSync(file(attachments[0]), narration);
    json(attachments[1], {});
    json(attachments[2], {schemaVersion: '1.0', fps: 30, durationSec: 1,
      scenes: [{sceneId: 'first', startFrame: 0, endFrame: 30, startSec: 0, endSec: 1, narration}]});
    json(attachments[3], {video, videoFingerprint: run.outputFingerprint,
      storyboardFingerprint: fingerprint(['storyboard.json']), scriptFingerprint: fingerprint(['script.md'])});
    Object.assign(run.artifacts, {narrationScript: attachments[0], shotTiming: attachments[2], visualHandoff: attachments[3]});
    run.handoffFingerprint = fingerprint(attachments);
  } else {
    fs.mkdirSync(file('audio'));
    json('audio/audio-config.json', {schemaVersion: '1.0',
      voiceover: {enabled: true, path: 'voice.wav', volume: 1, source: 'test', license: 'test'}});
  }
  run.inputFingerprint = fingerprintProjectInputs(project, path.resolve('styles'), null, null, {includeAudio: !master});
  json('run.json', run);
  return run;
}

it.each(['master', 'video'])('prepares a fresh %s review through the CLI without approving it', type => {
  const run = prepareOrder(type === 'master');
  const review = 'output/manual-review.json';
  const cli = (...args) => spawnSync(process.execPath, [path.resolve('scripts/frameloom.mjs'), ...args],
    {cwd: project, encoding: 'utf8'});
  const result = cli('review', 'prepare', '.', review);
  expect(result.status, result.stderr).toBe(0);
  const record = read(review);
  expect(record).toMatchObject({inputFingerprint: run.inputFingerprint, outputFingerprint: run.outputFingerprint,
    reviewer: '', notes: '', fullPlaybackPassed: false});
  expect(record[type === 'master' ? 'overlaySafeAreaPassed' : 'audioQualityPassed']).toBe(false);
  expect(cli('review', 'prepare', '.', review).status).toBe(1);
  const denied = cli('deliver', 'approve-' + type, '.', review);
  expect(denied.status).toBe(1);
  expect(denied.stderr).toContain('fullPlaybackPassed');
  expect(read('run.json')).toEqual(run);
  expect(read(review)).toEqual(record);
}, 20000);

it('exports one verified master, the matching script and a spreadsheet-safe frame table', () => {
  const run = prepareOrder(true);
  const delivery = exportDelivery(project);
  expect(fs.readdirSync(delivery.directory).sort()).toEqual(['讲稿.md', '读-写-底片-待审.mp4', '逐镜时间表.csv']);
  expect(fs.readFileSync(delivery.files[0])).toEqual(fs.readFileSync(file(run.artifacts.video)));
  expect(fs.readFileSync(delivery.files[2], 'utf8')).toContain(`"0","30","00:00:00.000","00:00:01.000","'=一句""旁白""\n下一行"`);
  expect(exportDelivery(project)).toMatchObject({directory: delivery.directory, reused: true, approved: false});
  fs.writeFileSync(delivery.files[0], 'user edit');
  const second = exportDelivery(project);
  expect(second.directory).not.toBe(delivery.directory);
  expect(fs.readFileSync(delivery.files[0], 'utf8')).toBe('user edit');
  expect(exportDelivery(project).directory).toBe(second.directory);
});

it('exports a narrated MP4 only and publishes approval as a new package', () => {
  const run = prepareOrder(false);
  const pending = exportDelivery(project);
  expect(pending.files.map(name => path.basename(name))).toEqual(['读-写-待审.mp4']);
  json('run.json', {...run, deliveryStatus: 'release-ready'});
  expect(() => exportDelivery(project)).toThrow(/批准/);
  json('qa.json', {...read('qa.json'), releaseReady: true,
    approvedInputFingerprint: run.inputFingerprint, approvedOutputFingerprint: run.outputFingerprint});
  const approved = exportDelivery(project);
  expect(approved.files.map(name => path.basename(name))).toEqual(['读-写.mp4']);
  expect(approved.approved).toBe(true);
  expect(fs.readFileSync(pending.files[0])).toEqual(fs.readFileSync(approved.files[0]));
});

it('rejects stale or inconsistent evidence before publishing', () => {
  const run = prepareOrder(true);
  const timing = read(attachments[2]);
  json(attachments[2], {...timing, scenes: [{...timing.scenes[0], endFrame: 29}]});
  expect(() => exportDelivery(project)).toThrow(/交接包已变化/);
  json('run.json', {...run, handoffFingerprint: fingerprint(attachments)});
  expect(() => exportDelivery(project)).toThrow(/帧区间/);
  expect(fs.existsSync(file('交付'))).toBe(false);
});

it('preserves prior packages and removes its staging files after a copy failure', () => {
  prepareOrder(false);
  const prior = exportDelivery(project);
  fs.writeFileSync(prior.files[0], 'user edit');
  vi.spyOn(fs, 'copyFileSync').mockImplementationOnce(() => {throw new Error('ENOSPC');});
  expect(() => exportDelivery(project)).toThrow(/ENOSPC/);
  expect(fs.readdirSync(file('交付'))).toEqual([path.basename(prior.directory)]);
  expect(fs.readFileSync(prior.files[0], 'utf8')).toBe('user edit');
  expect(fs.readdirSync(project).some(name => name.startsWith('.delivery-'))).toBe(false);
});

it('rejects a non-file external audio config path recorded in run.json', () => {
  const run = prepareOrder(false);
  json('run.json', {...run, audioConfigPath: file('audio')});
  expect(() => exportDelivery(project)).toThrow(/音频配置文件|必须是普通文件/);
});
