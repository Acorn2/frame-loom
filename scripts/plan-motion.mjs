import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {SHOT_CATALOG} from '../src/shots/catalog.ts';
import {AUXILIARY_CATALOG} from '../src/shots/auxiliary-catalog.ts';
import {compatibleCanvases} from '../src/shots/compatibility.ts';
import {fixedStyleRecipeIds} from '../library/style-policy.mjs';
import {readScenePlan} from './lib/scene-plan.mjs';
import {acquireProjectLock, assertProjectOutput, writeProjectJson} from './lib/project-files.mjs';
import {motionProfile, rankRecipes} from './lib/motion-profiles.mjs';
import {composeMotion} from './lib/compose-motion.mjs';
import {checkStoryboardInput, checkVisualInput} from './lib/preflight.mjs';
import {projectRoot} from './lib/style-catalog.mjs';
import {checkMotionQuality} from './lib/content-quality.mjs';

const tasks = {
  statement: ['title-to-label', 'paper-title', 'split-text-stagger'],
  sequence: ['timeline-travel', 'research-stack', 'type-and-filter'],
  metric: ['unit-dot-regroup', 'odometer-roll', 'editorial-explainer', 'chart-live'],
  compare: ['editorial-explainer', 'compare-reveal', 'whiteboard-compare'],
  change: ['editorial-explainer', 'integration-hub', 'mechanism-map'],
  media: ['product-showcase', 'media-before-after'],
  network: ['ring-annotation', 'network-expand', 'mechanism-map']
};
const evidence = {
  interaction: ['product-showcase'], screen: ['product-showcase'], rescale: ['editorial-explainer'],
  illustration: ['annotated-image', 'scene-narrative', 'whiteboard-board']
};
const hints = {
  'editorial-explainer': '比较时保留原值，原值飞入算式。量程变化用 screen。两根从零开始的整数柱可检查能否用 unitRows 拆点。',
  'odometer-roll': '一个重要指标逐位锁定。仅整数正增长且总量 ≤120 时考虑 growthDots。',
  'unit-dot-regroup': '仅对可相加的整数分组重排，单位总数 ≤120。',
  'chart-live': '须有至少四个真实的有序采样点。',
  'product-showcase': '先定位控件，密集界面可用 spotlight 框出原图区域，点击后展示真实结果。',
  'annotated-image': '分层图集先运动再圈注，单图只对观察区域取景。',
  'scene-narrative': '围绕同一对象安排前后状态，部件动作随取景落定。'
};

function illustrationHandoff(shot) {
  const layers = Object.values(shot?.elements ?? {}).filter(e => e.kind === 'image');
  if (layers.some(e => e.carry)) return '保持图集与取景，缩放移位时核对新文字的出现时间';
  const parts = layers.flatMap(e => e.parts ?? []);
  const moving = parts.filter(p => p.hinge || p.turn || p.travel.some(Boolean));
  if (!moving.length) return layers.length > 1 ? '按讲解顺序呈现主体，核对各阶段的位置' : '先交代观察对象，再决定取景或部件动作';
  const action = moving.some(p => p.hinge) ? '绕轴开合' :
    new Set(moving.map(p => p.phase)).size > 1 ? '错峰运动' : moving.some(p => p.turn) ? '摆动' : '平移';
  return moving.length + '/' + parts.length + ' 个部件' + action + '，落定后检查标注位置';
}

// Read-only suggestions. Only offer exact versions from the selected pool.
export function motionPlan(plan, board) {
  const style = board.style.id, fixed = fixedStyleRecipeIds(style);
  const canvas = board.project.width < board.project.height ? 'portrait' : 'landscape';
  if (board.schemaVersion !== '2.4' || !board.shotRecipes?.length) throw new Error('需要 2.4 分镜或草稿和明确的镜头集合。');
  const allowed = SHOT_CATALOG.filter(r => (!fixed || fixed.includes(r.id)) &&
    compatibleCanvases(r, style).includes(canvas) && board.shotRecipes.some(s => s.id === r.id && s.version === r.version));
  const profile = motionProfile(style);
  let last;
  const scenes = plan.scenes.map((row, i) => {
    const prior = plan.scenes[i - 1];
    const group = evidence[row.evidence?.type] ?? tasks[row.kind] ?? [];
    const compatible = allowed.filter(r => r.visualKinds.includes(row.kind));
    const preferred = group.map(id => compatible.find(r => r.id === id)).filter(Boolean);
    const active = board.scenes.find(s => s.id === row.id)?.shot;
    const current = compatible.find(r => r.id === active?.id && r.version === active.version);
    const sameSource = row.assets?.some(asset => prior?.assets?.includes(asset));
    const eligible = row.evidence ? preferred : [...new Set([...preferred, ...compatible])];
    const ranked = rankRecipes(eligible, profile, row, last, sameSource);
    const pool = current && ranked.includes(current) ? [current, ...ranked.filter(r => r !== current)] : ranked;
    last = pool[0]?.id;
    const candidates = pool.map(r => ({
      id: r.id, note: hints[r.id] ?? r.purpose,
      actions: AUXILIARY_CATALOG.filter(a => a.hosts.includes(r.id) && compatibleCanvases(a, style).includes(canvas)).map(a => a.id).sort((a,b) => Number(profile?.accents.includes(b)) - Number(profile?.accents.includes(a)))
    }));
    let handoff = '建立主体';
    if (prior?.evidence?.type === 'interaction') handoff = '切到结果截图，核实操作变化';
    else if (row.assets?.some(asset => prior?.assets?.includes(asset)) && candidates.some(r => r.id === 'product-showcase')) handoff = '同图接续前镜终点，核对 crop 和界面坐标';
    else if (row.evidence?.type === 'illustration' && candidates.some(r => ['scene-narrative', 'annotated-image'].includes(r.id))) handoff = illustrationHandoff(active);
    else if (active?.id === 'odometer-roll' && active.growthDots && candidates.some(r => r.id === active.id)) {
      handoff = active.growthDots.fromChart ? '接住上一场的点阵，单独提起新增行并显示增幅' : '重排基数点阵，新增点与增幅滚动同步';
    } else if (active?.id === 'editorial-explainer' && candidates.some(r => r.id === active.id) && Object.values(active.charts).some(c => c.unitRows)) {
      handoff = '同一尺度拆点，核对每行数量和差值';
    } else if (prior && candidates.some(r => r.id === 'editorial-explainer') && ['compare', 'metric', 'change'].includes(prior.kind)) handoff = '若是同组指标，承接图表并检查起始量程';
    const lead = candidates[0];
    const support = profile?.accents.find(id => lead?.actions.includes(id));
    const beats = board.scenes.find(s => s.id === row.id)?.beats ?? [];
    const rhythm = beats.slice().sort((a,b) => a.start - b.start).map(b => ({action: b.action, target: b.target, start: b.start, end: b.start + b.duration}));
    return {id: row.id, subject: row.evidence?.subject ?? row.visualIntent, handoff, selected: active?.id,
      recommended: lead?.id, support, rhythm, candidates};
  });
  return {style, canvas, intent: profile?.intent, scenes, warnings: checkMotionQuality(board)};
}

// Review and fast mode use the same compiler. Only this explicit command
// publishes the generated board ahead of production, never an approval.
export function composeProject(dir) {
  const root = path.resolve(dir);
  const release = acquireProjectLock(root, 'production');
  try {
    const file = assertProjectOutput(root, path.join(root, 'storyboard.draft.json'));
    const target = path.join(root, 'storyboard.json');
    const result = composeMotion(JSON.parse(fs.readFileSync(file, 'utf8')));
    const issues = checkStoryboardInput(result.board, {storyboardPath: target, styleRoot: path.join(projectRoot, 'styles'), executionMode: 'fast'});
    const visual = checkVisualInput(result.board);
    const errors = [...issues, ...visual.textLayout, ...visual.safeArea.issues].filter(i => i.severity === 'error');
    if (errors.length) throw new Error(errors.map(i => i.message).join(' / '));
    writeProjectJson(root, target, result.board, {overwrite: false});
    return result;
  } finally {release();}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [dir, ...options] = process.argv.slice(2);
    if (!dir || options.some(o => !['--json', '--compose'].includes(o))) throw new Error('Usage: npm run plan:motion -- <project> [--json] [--compose]');
    const plan = readScenePlan(dir);
    const result = options.includes('--compose') ? composeProject(dir) : undefined;
    const file = ['storyboard.json', 'storyboard.draft.json'].map(name => path.join(dir, name)).find(f => fs.existsSync(f));
    if (!file) throw new Error('缺少分镜或初始化草稿。');
    const source = result?.board ?? JSON.parse(fs.readFileSync(file, 'utf8'));
    const proposal = result ?? (source.motionPolicy && source.scenes.length ? composeMotion(source) : undefined);
    const report = motionPlan(plan, proposal?.board ?? source);
    if (proposal) report.decisions = proposal.decisions;
    if (options.includes('--json')) console.log(JSON.stringify(report, null, 2));
    else {
      if (report.intent) console.log(report.style, report.intent);
      if (result) console.log('已生成 storyboard.json，草稿保持原样。');
      else if (proposal) console.log('以下为编排预览，未写入文件。');
      for (const scene of report.scenes) {
        console.log(scene.id, scene.subject, '·', scene.handoff);
        if (!scene.candidates.length) console.log('  当前集合缺少兼容项，请核对画幅、版本、材料与选择。');
        for (const r of scene.candidates.slice(0, 3)) console.log(' ', r.id, r.note, r.actions.join(' '));
        if (scene.support) console.log('  可组合', scene.support);
        const decision = proposal?.decisions.find(item => item.id === scene.id);
        if (decision) {
          console.log(' ', decision.applied.join(' · ') || '沿用原节拍', '阅读帧数', decision.readFrames);
          for (const skip of decision.skipped) console.warn(' ', skip.label, skip.reason);
        }
      }
      for (const issue of report.warnings) console.warn(issue.message);
    }
  } catch (e) {console.error(e.message); process.exitCode = 1;}
}
