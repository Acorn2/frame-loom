import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {expect, it} from 'vitest';
import {initProject} from '../scripts/init-project.mjs';
import {contentReviewText, reviewContent} from '../scripts/content-review.mjs';
import {checkScenePlan, readScenePlan} from '../scripts/lib/scene-plan.mjs';

const sample = path.resolve('examples/content-planning/rain');
const original = path.resolve('examples/style-motion/archive-grid');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'loom-edit-'));
const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');
const write = (root, file, value) => fs.writeFileSync(path.join(root, file), value);
const run = (name, ...args) => spawnSync(process.execPath, ['--import','tsx/esm','scripts/' + name + '.mjs', ...args], {encoding:'utf8'});

it('stages the brief before writing scenes, and exports without promoting editorial notes to errors', () => {
  const root = initProject(['rain','--style','archive-grid','--shots','semantic-default','--projects-dir',dir()]);
  const blank = reviewContent(root);
  expect(blank.active).toBe(true);
  expect(blank.notes.join(' ')).toMatch(/观众与问题.*选题取舍/u);
  write(root, 'scene-plan.json', read(sample, 'scene-plan.json'));
  const result = run('export-scene-plan', root);
  expect(result.status).toBe(0);
  expect(result.stderr).toContain('策划稿还缺少');
  expect(read(root, 'script.md')).toBe(read(sample, 'script.md'));
  write(root, 'content-brief.md', read(sample, 'content-brief.md'));
  write(root, 'source/source.md', read(sample, 'source.md'));
  expect(reviewContent(root).notes).toEqual([]);
});

it('keeps the source unchanged, ties the decision to evidence and compares the same scene IDs', () => {
  const board = JSON.parse(read(sample, 'storyboard.json'));
  expect(checkScenePlan(sample, board)).toEqual([]);
  expect(read(sample, 'source.md')).toBe(read(original, 'source.md'));
  const draft = reviewContent(sample);
  expect(draft.notes).toEqual([]);
  expect(draft.brief.quotes).toHaveLength(4);
  expect(draft.brief.payoff).toBe('scene-5');
  const before = reviewContent(original);
  expect(before.active).toBe(false);
  expect(before.notes.join(' ')).toContain('都与旁白相同');
  const result = run('content-review', sample, '--compare', original);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('scene-1 旁白 · 下雨天，小店的客人会更多吗？ → 明天又要下雨了。');
  expect(result.stdout).toContain('结尾 · 光凭这三天');
  expect(result.stdout).not.toContain('策划稿还缺少');
  expect(readScenePlan(sample).scenes).toEqual(draft.scenes);
});

it('catches unsupported extracts, stale references and duplicated openings without rewriting either input', () => {
  const root = dir();
  const brief = read(sample, 'content-brief.md').replace('周六下雨，来了八十人', '周六下雨，来了九十人')
    .replace('[scene-4]', '[missing]').replace('[scene-5] 这三天', '[gone] 这三天')
    .replace('## 开头取舍', '## 开头取舍\n- 同一个开头。\n- 同一个开头！');
  write(root, 'content-brief.md', brief);
  write(root, 'source.md', read(sample, 'source.md'));
  const plan = readScenePlan(sample);
  const [a,b] = plan.scenes;
  a.narration = b.narration = b.visualIntent = '大家好，今天我们来介绍一个例子。';
  b.takeaway = a.takeaway;
  const raw = JSON.stringify(plan);
  write(root, 'scene-plan.json', raw);
  const {notes} = reviewContent(root);
  for (const part of ['scene-2 的摘录','missing','gone','重复候选','旁白相同','观看要点相同','画面意图复述','节目介绍']) {
    expect(notes.join(' ')).toContain(part);
  }
  expect(read(root, 'content-brief.md')).toBe(brief);
  expect(read(root, 'scene-plan.json')).toBe(raw);
});

it('reports additions, removals, reorderings and silent openings, with no dependency on a new brief', () => {
  const root = dir();
  write(root, 'content-brief.md', '# Independent notes\n## 原文依据\n- [bad] custom');
  const plan = readScenePlan(sample);
  const before = reviewContent(root, plan);
  const silent = {...plan.scenes[1], narration:''};
  const after = reviewContent(root, {...plan, scenes:[silent, {...plan.scenes[0],id:'new'}]});
  const text = contentReviewText(after, before);
  expect(text).toContain('开头 · 看画面');
  expect(text).toContain('新增 new');
  expect(text).toContain('移除 scene-1');
  expect(text).toContain('scene-2 从第 2 场移至第 1 场');
  expect(text).not.toContain('custom');
});

it('excludes only the series sign-off even if the last scene contains a conclusion', () => {
  const root = initProject(['topic','--series','examples/whiteboard-original','--projects-dir',dir(),'--output-purpose','visual-preview']);
  expect(reviewContent(root).scenes).toEqual([]);
  const plan = readScenePlan(root);
  plan.scenes[0].narration = '观众能带走的答案。\n' + plan.scenes[0].narration;
  write(root, 'scene-plan.json', JSON.stringify(plan));
  expect(reviewContent(root).scenes[0].narration).toBe('观众能带走的答案。');
  const withoutEnding = {...plan, scenes: [{...plan.scenes[0], narration: '尚未附带系列固定片尾的正文内容。'}]};
  expect(reviewContent(root, withoutEnding).scenes[0].narration).toBe('尚未附带系列固定片尾的正文内容。');
});

it('shows non-text evidence separately and reads an early answer alongside the opening and ending', () => {
  const root = dir();
  write(root, 'content-brief.md', read(sample, 'content-brief.md')
    .replace('[scene-5] 这三天', '[scene-4] 这三天')
    .replace('## 原文依据', '## 原文依据\n另查两张现场截图。'));
  write(root, 'scene-plan.json', read(sample, 'scene-plan.json'));
  write(root, 'source.md', read(sample, 'source.md'));
  const text = contentReviewText(reviewContent(root));
  expect(text).toContain('需另行核对的依据\n另查两张现场截图。');
  expect(text).toContain('回答 · 再找一个晴天的周六。');
  expect(text).toContain('画面 · 先露出雨天人数');
});

it('does not follow source links or silently accept invalid plans', () => {
  const root = dir();
  expect(() => reviewContent(root)).toThrow(/缺少 scene-plan/u);
  write(root, 'scene-plan.json', read(sample, 'scene-plan.json'));
  write(root, 'content-brief.md', read(sample, 'content-brief.md'));
  fs.symlinkSync(path.join(sample, 'source.md'), path.join(root, 'source.md'));
  expect(() => reviewContent(root)).toThrow(/符号链接/u);
});

it('pairs editorial turns with the actual plan, source excerpts and estimated starts', () => {
  const root = path.resolve('examples/content-planning/sunlight');
  const older = path.resolve('examples/style-motion/scatterbrain');
  expect(read(root, 'source.md')).toBe(read(older, 'source.md'));
  const board = JSON.parse(read(root, 'storyboard.json'));
  expect(checkScenePlan(root, board)).toEqual([]);
  expect(board.shotRecipes).toEqual(JSON.parse(read(older, 'storyboard.json')).shotRecipes);
  const result = reviewContent(root);
  expect(result.notes).toEqual([]);
  const text = contentReviewText(result);
  expect(text).toMatch(/预计第 20\.4 秒入场 · 首现「纸也挪了」.*\n {2}原文 · 让纸的四角对齐/u);
  expect(text).toContain('对照回答 · [scene-5]');
  const records = board.scenes[2];
  // The opening line starts with the scene. Later lines wait for the corresponding record.
  const entries = records.beats.filter(b => b.action === 'enter');
  expect(records.captions.map(c => c.start)).toEqual([0, entries[1].start, entries[2].start]);
  expect(records.captions[0].text).not.toMatch(/中午|傍晚/u);
});

it.each(['title','takeaway','narration'])('flags a planned reveal leaking through %s but ignores internal instructions', key => {
  const plan = readScenePlan(sample);
  plan.scenes[0].visualIntent = '此时不要露出周六';
  plan.scenes[0].source = '周六的记录';
  expect(reviewContent(sample, plan).notes).toEqual([]);
  plan.scenes[1][key] = '周六客流';
  plan.scenes[3].narration = '换一天比较。';
  const notes = reviewContent(sample, plan).notes.join(' ');
  expect(notes).toMatch(/周六.*scene-3 首现，scene-2 .*已提前出现/u);
  expect(notes).toContain('都没有「七十八」');
});

it('allows free prose, sparse turns, early answers and missing durations while checking marked order', () => {
  const root = dir();
  const setPath = value => write(root, 'content-brief.md', read(sample, 'content-brief.md')
    .replace(/## 叙事路径[\s\S]*## 原文依据/u, '## 叙事路径\n' + value + '\n## 原文依据'));
  write(root, 'source.md', read(sample, 'source.md'));
  const plan = readScenePlan(sample);
  setPath('先解释答案。\n- 再核实条件。');
  expect(reviewContent(root, plan).notes).toEqual([]);
  setPath('- [scene-1] 先看结果\n- [scene-4] 再比较');
  expect(reviewContent(root, {scenes:[]}).notes).toHaveLength(1);
  expect(contentReviewText(reviewContent(root, plan))).toContain('预计第 22.2 秒入场');
  delete plan.scenes[2].estimatedSeconds;
  expect(contentReviewText(reviewContent(root, plan))).toContain('入场时间待定 · 再比较');
  setPath('- [scene-3] 日期\n- [scene-2] 对比\n- [gone] 消失\n- [scene-2] 重复\n- [scene-1]');
  const notes = reviewContent(root, plan).notes.join(' ');
  for (const issue of ['顺序相反','gone','重复标记','关键变化请使用']) expect(notes).toContain(issue);
});
