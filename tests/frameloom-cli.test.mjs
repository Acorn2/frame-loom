import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {expect, it} from 'vitest';
import {CLI_ROUTES, formatCliHelp, resolveCliCommand} from '../scripts/frameloom.mjs';

const root = path.resolve('.');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const cli = path.resolve(root, pkg.bin.frameloom);

it('ships the executable and its TypeScript loader with production installs', () => {
  const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')).packages;
  expect(path.resolve(lock[''].bin.frameloom)).toBe(cli);
  expect(pkg.dependencies.tsx).toBe(lock['node_modules/tsx'].version);
  expect(lock['node_modules/tsx'].dev).not.toBe(true);
});

it('keeps every route aligned with its npm script and provides actionable help without delegation', () => {
  for (const [command, route] of Object.entries(CLI_ROUTES)) {
    for (const [sub, entry] of Object.entries(route.subcommands ?? {'': route})) {
      const parts = sub ? [command, sub] : [command];
      expect(fs.existsSync(path.join(root, entry.script)), entry.script).toBe(true);
      expect(Object.values(pkg.scripts)).toContain(`node ${entry.tsx ? '--import tsx/esm ' : ''}${entry.script}`);
      const {help} = resolveCliCommand([...parts, '--help']);
      expect(help).toContain(`Usage: frameloom ${parts.join(' ')}`);
      expect(help).toContain(entry.script);
      expect(help).toContain(`Example: frameloom ${parts.join(' ')}`);
      expect(fs.existsSync(path.join(root, help.match(/references\/[\w-]+\.md/u)[0]))).toBe(true);
      expect(resolveCliCommand(['help', ...parts]).help).toBe(help);
      expect(resolveCliCommand([...parts, 'projects/demo', '-h']).help).toBe(help);
    }
    if (route.defaultEntry) expect(resolveCliCommand([command, 'projects/demo']).entry).toBe(route.defaultEntry);
  }
  expect(formatCliHelp('init')).toContain('--shots');
  expect(formatCliHelp('produce')).toContain('--audio-mode');
  expect(resolveCliCommand(['review', 'prepare', '-h']).help).toContain('<project> <new-review.json>');
  expect(() => resolveCliCommand(['help', 'plan', 'typo'])).toThrow(/未知子命令/);
});

it('runs the npm bin through a symlink outside the repository and keeps paths relative to the caller', () => {
  const cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'loom cli-')));
  try {
    const bin = path.join(cwd, 'frameloom');
    fs.symlinkSync(cli, bin, 'file');
    const run = (...args) => spawnSync(process.execPath, [bin, ...args], {cwd, encoding: 'utf8'});
    const help = run('--help');
    expect(help.status, help.stderr).toBe(0);
    expect(help.stdout).toContain('Usage: frameloom');
    const invalid = run('unknown-command');
    expect(invalid.status).toBe(1);
    expect(invalid.stderr).toContain('未知命令');
    const motion = run('plan', 'motion', '--help');
    expect(motion.status, motion.stderr).toBe(0);
    expect(motion.stdout).toContain('--compose');
    const args = ['init', '--slug', 'demo', '--style', 'retro-zine', '--shots', 'paper-title', '--projects-dir', 'my projects'];
    expect(run(...args, '--help').status).toBe(0);
    expect(fs.existsSync(path.join(cwd, 'my projects'))).toBe(false);
    const init = run(...args);
    expect(init.status, init.stderr).toBe(0);
    const [name] = fs.readdirSync(path.join(cwd, 'my projects'));
    expect(name).toMatch(/^\d{8}-demo$/u);
    const project = path.join('my projects', name);
    expect(fs.existsSync(path.join(cwd, project, 'storyboard.draft.json'))).toBe(true);
    const status = run('status', project);
    expect(status.status, status.stderr).toBe(0);
    expect(status.stdout).toContain(name);
    const missing = run('review', 'prepare', project);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('<new-review.json>');
  } finally {
    fs.rmSync(cwd, {recursive: true, force: true});
  }
}, 20000);

it('resolves top-level commands, subcommands, default routes, help, and rejects unknown inputs', () => {
  expect(resolveCliCommand([]).help).toContain('Usage: frameloom');
  expect(resolveCliCommand(['plan', '--help']).help).toContain('motion');
  expect(formatCliHelp('status')).toContain('scripts/workflow-status.mjs');

  expect(resolveCliCommand(['status', 'projects/demo'])).toMatchObject({
    entry: {script: 'scripts/workflow-status.mjs', tsx: true},
    args: ['projects/demo']
  });
  expect(resolveCliCommand(['plan', 'motion', 'projects/demo', '--json'])).toMatchObject({
    entry: {script: 'scripts/plan-motion.mjs', tsx: true},
    args: ['projects/demo', '--json']
  });
  expect(resolveCliCommand(['produce', 'projects/demo', '--mode', 'fast'])).toMatchObject({
    entry: {script: 'scripts/produce.mjs', tsx: true},
    args: ['projects/demo', '--mode', 'fast']
  });
  expect(resolveCliCommand(['produce', 'shot', 'board.json', 's1', 'out.mp4'])).toMatchObject({
    entry: {script: 'scripts/preview-storyboard-shot.mjs', tsx: true},
    args: ['board.json', 's1', 'out.mp4']
  });
  expect(resolveCliCommand(['deliver', 'projects/demo'])).toMatchObject({
    entry: {script: 'scripts/export-delivery.mjs', tsx: true},
    args: ['projects/demo']
  });
  expect(resolveCliCommand(['deliver', 'approve-video', 'projects/demo', 'review.json'])).toMatchObject({
    entry: {script: 'scripts/approve-delivery.mjs', tsx: true},
    args: ['projects/demo', 'review.json']
  });

  expect(() => resolveCliCommand(['nonexistent'])).toThrow(/未知命令/);
  expect(() => resolveCliCommand(['plan', 'nonexistent'])).toThrow(/未知子命令/);
});

it('executes real CLI delegations end-to-end and forwards exit codes', () => {
  const run = (...args) => spawnSync(process.execPath, ['scripts/frameloom.mjs', ...args], {encoding: 'utf8'});

  const styles = run('plan', 'styles');
  expect(styles.status, styles.stderr).toBe(0);
  expect(styles.stdout).toContain('retro-zine');

  const valid = run('produce', 'validate', 'examples/article-video/storyboard.json', '--mode', 'fast');
  expect(valid.status, valid.stderr).toBe(0);
  expect(valid.stdout).toContain('VALID storyboard');

  const invalid = run('unknown-command');
  expect(invalid.status).toBe(1);
  expect(invalid.stderr).toContain('未知命令');
});

it('keeps SKILL.md compact and linked to progressive stage operations', () => {
  const skillPath = path.join(root, 'SKILL.md');
  const skill = fs.readFileSync(skillPath, 'utf8');
  expect(fs.statSync(skillPath).size).toBeLessThan(16 * 1024);
  expect(skill).toContain('references/skill-operations.md');
  expect(skill).toContain('## Content-first video logic for new projects');
  const guide = fs.readFileSync(path.join(root, 'references/skill-operations.md'), 'utf8');
  for (const sub of ['review prepare', 'deliver approve-storyboard', 'deliver approve-master', 'deliver approve-video']) {
    const {help} = resolveCliCommand([...sub.split(' '), '--help']);
    expect(guide).toContain(help.split('\n')[0].slice('Usage: '.length));
  }
});
