import {z} from 'zod';
import {UI_LANGUAGES} from '../i18n/ui-text';
import {ShotSchema, ShotSelectionSchema} from './shot-recipe';
import {VideoTemplateRefSchema} from './video-template';
import {FontRefSchema} from './font';
import {ProjectPaletteSchema, PROJECT_PALETTE_STYLES} from './project-palette';

export const STORYBOARD_SCHEMA_VERSION = '2.4' as const;
export const VISUAL_KINDS = ['statement', 'compare', 'sequence', 'network', 'change', 'metric', 'media'] as const;
export const VISUAL_GLYPHS = ['document', 'search', 'map', 'list', 'person', 'timeline', 'video', 'quote', 'spark', 'database', 'chart', 'link'] as const;
export const SCENE_PURPOSES = ['opening', 'claim', 'process', 'evidence', 'media', 'closing'] as const;
export const TEMPLATE_IDS = ['statement', 'graph-explainer', 'metric-grid', 'interaction-flow'] as const;
export const LAYER_TYPES = ['node', 'card', 'label', 'annotation', 'metric', 'screenshot', 'object', 'callout', 'video'] as const;
export const ACTION_IDS = ['enter', 'reveal', 'draw', 'focus', 'highlight', 'count', 'camera-push', 'rotate', 'set-state', 'dock', 'demote', 'trace', 'tape'] as const;
export const TRANSITION_IDS = ['fade', 'slide', 'paper-wipe', 'carry'] as const;
export const OVERLAP_TRANSITION_IDS = ['overlap-fade', 'overlap-slide', 'overlap-carry', 'overlap-blinds', 'overlap-push-stack', 'overlap-line-carry', 'overlap-ink', 'overlap-barn-door'] as const;
export const NODE_STATES = ['upcoming', 'current', 'completed', 'resolved'] as const;

export const StoryboardStatusSchema = z.enum(['draft', 'generated', 'validated', 'reviewed', 'approved']);
export const TemplateIdSchema = z.enum(TEMPLATE_IDS);
export const ScenePurposeSchema = z.enum(SCENE_PURPOSES);
export const LayerTypeSchema = z.enum(LAYER_TYPES);
export const ActionIdSchema = z.enum(ACTION_IDS);
export const TransitionIdSchema = z.enum(TRANSITION_IDS);
export const NodeStateSchema = z.enum(NODE_STATES);
export const VisualKindSchema = z.enum(VISUAL_KINDS);
export const VisualGlyphSchema = z.enum(VISUAL_GLYPHS);
export const OverlapTransitionSchema = z.union([
  z.object({type: z.enum(['overlap-fade', 'overlap-slide', 'overlap-carry']), durationFrames: z.number().int().positive()}).strict(),
  z.object({type: z.enum(['overlap-blinds', 'overlap-push-stack', 'overlap-ink', 'overlap-barn-door']), durationFrames: z.number().int().positive(), chapterBoundary: z.literal(true)}).strict(),
  z.object({type: z.literal('overlap-line-carry'), durationFrames: z.number().int().positive(), chapterBoundary: z.literal(true), carryKey: z.string().min(1).max(50)}).strict()
]);

export const StoryboardStyleRefSchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1)
}).strict();

export const StoryboardProjectSchema = z.object({
  title: z.string().min(1),
  width: z.number().int().positive().max(4096),
  height: z.number().int().positive().max(4096),
  fps: z.number().min(1).max(60),
  durationSec: z.number().positive().max(3600),
  durationFrames: z.number().int().positive().max(216000),
  status: StoryboardStatusSchema,
  language: z.enum(UI_LANGUAGES).optional()
}).strict();

export const StoryboardLayerSchema = z.object({
  id: z.string().min(1),
  type: LayerTypeSchema,
  text: z.string().optional(),
  label: z.string().optional(),
  value: z.union([z.string(), z.number()]).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  color: z.string().optional(),
  asset: z.string().min(1).optional(),
  assetDataUri: z.string().min(1).optional(),
  rotate: z.number().optional(),
  rotationDegrees: z.number().optional(),
  semanticRole: z.string().min(1).optional(),
  glyph: VisualGlyphSchema.optional(),
  target: z.string().min(1).optional(),
  fit: z.enum(['contain', 'cover']).optional(),
  trimStartSec: z.number().nonnegative().optional(),
  trimEndSec: z.number().positive().optional(),
  muted: z.boolean().optional(),
  playbackRate: z.number().min(0.25).max(4).optional(),
  state: NodeStateSchema.optional(),
  replacementGroup: z.string().min(1).optional(),
  visibleFrom: z.number().nonnegative().optional(),
  visibleUntil: z.number().positive().optional()
}).strict();

export const StoryboardConnectionSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  label: z.string().optional()
}).strict();

export const StoryboardBeatSchema = z.object({
  id: z.string().min(1),
  target: z.string().min(1),
  action: ActionIdSchema,
  state: NodeStateSchema.optional(),
  start: z.number().nonnegative(),
  duration: z.number().positive()
}).strict();

export const StoryboardCaptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  start: z.number().nonnegative(),
  end: z.number().positive()
}).strict();

export const SceneVisualSchema = z.object({
  kind: VisualKindSchema,
  explanation: z.string().min(1),
  representation: z.enum(['diagram', 'source-media']),
  shotPattern: z.enum(['document-conclusion-deal']).optional(),
  networkDirection: z.enum(['outward', 'inward']).optional(),
  changeMode: z.enum(['compare', 'replace']).optional(),
  mediaFocus: z.object({
    x: z.number().min(0).max(1), y: z.number().min(0).max(1),
    width: z.number().min(0.25).max(1), height: z.number().min(0.25).max(1),
    start: z.number().nonnegative(), duration: z.number().positive(),
    label: z.string().min(1).max(40)
  }).strict().refine((focus) => focus.x + focus.width <= 1 && focus.y + focus.height <= 1, '聚焦区域不能超出图片。').optional(),
  anchorId: z.string().min(1).optional(),
  beforeId: z.string().min(1).optional(),
  afterId: z.string().min(1).optional(),
  unit: z.string().min(1).optional(),
  source: z.string().min(1).optional()
}).strict();

export const StoryboardSceneSchema = z.object({
  id: z.string().min(1).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, 'scene id 只能包含字母、数字、下划线和连字符，且不能作为路径。'),
  template: TemplateIdSchema,
  purpose: ScenePurposeSchema.optional(),
  title: z.string(),
  primaryClaim: z.string().min(1).optional(),
  mobile: z.object({
    column: z.string().trim().min(1).max(10),
    section: z.string().trim().min(1).max(12),
    panel: z.number().int().min(0).max(3).optional()
  }).strict().optional(),
  visual: SceneVisualSchema.optional(),
  shot: ShotSchema.optional(),
  attentionTarget: z.string().min(1).optional(),
  narration: z.string().max(20000).refine(text => [...text].length <= 10000, '单场旁白不能超过 10000 个 Unicode 字符。'),
  durationFrames: z.number().int().positive().max(216000),
  layers: z.array(StoryboardLayerSchema).max(200),
  connections: z.array(StoryboardConnectionSchema).max(1000),
  beats: z.array(StoryboardBeatSchema).max(1000),
  captions: z.array(StoryboardCaptionSchema).max(2000),
  transitionIn: OverlapTransitionSchema.optional(),
  transitionOut: TransitionIdSchema.optional(),
  outro: z.object({holdFrames: z.number().int().nonnegative(), fadeFrames: z.number().int().nonnegative()}).strict().optional()
}).strict();

export const StoryboardSchema = z.object({
  schemaVersion: z.enum(['2.1', '2.2', '2.3', STORYBOARD_SCHEMA_VERSION]),
  style: StoryboardStyleRefSchema,
  font: FontRefSchema.optional(),
  palette: ProjectPaletteSchema.optional(),
  videoTemplate: VideoTemplateRefSchema.optional(),
  shotRecipes: ShotSelectionSchema.optional(),
  layoutPolicy: z.literal('content-first-v1').optional(),
  motionPolicy: z.literal('style-directed-v1').optional(),
  project: StoryboardProjectSchema,
  scenes: z.array(StoryboardSceneSchema).min(1).max(1000)
}).strict().superRefine((board, ctx) => {
  for (const [i, scene] of board.scenes.entries()) {
    for (const [j, layer] of scene.layers.entries()) {
      const hasVideoControls = layer.trimStartSec !== undefined || layer.trimEndSec !== undefined || layer.muted !== undefined || layer.playbackRate !== undefined;
      if (hasVideoControls && layer.type !== 'video') {
        ctx.addIssue({code: 'custom', path: ['scenes', i, 'layers', j], message: 'trimStartSec、trimEndSec、muted 和 playbackRate 仅适用于 video 图层。'});
      }
      if (layer.type === 'video' && layer.trimEndSec !== undefined && layer.trimEndSec <= (layer.trimStartSec ?? 0)) {
        ctx.addIssue({code: 'custom', path: ['scenes', i, 'layers', j, 'trimEndSec'], message: 'trimEndSec 必须晚于 trimStartSec。'});
      }
    }
    if (scene.visual?.mediaFocus && scene.layers.some(l => l.type === 'video')) {
      ctx.addIssue({code: 'custom', path: ['scenes', i, 'visual', 'mediaFocus'], message: 'video 图层暂不支持静态图 mediaFocus，请使用视频自身裁剪或独立镜头。'});
    }
    if (!scene.mobile) continue;
    const fail = (message: string) => ctx.addIssue({code: 'custom', path: ['scenes', i, 'mobile'], message});
    const kind = scene.visual?.kind;
    if (!board.layoutPolicy || board.style.id !== 'archive-grid' || board.project.width !== 1080 ||
        board.project.height !== 1920 || scene.shot?.id !== 'semantic-default' ||
        !['media','compare','sequence'].includes(kind ?? '')) fail('手机编排仅支持瑞士蓝 1080×1920 内容优先语义镜头。');
    if (scene.mobile.panel !== undefined && (kind !== 'media' || scene.layers[0]?.type !== 'object')) fail('四格取景只用于插画对象。');
    if (scene.visual?.mediaFocus || scene.transitionIn || board.scenes[i+1]?.transitionIn ||
        scene.beats.some(b => !['enter','draw','focus'].includes(b.action))) fail('手机编排使用独立入场、连线、聚焦，不叠加转场或媒体聚焦。');
    if (scene.title.length > 18 || scene.title.split('\n').length > 2 || (scene.primaryClaim?.length ?? 0) > 20 ||
        scene.layers.length > 3 || scene.layers.some(l => (l.label?.length ?? 0) > 12 || (l.text?.length ?? 0) > 16))
      fail('手机镜头最多三项，标题最多两行共 18 字，结论 20 字，名称 12 字，说明 16 字。');
  }
  if (board.motionPolicy && (board.schemaVersion !== '2.4' || board.project.status !== 'draft' || !board.shotRecipes?.length)) {
    ctx.addIssue({code: 'custom', path: ['motionPolicy'], message: '风格动作编排仅用于有明确配方集合的 2.4 草稿。'});
  }
  if (board.layoutPolicy && board.schemaVersion !== '2.4') ctx.addIssue({code: 'custom', path: ['layoutPolicy'], message: '内容优先布局仅支持 2.4。'});
  if (board.layoutPolicy) for (const scene of board.scenes) {
    const native = scene.shot && ['semantic-default', 'compare-reveal', 'network-expand'].includes(scene.shot.id);
    if (!scene.shot || scene.shot.version !== (native ? '1.0.0' : '1.2.0')) ctx.addIssue({code: 'custom', path: ['layoutPolicy'], message: '内容优先布局仅支持当前镜头版本；历史分镜保持原布局。'});
  }
  if (board.palette) {
    if (board.schemaVersion !== '2.4') ctx.addIssue({code: 'custom', path: ['palette'], message: '项目配色仅支持 2.4。'});
    if (board.project.width <= board.project.height) ctx.addIssue({code: 'custom', path: ['palette'], message: '项目配色首版仅支持横屏。'});
    if (!(PROJECT_PALETTE_STYLES as readonly string[]).includes(board.style.id)) ctx.addIssue({code: 'custom', path: ['palette'], message: '当前风格未声明项目配色能力。'});
    for (const scene of board.scenes) {
      const native = scene.shot && ['semantic-default', 'compare-reveal', 'network-expand'].includes(scene.shot.id);
      if (!scene.shot || scene.shot.version !== (native ? '1.0.0' : '1.2.0')) ctx.addIssue({code: 'custom', path: ['palette'], message: '项目配色不能用于历史镜头版本。'});
    }
  }
  if (board.schemaVersion !== '2.4' && board.videoTemplate) ctx.addIssue({code: 'custom', path: ['videoTemplate'], message: 'videoTemplate 仅支持 2.4。'});
  if (board.schemaVersion !== '2.4' && board.shotRecipes) ctx.addIssue({code: 'custom', path: ['shotRecipes'], message: 'shotRecipes 仅支持 2.4。'});
  board.scenes.forEach((scene, index) => {
    const fail = (field: string, message: string) => ctx.addIssue({code: 'custom', path: ['scenes', index, field], message});
    if (board.schemaVersion === '2.4') {
      if (!scene.shot) fail('shot', '2.4 每场必须显式声明 shot。');
      if (!scene.visual) fail('visual', '2.4 每场必须声明 visual。');
      if (scene.visual?.shotPattern) fail('visual.shotPattern', '2.4 不接受旧 shotPattern，请显式迁移。');
    } else {
      if (scene.transitionIn && ['overlap-blinds', 'overlap-push-stack', 'overlap-line-carry', 'overlap-ink', 'overlap-barn-door'].includes(scene.transitionIn.type)) fail('transitionIn', '换章配方仅支持 2.4。');
      if (scene.shot) fail('shot', 'shot 仅支持 2.4。');
      if (scene.beats.some((beat) => ['dock', 'demote', 'trace', 'tape'].includes(beat.action))) fail('beats', '配方专用动作仅支持 2.4。');
    }
  });
});

export type StoryboardStatus = z.infer<typeof StoryboardStatusSchema>;
export type TemplateId = z.infer<typeof TemplateIdSchema>;
export type ScenePurpose = z.infer<typeof ScenePurposeSchema>;
export type LayerType = z.infer<typeof LayerTypeSchema>;
export type ActionId = z.infer<typeof ActionIdSchema>;
export type TransitionId = z.infer<typeof TransitionIdSchema>;
export type StoryboardStyleRef = z.infer<typeof StoryboardStyleRefSchema>;
export type StoryboardProject = z.infer<typeof StoryboardProjectSchema>;
export type StoryboardLayer = z.infer<typeof StoryboardLayerSchema>;
export type StoryboardConnection = z.infer<typeof StoryboardConnectionSchema>;
export type StoryboardBeat = z.infer<typeof StoryboardBeatSchema>;
export type StoryboardCaption = z.infer<typeof StoryboardCaptionSchema>;
export type SceneVisual = z.infer<typeof SceneVisualSchema>;
export type StoryboardScene = z.infer<typeof StoryboardSceneSchema>;
export type Storyboard = z.infer<typeof StoryboardSchema>;

export function isStoryboard(value: unknown): value is Storyboard {
  return StoryboardSchema.safeParse(value).success;
}
