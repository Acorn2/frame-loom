import {SHOT_IDS} from '../schemas/shot-recipe';
import {PROJECT_PALETTE_STYLES} from '../schemas/project-palette';
import type {ActionId, LayerType, TemplateId, TransitionId, SceneVisual} from '../schemas/storyboard';

export const CAPABILITY_MANIFEST = {
  continuousMotion: {version: 'continuous-v1', hosts: ['whiteboard-board', 'scene-narrative', 'annotated-image', 'mechanism-map',
    'product-showcase', 'editorial-explainer', 'scroll-brake', 'document-write', 'row-embed'], sourceBar: 'odometer-roll'},
  choreography: {growthDots: {host: 'odometer-roll', max: 120}, hosts: ['editorial-explainer', 'product-showcase', 'mechanism-map', 'annotated-image', 'scene-narrative'],
    entrances: ['rise', 'settle', 'wipe'], carry: ['chart', 'media', 'image', 'growthDots'], chart: ['unitRows', 'flyFrom', 'difference', 'baseline', 'screen'], camera: 'glide', parts: 'horizontal-atlas'},
  screenshotPointer: {shot: 'product-showcase', action: 'focus', coordinates: 'normalized-source', modes: ['point', 'click'], spotlight: 'source-rect'},
  branding: {styles: ['whiteboard', 'flat-explainer', 'paper-collage', 'annotated-reasoning', 'editorial-typography'], position: 'top-right', sources: ['text', 'local-png']},
  illustrations: {styles: ['whiteboard', 'flat-explainer', 'paper-collage', 'annotated-reasoning', 'editorial-typography'], policy: 'generated-subjects-v1', inputMode: 'document', preparationTool: 'imagegen'},
  hybridVideo: {layerType: 'video', hosts: ['semantic-default'], extensions: ['.mp4', '.mov', '.webm'], defaultMuted: true, controls: ['trimStartSec', 'trimEndSec', 'muted', 'playbackRate', 'fit']},
  mobile: {host: 'semantic-default', style: 'archive-grid', canvas: [1080, 1920],
    kinds: ['media', 'compare', 'sequence'], panels: '2x2', actions: ['enter','draw','focus']},
  layoutPolicies: ['content-first-v1'],
  projectPalette: {schemaVersion: '1.0', orientations: ['landscape'], styles: PROJECT_PALETTE_STYLES, sources: ['assets', 'custom']},
  shots: SHOT_IDS,
  auxiliaryRecipes: ['marker-underline', 'outline-trace', 'paper-tape', 'card-flip', 'scanline-annotate-focus', 'scan-bracket-sweep', 'line-boil', 'speed-ramp-freeze', 'mosaic-reframe'],
  chapterTransitions: ['blinds-wipe', 'bottom-push', 'line-carry-transition', 'print-texture-transitions', 'page-turn-transitions'],
  videoTemplates: ['retro-zine-explainer'],
  semanticExtensions: {networkDirection: ['outward', 'inward'], changeMode: ['compare', 'replace'], mediaFocus: true, shotPattern: ['document-conclusion-deal']},
  purposes: ['opening', 'claim', 'process', 'evidence', 'media', 'closing'],
  templates: ['statement', 'graph-explainer', 'metric-grid', 'interaction-flow'] as TemplateId[],
  visualKinds: ['statement', 'compare', 'sequence', 'network', 'change', 'metric', 'media'] as SceneVisual['kind'][],
  layers: ['node', 'card', 'label', 'annotation', 'metric', 'screenshot', 'object', 'callout', 'video'] as LayerType[],
  actions: ['enter', 'reveal', 'draw', 'focus', 'highlight', 'count', 'camera-push', 'rotate', 'set-state', 'dock', 'demote', 'trace', 'tape'] as ActionId[],
  transitions: ['fade', 'slide', 'paper-wipe', 'carry'] as TransitionId[],
  overlapTransitions: ['overlap-fade', 'overlap-slide', 'overlap-carry', 'overlap-blinds', 'overlap-push-stack', 'overlap-line-carry', 'overlap-ink', 'overlap-barn-door'],
  actionTargets: {
    trace: ['node', 'card'],
    tape: ['node', 'card'],
    dock: ['node', 'card'],
    demote: ['label'],
    enter: ['node', 'card', 'label', 'annotation', 'metric', 'screenshot', 'object', 'callout', 'video'],
    reveal: ['node', 'card', 'label', 'annotation', 'metric', 'screenshot', 'object', 'callout', 'video'],
    draw: ['connection'],
    focus: ['node', 'card', 'label', 'annotation', 'metric', 'screenshot', 'object', 'callout', 'video'],
    highlight: ['node', 'card', 'label', 'annotation', 'metric', 'screenshot', 'object', 'callout', 'video', 'connection'],
    count: ['metric'],
    'camera-push': ['node', 'card', 'label', 'annotation', 'metric', 'screenshot', 'object', 'video'],
    rotate: ['object'],
    'set-state': ['node']
  } as Record<ActionId, string[]>
} as const;
