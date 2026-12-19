#!/usr/bin/env node
import {realpathSync} from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const entry = (script, summary, usage, example, guide = 'skill-operations', tsx = true) =>
  ({script: 'scripts/' + script + '.mjs', tsx, summary, usage, example, guide});
const project = 'projects/demo';
const purposes = 'visual-preview|visual-master|in-project-video';
const production = entry('produce', 'Validate, render and write run.json, video and QA reports. Review mode requires current storyboard approval.',
  `<project> [--mode fast|review] [--audio-mode silent|tts|external|auto] [--output-purpose ${purposes}] [--audio-config <file>] [--tts-config <file>] [--retime-from-master] [--from storyboard|validation|assets|safeArea|render|qa] [--force]`,
  project + ' --mode fast --audio-mode silent --output-purpose visual-preview', 'production-pipeline');
const delivery = entry('export-delivery', 'Export the verified MP4 and any master attachments to the project delivery directory.',
  '<project>', project, 'production-pipeline');

export const CLI_ROUTES = {
  status: entry('workflow-status', 'Read the current project stage, active file and next owner.', '<project>', project),
  init: entry('init-project', 'Create a project scaffold. For 2.4 use --shots with the original six styles, or a fixed primary style. Series require --output-purpose.',
    `--slug <topic> [--style <id>] [--shots <id,id,...>] [--video-template <id>] [--font <id>] [--brand-name <name>] [--canvas landscape|portrait] [--input-mode document|document-images] [--color-mode auto|style|source] [--projects-dir <dir>] [--series <series.json> --output-purpose ${purposes}]`,
    '--slug demo --style retro-zine --shots paper-title,semantic-default --projects-dir ./projects'),
  plan: {
    summary: 'Plan content, inspect capabilities and compose motion',
    subcommands: {
      export: entry('export-scene-plan', 'Write script.md and scene-review.md from scene-plan.json.',
        '<project>', project, 'usage-guide'),
      review: entry('content-review', 'Check content and source evidence without writing files.',
        '<project> [--compare <earlier-project>]', project, 'content-planning'),
      motion: entry('plan-motion', 'Preview motion decisions. Only --compose writes a new storyboard.json with generated status.',
        '<project> [--json] [--compose]', project + ' --json', 'motion-planning'),
      shots: entry('list-shots', 'List compatible recipes, auxiliary actions or transitions.',
        '[--style <id>] [--canvas landscape|portrait] [--auxiliary|--transitions] [--json]',
        '--style retro-zine --canvas landscape', 'shot-planning'),
      styles: entry('list-styles', 'List registered Style Packs.',
        '[--content <type>] [--canvas landscape|portrait] [--status <status>] [--json]',
        '--canvas landscape --json', 'style-selection', false),
      templates: entry('list-video-templates', 'List preset video templates and their recipes.',
        '[--template <id>]', '--template retro-zine-explainer', 'style-selection'),
      tts: entry('list-tts-profiles', 'Inspect local TTS readiness without contacting a provider or exposing secrets.',
        '<project>', project, 'tts-setup')
    }
  },
  produce: {
    summary: 'Run production, shot previews, script handoff, voiceover or preflight checks',
    defaultEntry: production,
    subcommands: {
      run: production,
      shot: entry('preview-storyboard-shot', 'Render a new clip and representative frames from a formal storyboard.',
        `<storyboard.json> <scene-id> <new-output.mp4> [--mode fast|review] [--audio-config <file>] [--through-scene <id>] [--output-purpose ${purposes}]`,
        'examples/article-video/storyboard.json hook .tmp/hook.mp4 --mode fast', 'production-pipeline'),
      'script-handoff': entry('prepare-script-handoff', 'Write the recording package under output/script-handoff and update run.json.',
        '<project> [--mode fast|review]', project + ' --mode fast', 'audio-integration'),
      voiceover: entry('synthesize-voiceover', 'Synthesize audio or write a timing proposal. Both may incur provider charges.',
        '<project> [--tts-config <file>] [--reuse] [--refresh-voice] [--force] [--plan-timing <new-storyboard.json> [--speech-cues <file>]]',
        project + ' --tts-config projects/demo/audio/tts-config.json --reuse', 'speech-driven-production'),
      validate: entry('validate-storyboard', 'Check a storyboard without rendering.',
        '<storyboard.json> [--mode fast|review]', 'examples/article-video/storyboard.json --mode fast', 'storyboard-schema'),
      assets: entry('validate-assets', 'Check the manifest, provenance and media files without rendering.',
        '<storyboard.json> [asset-manifest.json]', 'examples/article-video/storyboard.json', 'production-pipeline')
    }
  },
  review: {
    summary: 'Open the local player, preview revisions, archive candidates and inspect storage',
    subcommands: {
      player: entry('review-player', 'Start a loopback player to collect timecoded feedback.',
        '<project>', project, 'usage-guide'),
      preview: entry('review-preview', 'Render and register a revised clip for a pending feedback item.',
        '<project> <feedback-id> [replacement-scene-id]', project + ' feedback-1', 'usage-guide'),
      mobile: entry('mobile-review', 'Write phone-size contact sheets under output/mobile-* for a 9:16 narrated candidate.',
        '<project>', project, 'mobile-production'),
      prepare: entry('prepare-review', 'After QA, create a new unchecked review file inside the project for a master or narrated candidate.',
        '<project> <new-review.json>', project + ' projects/demo/output/manual-review.json', 'production-pipeline'),
      checkpoint: entry('workflow-checkpoint', 'Record a document checkpoint in workflow-checkpoint.json without granting approval.',
        '<project> prepare|review <relative-document> "<goal>"', project + ' prepare script.md "Review narration"', 'skill-operations', false),
      archive: entry('archive-revision', 'Create a compact revision archive before changing inputs or outputs.',
        '<project> <revision-id> [--include <project-relative-path>]', project + ' v001', 'artifact-storage', false),
      storage: entry('inspect-storage', 'Inspect disk usage and duplicate media without deleting files.',
        '<project> [--duplicates] [--json]', project + ' --duplicates --json', 'artifact-storage', false)
    }
  },
  deliver: {
    summary: 'Export verified packages or record human approvals',
    defaultEntry: delivery,
    subcommands: {
      export: delivery,
      'approve-storyboard': entry('approve-storyboard', 'After creator confirmation, bind a reviewed/approved storyboard to reviewer and notes in storyboard-approval.json.',
        '<project> <review.json>', project + ' projects/demo/storyboard-review.json', 'production-pipeline'),
      'approve-master': entry('approve-visual-handoff', 'Record visual handoff only after full playback and completion of the current review file.',
        '<project> <manual-review.json>', project + ' projects/demo/output/manual-review.json', 'production-pipeline'),
      'approve-video': entry('approve-delivery', 'Record narrated delivery only after full playback and completion of the current review file.',
        '<project> <manual-review.json>', project + ' projects/demo/output/manual-review.json', 'production-pipeline')
    }
  }
};

function entryHelp(name, item) {
  return [
    `Usage: frameloom ${name} ${item.usage}`, '', item.summary,
    `Example: frameloom ${name} ${item.example}`,
    `Delegates to: ${item.script}`, `Guide: references/${item.guide}.md`, ''
  ].join('\n');
}

export function formatCliHelp(command, subcommand) {
  if (!command) {
    return [
      'FrameLoom CLI — plan, produce, review and deliver videos.', '',
      'Usage: frameloom <command> [subcommand] [args...]', '', 'Commands:',
      ...Object.entries(CLI_ROUTES).map(([name, route]) => `  ${name.padEnd(12)} ${route.summary}`),
      '', 'Run frameloom <command> [subcommand] --help for usage and examples.',
      'From the repository root: npm run frameloom -- <command> [args...]', ''
    ].join('\n');
  }
  const route = getRoute(command);
  if (route.script) return entryHelp(command, route);
  if (subcommand) {
    if (!Object.hasOwn(route.subcommands, subcommand)) throw unknownSubcommand(command, subcommand, route);
    return entryHelp(`${command} ${subcommand}`, route.subcommands[subcommand]);
  }
  return [
    route.defaultEntry ? entryHelp(command, route.defaultEntry) : `Usage: frameloom ${command} <subcommand> [args...]\n`,
    route.summary, '', 'Subcommands:',
    ...Object.entries(route.subcommands).map(([name, item]) => `  ${name.padEnd(20)} ${item.summary}`),
    '', `Run frameloom ${command} <subcommand> --help for usage and examples.`, ''
  ].join('\n');
}

function getRoute(command) {
  if (!Object.hasOwn(CLI_ROUTES, command)) {
    throw new Error(`未知命令 "${command}"。运行 \`frameloom --help\` 查看可用命令。`);
  }
  return CLI_ROUTES[command];
}

function unknownSubcommand(command, subcommand, route) {
  const available = Object.keys(route.subcommands).join(', ');
  return new Error(`未知子命令 "${command} ${subcommand}"。可用子命令：${available}`);
}

const isHelp = value => value === '-h' || value === '--help';

export function resolveCliCommand(argv) {
  const [command, ...rest] = argv;
  if (!command || isHelp(command) || command === 'help') return {help: formatCliHelp(rest[0], rest[1])};
  const route = getRoute(command);
  const help = rest.some(isHelp);
  if (route.script) return help ? {help: formatCliHelp(command)} : {entry: route, args: rest};
  const [first, ...tail] = rest;
  if (!first || isHelp(first)) return {help: formatCliHelp(command)};
  if (Object.hasOwn(route.subcommands, first)) {
    return help ? {help: formatCliHelp(command, first)} : {entry: route.subcommands[first], args: tail};
  }
  if (!route.defaultEntry) throw unknownSubcommand(command, first, route);
  return help ? {help: formatCliHelp(command)} : {entry: route.defaultEntry, args: rest};
}

export function runCli(argv) {
  const resolved = resolveCliCommand(argv);
  if (resolved.help) {
    process.stdout.write(resolved.help);
    return 0;
  }
  const {entry, args} = resolved;
  // Resolve the loader from FrameLoom while keeping user paths relative to the caller.
  const loader = entry.tsx ? ['--import', import.meta.resolve('tsx/esm')] : [];
  const result = spawnSync(process.execPath, [...loader, path.join(root, entry.script), ...args], {stdio: 'inherit'});
  if (result.error) throw result.error;
  return result.status ?? 1;
}

// Early Node 24 releases lack import.meta.main. npm bin may be a symlink.
if (import.meta.main ?? (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename)) {
  try {
    process.exitCode = runCli(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
