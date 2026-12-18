import {compareAssetIssues} from './lib/compare-assets.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {AssetManifestSchema} from '../src/schemas/asset-manifest.ts';
import {ProjectInputSchema} from '../src/schemas/project-input.ts';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {resolvePaletteEvidence} from './lib/project-palette.mjs';
import {generatedAssetIssues} from './lib/illustrations.mjs';

function isInsideDirectory(directory, candidate) {
  const relative = path.relative(directory, candidate);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

// File names alone cannot distinguish the result from a renamed copy of the input.
// Call only after every asset path has passed manifest and file checks.
export function checkClickResults(scenes, fingerprint) {
  const issues = [];
  for (const [index, scene] of scenes.entries()) {
    if (scene.shot?.id !== 'product-showcase') continue;
    const clicks = scene.shot.focus.filter(f => f.pointer?.mode === 'click');
    if (!clicks.length) continue;
    const screenshots = s => s?.shot?.id === 'product-showcase'
      ? s.layers.filter(l => l.type === 'screenshot' && l.asset && s.shot.slots.items.includes(l.id)) : [];
    const before = new Set(screenshots(scene).map(l => fingerprint(l.asset)));
    if (!screenshots(scenes[index + 1]).some(l => !before.has(fingerprint(l.asset)))) {
      issues.push(`scene ${scene.id}: 点击后请在下一场展示新的界面截图，改名或重复使用原图无法呈现操作结果。`);
    }
  }
  return issues;
}

export function validateAssets(storyboardPath, manifestPath) {
  const resolvedStoryboard = path.resolve(storyboardPath);
  const resolvedManifest = path.resolve(manifestPath ?? path.join(path.dirname(resolvedStoryboard), 'asset-manifest.json'));
  const issues = [];
  let storyboard;
  let manifest;
  let projectInput;
  try {
    const parsed = StoryboardSchema.safeParse(JSON.parse(fs.readFileSync(resolvedStoryboard, 'utf8')));
    if (!parsed.success) return parsed.error.issues.map((item) => `storyboard.${item.path.join('.')}: ${item.message}`);
    storyboard = parsed.data;
  } catch (error) {
    return [`storyboard: ${error instanceof Error ? error.message : String(error)}`];
  }
  try {
    const parsed = AssetManifestSchema.safeParse(JSON.parse(fs.readFileSync(resolvedManifest, 'utf8')));
    if (!parsed.success) return parsed.error.issues.map((item) => `asset-manifest.${item.path.join('.')}: ${item.message}`);
    manifest = parsed.data;
  } catch (error) {
    return [`asset-manifest: ${error instanceof Error ? error.message : String(error)}`];
  }
  const inputPath = path.join(path.dirname(resolvedStoryboard), 'project-input.json');
  if (fs.existsSync(inputPath)) {
    try {
      const parsed = ProjectInputSchema.safeParse(JSON.parse(fs.readFileSync(inputPath, 'utf8')));
      if (!parsed.success) return parsed.error.issues.map((item) => `project-input.${item.path.join('.')}: ${item.message}`);
      projectInput = parsed.data;
    } catch (error) {
      return [`project-input: ${error instanceof Error ? error.message : String(error)}`];
    }
  }

  const mediaLayers = storyboard.scenes.flatMap((scene) => scene.layers.filter((layer) => ['screenshot', 'object'].includes(layer.type)));
  const visibleMediaLayers = storyboard.scenes.flatMap((scene) => {
    if (storyboard.schemaVersion === '2.2' && scene.purpose !== 'media') return [];
    return scene.layers.filter((layer) => ['screenshot', 'object'].includes(layer.type));
  });
  if (projectInput?.inputMode === 'document') {
    const generated = new Set(manifest.assets.filter(asset => asset.generation).map(asset => path.resolve(path.dirname(resolvedManifest), asset.path)));
    const canIllustrate = projectInput.illustrationPolicy === 'generated-subjects-v1';
    if (mediaLayers.some(layer => !canIllustrate || layer.type !== 'object' || !layer.asset || !generated.has(path.resolve(path.dirname(resolvedStoryboard), layer.asset)))
      || manifest.assets.some(asset => ['image', 'screenshot'].includes(asset.type) && asset.usage !== 'palette-reference' && (!canIllustrate || !asset.generation))) {
      issues.push('project-input.inputMode 为 document：不能使用图片或截图，除显式生图策略下已登记的生成主体；真实素材需选择 document-images。');
    }
  } else if (projectInput?.inputMode === 'document-images' && visibleMediaLayers.length === 0) {
    issues.push('project-input.inputMode 为 document-images：分镜至少需要一个可见的图片或截图镜头；Storyboard 2.2 请使用 media purpose。');
  }
  issues.push(...generatedAssetIssues(path.dirname(resolvedStoryboard), storyboard, manifest, projectInput));

  if (projectInput?.colorMode === 'style' && storyboard.palette) issues.push('colorMode 为 style：不能同时启用项目配色。');
  if (projectInput?.palettePolicy === 'source-roles-v1' && storyboard.palette && storyboard.palette.schemaVersion !== '1.1') issues.push('source-roles-v1：新项目必须使用 palette 1.1，完整记录背景、文字、表面及强调色；不能只替换强调色。');
  if (projectInput?.colorMode === 'source' && storyboard.palette?.source !== 'assets') issues.push('colorMode 为 source：必须采用已登记的产品素材配色，不能静默回退。');
  if (projectInput?.colorMode === 'auto' && !storyboard.palette && manifest.assets.some(asset => ['palette-reference', 'both'].includes(asset.usage)) && !projectInput.colorFallbackReason) issues.push('自动配色未采用已登记参考：请采用配色或在 colorFallbackReason 记录原因。');
  try {resolvePaletteEvidence(storyboard.palette, path.dirname(resolvedStoryboard));} catch (error) {issues.push(`palette: ${error.message}`);}

  const ids = new Set();
  const assetsByPath = new Map();
  const manifestDirectory = path.dirname(resolvedManifest);
  const realManifestDirectory = fs.realpathSync(manifestDirectory);
  for (const asset of manifest.assets) {
    if (['palette-reference', 'both'].includes(asset.usage) && !['image', 'screenshot'].includes(asset.type)) issues.push(`配色参考必须为 image/screenshot：${asset.id}`);
    if (ids.has(asset.id)) issues.push(`重复 asset id：${asset.id}`);
    ids.add(asset.id);
    const isRelative = !path.isAbsolute(asset.path);
    const normalized = path.normalize(!isRelative
      ? path.resolve(asset.path)
      : path.resolve(manifestDirectory, asset.path));
    if (assetsByPath.has(normalized)) issues.push(`重复 asset path：${asset.path}`);
    assetsByPath.set(normalized, asset);
    if (isRelative && !isInsideDirectory(manifestDirectory, normalized)) {
      issues.push(`manifest asset 相对路径不能逃出项目目录：${asset.path}`);
      continue;
    }
    try {
      if (isRelative && !isInsideDirectory(realManifestDirectory, fs.realpathSync(normalized))) {
        issues.push(`manifest asset 相对路径不能逃出项目目录：${asset.path}`);
        continue;
      }
      const stat = fs.statSync(normalized);
      if (stat.size > 64 * 1024 * 1024) issues.push(`单个素材超过 64 MiB，请压缩或拆分：${asset.path}`);
      if (!stat.isFile() || stat.size === 0) issues.push(`manifest asset 不存在或为空：${asset.path}`);
    } catch {
      issues.push(`manifest asset 不存在或为空：${asset.path}`);
    }
  }
  for (const scene of storyboard.scenes) {
    issues.push(...compareAssetIssues(scene, path.dirname(resolvedStoryboard)));
    for (const layer of scene.layers) {
      if (!['screenshot', 'object'].includes(layer.type) || !layer.asset) continue;
      const layerAssetPath = path.resolve(path.dirname(resolvedStoryboard), layer.asset);
      const asset = assetsByPath.get(path.normalize(layerAssetPath));
      if (!asset) {
        issues.push(`scene ${scene.id}, layer ${layer.id}: ${layer.type} 未登记在 asset-manifest.json：${layer.asset}`);
      } else if (asset.usage === 'palette-reference') {
        issues.push(`scene ${scene.id}, layer ${layer.id}: 仅配色参考不能作为画面素材，请声明 both：${asset.id}`);
      } else if (layer.type === 'screenshot' && asset.type !== 'screenshot') {
        issues.push(`scene ${scene.id}, layer ${layer.id}: screenshot 在 asset-manifest.json 中登记为 ${asset.type}：${asset.path}`);
      } else if (layer.type === 'object' && asset.type !== 'image') {
        issues.push(`scene ${scene.id}, layer ${layer.id}: object 在 asset-manifest.json 中必须登记为 image：${asset.path}`);
      }
    }
  }
  if (!issues.length) {
    const digest = file => createHash('sha256').update(fs.readFileSync(path.resolve(path.dirname(resolvedStoryboard), file))).digest('hex');
    issues.push(...checkClickResults(storyboard.scenes, digest));
  }
  return issues;
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : null;
if (invokedPath === import.meta.url) {
  const [storyboardPath, manifestPath] = process.argv.slice(2);
  if (!storyboardPath) {
    console.error('Usage: npm run validate:assets -- <storyboard.json> [asset-manifest.json]');
    process.exit(1);
  }
  const issues = validateAssets(storyboardPath, manifestPath);
  if (issues.length > 0) {
    for (const item of issues) console.error(`ERROR ${item}`);
    process.exit(1);
  }
  console.log(`VALID ASSETS ${path.resolve(storyboardPath)}`);
}
