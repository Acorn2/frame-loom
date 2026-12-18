import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {assertProjectOutput} from './lib/project-files.mjs';
import {readScenePlan} from './lib/scene-plan.mjs';
import {readEpisode} from './lib/series.mjs';

const marker = '<!-- FrameLoom: content-brief/1 -->';
const sections = {
  '观众与问题': '一个人在什么情境下遇到什么麻烦？哪些是推测？',
  '选题取舍': '每行一个方向，比较观众能得到什么、用什么证明、有什么限制。指定选题直接记下约束。',
  '本片承诺': '看完后，观众能回答哪个问题或做出什么判断？',
  '开头取舍': '比较不同的起手方式，写出选用理由。锁定稿只记录原开头。',
  '叙事路径': '写出观众如何改变判断，哪一步交给画面。可用 - [场景ID] 说明关键变化，用 首现「原词」 标明首次透露的位置。',
  '原文依据': '关键原文每行用 - [场景ID] 连续原文片段。其他证据用普通段落注明出处。',
  '兑现与边界': '用 [场景ID] 标明答案落在哪一场，哪些结论还不能说？'
};

export function contentBriefTemplate() {
  return [marker, '# 内容策划', '', ...Object.entries(sections).flatMap(([name, hint]) =>
    ['## ' + name, '', '<!-- ' + hint + ' -->', ''])].join('\n') + '\n';
}

function readLocal(root, name) {
  const file = assertProjectOutput(root, path.join(root, name));
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}

const compact = text => text.replace(/\s+/gu, ' ').trim();
const literal = text => compact(text).replace(/[。！？!?]+$/u, '');
const reference = /^\[([a-zA-Z0-9_-]+)\]\s+(.+)$/u;

// Only the author can decide whether delaying a detail serves the story.
function reviewProgression(lines, scenes, notes) {
  const steps = new Map();
  const positions = new Map(scenes.map((s, i) => [s.id, i]));
  const labels = {title:'标题', takeaway:'观看要点', narration:'旁白'};
  const mentions = (scene, term) => Object.keys(labels).find(key => scene[key].includes(term));
  let last = -1;
  for (const line of lines) {
    if (!/^-\s+\[/u.test(line)) continue;
    const match = line.replace(/^-\s+/u, '').match(reference);
    if (!match) {
      notes.push('叙事路径的关键变化请使用「- [场景ID] 说明」。');
      continue;
    }
    const [, id, change] = match;
    if (steps.has(id)) {
      notes.push('叙事路径重复标记了 ' + id + '，请合并同一场的变化。');
      continue;
    }
    steps.set(id, change);
    if (!scenes.length) continue;
    const index = positions.get(id);
    if (index === undefined) {
      notes.push('叙事路径引用了不存在的正文场景 ' + id + '。');
      continue;
    }
    if (index < last) notes.push(`叙事路径中 ${id} 排在 ${scenes[last].id} 之后，实际计划的顺序相反。`);
    last = index;
    for (const [, term] of change.matchAll(/首现「([^」]+)」/gu)) {
      const earlier = scenes.find((scene, i) => i < index && mentions(scene, term));
      if (earlier) {
        notes.push(`「${term}」计划在 ${id} 首现，${earlier.id} 的${labels[mentions(earlier, term)]}已提前出现，请核对实际画面。`);
      }
      if (!mentions(scenes[index], term)) {
        notes.push(`${id} 的标题、观看要点和旁白都没有「${term}」，请核对首现标记或画面。`);
      }
    }
  }
  return steps;
}

function reviewBrief(raw, scenes, source, notes) {
  const fields = new Map();
  let active;
  for (const line of raw.replace(/<!--[\s\S]*?-->/gu, '').split(/\r?\n/u)) {
    if (line.startsWith('## ')) {
      active = line.slice(3).trim();
      if (fields.has(active)) notes.push('策划稿小标题重复，请合并「' + active + '」。');
      else fields.set(active, []);
    } else if (active && line.trim()) fields.get(active).push(line.trim());
  }
  const missing = Object.keys(sections).filter(key => !fields.get(key)?.length);
  if (missing.length) notes.push('策划稿还缺少「' + missing.join('」「') + '」。');
  for (const key of ['选题取舍', '开头取舍']) {
    const items = (fields.get(key) ?? []).filter(line => line.startsWith('- ')).map(line => literal(line.slice(2)));
    if (new Set(items).size < items.length) notes.push('「' + key + '」有重复候选，请核对不同方向带给观众的收获。');
  }
  const ids = new Set(scenes.map(scene => scene.id));
  const text = compact(source);
  const quotes = [];
  for (const line of fields.get('原文依据') ?? []) {
    if (!line.startsWith('-')) continue;
    const match = line.replace(/^-\s*/u, '').match(reference);
    if (!match) {
      notes.push('原文摘录请使用「- [场景ID] 连续原文片段」。');
      continue;
    }
    const [, id, excerpt] = match;
    if (ids.size && !ids.has(id)) notes.push('原文依据引用了不存在的正文场景 ' + id + '。');
    if (!text.includes(compact(excerpt))) notes.push(id + ' 的摘录在原文中未找到，请核对原文、单位和条件。摘录为「' + excerpt + '」。');
    else quotes.push({id, excerpt});
  }
  const payoff = fields.get('兑现与边界')?.[0]?.match(reference);
  if (fields.get('兑现与边界')?.length && !payoff) notes.push('请在「兑现与边界」开头用 [场景ID] 指明回答位置。');
  if (payoff && ids.size && !ids.has(payoff[1])) notes.push('回答位置 ' + payoff[1] + ' 不在正文中，请核对删改或固定片尾。');
  const steps = reviewProgression(fields.get('叙事路径') ?? [], scenes, notes);
  return {fields, quotes, steps, payoff: payoff?.[1]};
}

// Literal comparisons are prompts for an editor. Repetition can be intentional.
export function reviewContent(root, plan = readScenePlan(root)) {
  const raw = readLocal(root, 'content-brief.md');
  const active = raw.startsWith(marker);
  const notes = [];
  const ending = readEpisode(root)?.series.fixedEnding;
  // checkEnding joins scenes with two newlines. An ending can span scenes
  // or share the final scene with a conclusion that still needs review.
  const scenes = plan.scenes.slice();
  const matchesEnding = Boolean(ending) && scenes.map(scene => scene.narration).join('\n\n').endsWith(ending);
  let remaining = matchesEnding ? ending.length : 0;
  while (remaining > 0 && scenes.length) {
    const last = scenes.pop();
    const narration = last.narration.slice(0, -remaining).trimEnd();
    if (narration) scenes.push({...last, narration});
    remaining -= last.narration.length + 2;
  }
  const source = active ? readLocal(root, 'source/source.md') || readLocal(root, 'source.md') : '';
  const brief = active ? reviewBrief(raw, scenes, source, notes) : null;
  if (!scenes.length) notes.push('尚未编排正文，写好逐场计划后再核对承诺和回答。');
  if (scenes.length > 1 && scenes.every(s => literal(s.takeaway) === literal(s.narration))) {
    notes.push('各场观看要点都与旁白相同，试着写出观众每一步新增的判断。');
  }
  const seen = new Map();
  for (const [index, scene] of scenes.entries()) {
    const spoken = literal(scene.narration);
    const before = scenes[index - 1];
    if (spoken && seen.has(spoken)) notes.push(`${scene.id} 与 ${seen.get(spoken)} 旁白相同，核对是否有意回扣。`);
    if (spoken) seen.set(spoken, scene.id);
    if (before && literal(before.takeaway) === literal(scene.takeaway)) {
      notes.push(`${before.id} 和 ${scene.id} 的观看要点相同，核对后一场新增的证据，必要时合并。`);
    }
    if (spoken && spoken === literal(scene.visualIntent)) notes.push(scene.id + ' 的画面意图复述旁白，请写出能看见的动作或变化。');
    if (index === 0 && /^(大家好[，,！!\s]*)?(欢迎来到|今天(我们|我)?(来|要|给大家)?(介绍|讲解|分享))/u.test(spoken)) {
      notes.push(scene.id + ' 以节目介绍开头，试读从具体问题或结果开始的版本。');
    }
  }
  return {active, brief, scenes, notes};
}

function changes(before, after) {
  const previous = new Map(before.map((s, i) => [s.id, {s, i}]));
  const lines = [];
  for (const [i, scene] of after.entries()) {
    const old = previous.get(scene.id);
    if (!old) lines.push('新增 ' + scene.id + ' · ' + scene.takeaway);
    else {
      if (old.i !== i) lines.push(`${scene.id} 从第 ${old.i + 1} 场移至第 ${i + 1} 场`);
      for (const [key, label] of Object.entries({narration:'旁白', takeaway:'观看要点', visualIntent:'画面', source:'来源'})) {
        if (old.s[key] !== scene[key]) lines.push(`${scene.id} ${label} · ${old.s[key] || '无'} → ${scene[key] || '无'}`);
      }
      previous.delete(scene.id);
    }
  }
  for (const [id, {s}] of previous) lines.push('移除 ' + id + ' · ' + s.takeaway);
  return lines;
}

export function contentReviewText({brief, scenes, notes}, previous) {
  const lines = ['# 内容复核', ''];
  if (brief) {
    for (const [name, values] of brief.fields) {
      if (name !== '原文依据') lines.push('## ' + name, ...values, '');
    }
    lines.push('## 逐字匹配的原文', ...brief.quotes.map(q => q.id + ' · ' + q.excerpt), '');
    if (!brief.quotes.length) lines.push('无匹配摘录，请按策划稿复核其他来源。', '');
    const other = brief.fields.get('原文依据')?.filter(line => !line.startsWith('-'));
    if (other?.length) lines.push('## 需另行核对的依据', ...other, '');
  } else lines.push('未启用新版策划稿，仅检查逐场计划。', '');
  if (scenes.length) {
    const payoff = scenes.find(s => s.id === brief?.payoff);
    const voice = s => s.narration || '看画面 · ' + s.visualIntent;
    lines.push('## 首尾对读', '开头 · ' + voice(scenes[0]));
    if (payoff && payoff !== scenes.at(-1) && payoff !== scenes[0]) lines.push('回答 · ' + voice(payoff));
    lines.push('结尾 · ' + voice(scenes.at(-1)), '', '## 逐场推进');
    let elapsed = 0;
    for (const scene of scenes) {
      lines.push(`- ${scene.id} · ${scene.takeaway}（${scene.source}）`);
      const step = brief?.steps.get(scene.id);
      if (step) {
        const time = Number.isFinite(elapsed) ? `预计第 ${elapsed.toFixed(1)} 秒入场` : '入场时间待定';
        lines.push(`  ${time} · ${step}`);
        for (const q of brief.quotes.filter(q => q.id === scene.id)) lines.push('  原文 · ' + q.excerpt);
        if (brief.payoff === scene.id) lines.push('  对照回答 · ' + brief.fields.get('兑现与边界')[0]);
      }
      lines.push('  画面 · ' + scene.visualIntent, '  旁白 · ' + (scene.narration || '无'));
      elapsed += scene.estimatedSeconds ?? NaN;
    }
    if (brief?.steps.size) lines.push('首现只查计划中的标题、观看要点和旁白原词。画面、同义表达和场内顺序需另查。');
  }
  if (previous) {
    const diff = changes(previous.scenes, scenes);
    lines.push('', '## 按场景 ID 比较', ...(diff.length ? diff : ['正文顺序、旁白、观看要点、画面意图和来源无变化。']));
  }
  lines.push('', '## 待复核', ...notes.map(n => '- ' + n),
    '原文匹配只核对字面。请通读旁白，核对开头承诺、论据、结论边界和每场新增的信息。');
  return lines.join('\n');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [directory, option, older, ...extra] = process.argv.slice(2);
    if (!directory || extra.length || (option !== undefined && (option !== '--compare' || !older))) {
      throw new Error('Usage: npm run review:content -- <project-dir> [--compare <earlier-project-dir>]');
    }
    console.log(contentReviewText(reviewContent(fs.realpathSync(directory)), older && reviewContent(fs.realpathSync(older))));
  } catch (error) {console.error(error.message); process.exitCode = 1;}
}
