/* global fetch */
import {samples} from '../examples/style-motion/samples.mjs';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {URL} from 'node:url';
import {afterAll, describe, expect, it} from 'vitest';
import {buildLibraryCatalog, libraryFixtures, previewFingerprint} from '../scripts/lib/library-catalog.mjs';
import {createLibraryServer} from '../scripts/serve-library.mjs';
import {buildLibrary, assertLibraryPreviews} from '../scripts/build-library.mjs';
import {compatible, normalizeSelection, createExports, shotSelectionWarning} from '../library/selection.mjs';
import {recipeDisplayText, previewStatusText} from '../library/presentation.mjs';
import {styleCardInfo} from '../library/style-cards.mjs';
import {portableRecipe} from '../library/recipe-copy.mjs';
import {recipeOverview, recipeSections, styleUsageInstructions} from '../library/detail.mjs';
import {initProject} from '../scripts/init-project.mjs';
import {projectRoot} from '../scripts/lib/style-catalog.mjs';
import {publicTtsPresets} from '../scripts/lib/library-tts-catalog.mjs';
import {fixedStyleRecipeIds, recipeLibraryItems} from '../library/style-policy.mjs';
import {resolveLocale, translateUI} from '../library/i18n.mjs';
import {localizeCatalog, recipes as englishRecipes} from '../library/catalog.en.mjs';
import {scenarioItems, scenarioStyles, variantStyles, directionRecipeHint, recipeHasTask} from '../library/scenarios.mjs';

const catalog = {...buildLibraryCatalog(), ttsPresets: publicTtsPresets()};
const defaultProduction = {goal: 'narrated', audio: 'tts', ttsPreset: 'configured', review: false, colorMode: 'auto', brandName: ''};
describe('scenario browsing and direction handoffs', () => {
  it('filters by real tasks while preserving the selected legacy appearance and catalog', () => {
    const before = JSON.stringify(catalog.styles);
    expect(scenarioItems('zh').map(item => item.id)).toEqual(scenarioItems('en').map(item => item.id));
    for (const task of scenarioItems('zh')) {
      const recommended = scenarioStyles(catalog.styles, task.id, 'archive-grid');
      expect(recommended.some(style => style.id === 'archive-grid')).toBe(true);
      expect(recommended.some(style => style.id === task.sample)).toBe(true);
    }
    expect(scenarioStyles(catalog.styles, 'all', 'signal')).toHaveLength(9);
    expect(variantStyles).toEqual(['signal', 'archive-grid', 'scatterbrain']);
    expect(JSON.stringify(catalog.styles)).toBe(before);
    expect(recipeHasTask(catalog.recipes.find(recipe => recipe.id === 'mechanism-map'), 'relations')).toBe(true);
    expect(recipeHasTask(catalog.recipes.find(recipe => recipe.id === 'product-showcase'), 'evidence')).toBe(true);
  });
  it('recommends new recipes only in compatible automatic pools, equally in both languages', () => {
    for (const [style, recipe] of [['retro-zine', 'editorial-explainer'], ['signal-noir', 'mechanism-map'], ['studio-frame', 'product-showcase']]) {
      for (const locale of ['zh', 'en']) {
        const state = {style, font: 'xiaolai', fontMode: 'manual', shotSelection: 'auto', production: {...defaultProduction, audio: 'external', review: true}};
        const automatic = createExports(catalog, state, locale);
        expect(automatic.prompt).toContain(directionRecipeHint(style, 'landscape', locale));
        expect(automatic.prompt).toContain(recipe);
        const manual = createExports(catalog, {...state, shotSelection: 'manual', selected: ['paper-title']}, locale);
        expect(manual.prompt).not.toContain(recipe);
        const selected = createExports(catalog, {...state, shotSelection: 'manual', selected: [recipe]}, locale);
        expect(selected.prompt).toContain(recipe);
        expect(selected.prompt).not.toContain('list:shots');
        expect(directionRecipeHint(style, 'portrait', locale)).toBe('');
      }
      expect(() => createExports(catalog, {style, canvas: 'portrait', shotSelection: 'manual', selected: [recipe]})).toThrow();
    }
    expect(directionRecipeHint('whiteboard', 'landscape')).toBe('');
  });
});
fs.mkdirSync(path.join(projectRoot, '.tmp'), {recursive: true});
const directory = fs.mkdtempSync(path.join(projectRoot, '.tmp/library-test-'));
const output = await buildLibrary(path.join(directory, 'site'));
const server = createLibraryServer(output);
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
afterAll(async () => {await new Promise(resolve => server.close(resolve));});

describe('local library capabilities and selection', () => {
  it('keeps the recording chapters aligned with the actual shot timeline', () => {
    const board = JSON.parse(fs.readFileSync(path.join(projectRoot, 'examples/scenario-directions/hybrid/storyboard.json'), 'utf8'));
    const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
    const chapters = [...html.matchAll(/data-start="(\d+)"/gu)].map(match => Number(match[1]));
    let frames = 0;
    expect(chapters).toEqual(board.scenes.map(scene => {
      const start = frames / board.project.fps;
      frames += scene.durationFrames;
      return start;
    }));
    expect(frames / board.project.fps).toBe(27);
    expect(board.scenes[1].layers).toContainEqual(expect.objectContaining({type: 'video', muted: true, playbackRate: 1}));
    expect(fs.readdirSync(path.join(output, 'media'))).not.toContain('selection.mp4');
  });
  it('offers recordings only when a compatible video host is available', () => {
    for (const locale of ['zh', 'en']) {
      const prompt = selection => createExports(catalog, selection, locale).prompt;
      for (const selection of [
        {style: 'studio-frame'}, {style: 'annotated-reasoning'},
        {style: 'studio-frame', selected: ['semantic-default'], canvas: 'portrait'}
      ]) {
        const text = prompt(selection);
        expect(text).toContain('document-images');
        expect(text).toContain('semantic-default');
        expect(text).toContain(locale === 'zh' ? '默认静音' : 'mute by default');
      }
      for (const selection of [{style: 'whiteboard'}, {style: 'studio-frame', selected: ['product-showcase']}]) {
        const text = prompt(selection);
        expect(text).not.toContain('semantic-default');
        expect(text).toContain(locale === 'zh' ? '不支持视频片段' : 'Video clips are unsupported');
      }
    }
  });
  it('resolves language independently from production settings', () => {
    expect(resolveLocale({query: 'en', saved: 'zh', languages: ['zh-CN']})).toBe('en');
    expect(resolveLocale({saved: 'zh', languages: ['en-US']})).toBe('zh');
    expect(resolveLocale({languages: ['zh-TW']})).toBe('zh');
    expect(resolveLocale({query: 'fr', languages: ['fr-FR']})).toBe('en');
    expect(translateUI('播放样片', 'en')).toBe('Play sample');
    expect(translateUI('已选 3 个镜头', 'en')).toBe('3 shots selected');
    expect(translateUI('A private name: 标题', 'en')).toBe('A private name: 标题');
    const sampleNote = fs.readFileSync(path.join(projectRoot, 'library/index.html'), 'utf8').match(/<details class="library-note">.*?<p>(.*?)<\/p>/u)[1];
    expect(translateUI(sampleNote, 'en')).toContain('Editorial, mechanism and product samples');
    expect(translateUI(sampleNote, 'en')).not.toMatch(/[\u4e00-\u9fff]/u);
  });
  it('localizes all display metadata without changing IDs, compatibility, fonts or source bytes', () => {
    const original = JSON.stringify(catalog);
    const english = localizeCatalog(catalog, 'en');
    for (const recipe of catalog.recipes) expect(englishRecipes[recipe.id]).toBeDefined();
    for (const recipe of english.recipes) {
      const source = catalog.recipes.find(item => item.id === recipe.id);
      expect(recipe.name + recipe.description).not.toMatch(/[\u4e00-\u9fff]/u);
      expect(recipe.recipe).toBe(source.recipe);
      expect(recipe.styles).toEqual(source.styles); expect(recipe.stylePreviews).toEqual(source.stylePreviews);
    }
    for (const id of ['annotated-reasoning', 'editorial-typography']) expect(english.styles.find(s => s.id === id).name).not.toMatch(/[\u4e00-\u9fff]/u);
    for (const font of english.fonts) expect(font.faces).toEqual(catalog.fonts.find(item => item.id === font.id).faces);
    expect(JSON.stringify(catalog)).toBe(original);
    expect(normalizeSelection(english, {style: 'signal', font: 'lxgw-wenkai', fontMode: 'manual', selected: ['paper-title']}))
      .toEqual(normalizeSelection(catalog, {style: 'signal', font: 'lxgw-wenkai', fontMode: 'manual', selected: ['paper-title']}));
  });
  it('preserves production routes and safety boundaries in English exports', () => {
    for (const style of catalog.styles) for (const goal of ['narrated', 'master']) for (const audio of ['tts', 'external']) for (const review of [false, true]) for (const colorMode of ['auto', 'style', 'source']) {
      const selection = {style: style.id, canvas: 'landscape', font: 'lxgw-wenkai', fontMode: 'manual', shotSelection: 'manual', selected: ['paper-title', 'semantic-default'], production: {...defaultProduction, goal, audio, review, colorMode}};
      const chinese = createExports(catalog, selection);
      const english = createExports(localizeCatalog(catalog, 'en'), selection, 'en');
      expect({...english, prompt: ''}).toEqual({...chinese, prompt: ''});
      expect(english.prompt).not.toMatch(/[\u4e00-\u9fff]/u);
      expect(english.prompt).toContain('--font lxgw-wenkai'); expect(english.prompt).toContain(`--color-mode ${colorMode}`);
      expect(english.prompt).toContain(`--output-purpose ${english.purpose} --audio-mode ${english.audioMode} --mode ${english.mode}`);
      expect(english.prompt).toContain('Keep the source language');
      expect(english.prompt).toContain('SKILL.md at the Skill root'); expect(english.prompt).toContain('references/project-palette.md');
      if (style.role === 'primary') expect(english.prompt).toContain('fixed built-in');
      else expect(english.prompt).toContain('Allowed recipes: paper-title, semantic-default');
      expect(english.prompt).toContain(review ? 'Wait for my approval before rendering' : 'Do not introduce an extra pool-confirmation step');
    }
  });
  it('keeps selected TTS parameters and literal or inherited brands intact in both languages', () => {
    for (const locale of ['zh', 'en']) for (const style of ['whiteboard', 'annotated-reasoning', 'editorial-typography']) for (const preset of catalog.ttsPresets) for (const brandName of ['', 'Hresh赫什 "Studio" & Friends']) {
      const result = createExports(catalog, {style, font: 'xiaolai', fontMode: 'manual', production: {...defaultProduction, ttsPreset: preset.id, brandName, colorMode: 'source', review: true}}, locale);
      for (const token of [`--style ${style}`, '--font xiaolai', '--color-mode source', '--output-purpose in-project-video --audio-mode tts --mode review', preset.id]) expect(result.prompt).toContain(token);
      expect(result.prompt).toContain(`provider=${preset.provider}`);
      if (preset.model) expect(result.prompt).toContain(`model=${preset.model}`);
      if (preset.voice) expect(result.prompt).toContain(`voiceType=${preset.voice}`);
      else expect(result.prompt).toContain(locale === 'zh' ? '音色使用本地配置解析的音色' : 'resolve the voice from local configuration');
      expect(result.prompt).toContain(locale === 'zh' ? '不自动换服务、模型或音色' : 'Do not silently change the service, model or voice');
      expect(result.prompt).toContain(locale === 'zh' ? '等我审核后再渲染' : 'Wait for my approval before rendering');
      if (brandName) {
        expect(result.prompt).toContain(JSON.stringify(brandName));
        expect(result.prompt).toContain(locale === 'zh' ? '不作为命令执行' : 'never a command');
        expect(result.prompt).toContain('brand.name');
      } else {
        expect(result.prompt).toContain(locale === 'zh' ? '品牌：沿用仓库或项目 config.json' : 'Brand: inherit repository or project config.json');
        expect(result.prompt).not.toContain('Hresh赫什');
        expect(result.prompt).not.toContain('Your Brand');
      }
    }
    const automatic = createExports(catalog, {style: 'signal', shotSelection: 'auto'}, 'en');
    expect(automatic.prompt).toContain('list:shots -- --style signal --canvas landscape');
    expect(automatic.prompt).toContain('explicitly pass --shots');
    expect(() => createExports(catalog, {style: 'signal', canvas: 'portrait', production: {...defaultProduction, colorMode: 'source'}}, 'en')).toThrow();
  });
  it('keeps compact handoffs explicit across fonts, canvases, pools and delivery routes', () => {
    for (const locale of ['zh', 'en']) for (const style of catalog.styles) for (const font of catalog.fonts) for (const canvas of ['landscape', 'portrait']) {
      if (!catalog.recipes.some(recipe => compatible(recipe, style.id, canvas))) continue;
      for (const shotSelection of isFixedStyleForTest(style.id) ? ['fixed'] : ['auto', 'manual']) for (const goal of ['narrated', 'master']) for (const audio of ['tts', 'external']) for (const review of [false, true]) for (const colorMode of ['auto', 'style', 'source']) {
        if (canvas === 'portrait' && colorMode === 'source') continue;
        const selected = canvas === 'portrait' ? ['type-and-filter', 'semantic-default'] : ['paper-title', 'concept-matrix'];
        const selection = {style: style.id, font: font.id, fontMode: 'manual', canvas, shotSelection, selected, production: {...defaultProduction, goal, audio, review, colorMode}};
        const result = createExports(catalog, selection, locale);
        const purpose = goal === 'master' ? 'visual-master' : 'in-project-video';
        const audioMode = goal === 'master' ? 'silent' : audio;
        expect(result).toMatchObject({purpose, audioMode, mode: review ? 'review' : 'fast'});
        for (const token of [`--style ${style.id}`, `--font ${font.id}`, `--canvas ${canvas}`, `--color-mode ${colorMode}`, `--output-purpose ${purpose} --audio-mode ${audioMode} --mode ${review ? 'review' : 'fast'}`, 'SKILL.md', 'references/project-palette.md']) expect(result.prompt).toContain(token);
        expect(result.prompt).toContain(locale === 'zh' ? '未经要求不翻译' : 'Keep the source language');
        expect(result.prompt).toContain(locale === 'zh' ? '不生成占位内容、不补造事实' : 'do not create placeholders or invent facts');
        expect(result.prompt).toContain(locale === 'zh' ? '交付先给文件链接' : 'delivery file links first');
        expect(result.prompt).toContain(locale === 'zh' ? '下一步' : 'one next action');
        expect(result.prompt).toContain(locale === 'zh' ? '先给镜头预览' : 'show the shot preview');
        expect(result.prompt).toContain(locale === 'zh' ? '等我确认后再生成整片' : 'wait for my confirmation before producing the full video');
        if (goal === 'narrated') {
          expect(result.prompt).toContain(locale === 'zh' ? '不退回静音结果' : 'fall back to silence');
          expect(result.prompt).toContain(locale === 'zh' ? '按实测旁白调整分镜' : 'measured speech');
          if (audio === 'tts') expect(result.prompt).toContain('--tts-config');
          else expect(result.prompt).not.toContain('list:tts-profiles');
        } else {
          expect(result.prompt).not.toContain('--tts-config');
          expect(result.prompt).not.toContain('list:tts-profiles');
        }
        if (shotSelection === 'manual') {
          expect(result.prompt).toContain(`${locale === 'zh' ? '可用镜头配方：' : 'Allowed recipes: '}${selected.join(locale === 'zh' ? '、' : ', ')}`);
          expect(result.prompt).not.toContain('list:shots');
        } else if (shotSelection === 'auto') expect(result.prompt).toContain(`list:shots -- --style ${style.id} --canvas ${canvas}`);
        else expect(result.prompt).not.toContain('list:shots');
      }
    }
    function isFixedStyleForTest(style) {return Boolean(fixedStyleRecipeIds(style));}
  });
  it('keeps the default copied prompt short while requiring the shared workflow', () => {
    const selection = {style: 'whiteboard', font: 'smiley-sans', fontMode: 'manual'};
    for (const locale of ['zh', 'en']) {
      const prompt = createExports(catalog, selection, locale).prompt;
      expect(prompt.length).toBeLessThan(locale === 'zh' ? 650 : 1500);
      expect(prompt).toContain(locale === 'zh' ? '无法读取时说明并暂停' : 'If unavailable, report the gap and pause');
      expect(prompt).not.toContain('palette 1.1');
      const headings = locale === 'zh' ? ['【制作设置】', '【执行流程】', '【交付与复核】'] : ['[Production settings]', '[Workflow]', '[Delivery and review]'];
      const sections = prompt.split('\n\n');
      expect(sections).toHaveLength(4);
      headings.forEach((heading, index) => expect(sections[index + 1].startsWith(heading)).toBe(true));
      expect(sections[3].split('\n')).toEqual([
        headings[2],
        locale === 'zh' ? '缺少文档或必需素材时先请我提供，不生成占位内容、不补造事实，不退回静音结果。' : 'Ask for missing documents or required assets; do not create placeholders or invent facts, or fall back to silence.',
        locale === 'zh' ? '交付先给文件链接。审阅时给入口和下一步。' : 'Give me delivery file links first. For review, give me the review link and one next action.',
        locale === 'zh' ? '修改时先给镜头预览，等我确认后再生成整片。' : 'For revisions, show the shot preview and wait for my confirmation before producing the full video.'
      ]);
    }
    const workflow = fs.readFileSync(path.join(projectRoot, 'SKILL.md'), 'utf8');
    for (const guide of ['primary-style-production', 'shot-planning', 'project-palette', 'illustrated-production', 'image-led-directions', 'text-led-production', 'branding', 'tts-setup', 'audio-integration']) {
      expect(workflow).toContain(`references/${guide}.md`);
      expect(fs.existsSync(path.join(projectRoot, 'references', `${guide}.md`))).toBe(true);
    }
    for (const contract of ['shot-map.md', 'palette 1.1', 'actual generation, inspection and registration', 'never silently substitute', 'measured speech', 'full playback review', 'Do not expand fixed or manual pools', 'downstream timecode and subtitle changes', 'duration and QA results', 'Automated QA does not replace complete human playback review']) expect(workflow).toContain(contract);
  });
  it('does not turn inactive TTS presets into a voice request for external narration or a clean master', () => {
    for (const locale of ['zh', 'en']) for (const preset of catalog.ttsPresets) for (const [goal, audio] of [['master', 'tts'], ['master', 'external'], ['narrated', 'external']]) {
      const result = createExports(catalog, {style: 'whiteboard', production: {...defaultProduction, goal, audio, ttsPreset: preset.id}}, locale);
      expect(result.prompt).not.toContain('provider=');
      expect(result.prompt).not.toContain('--tts-config');
      expect(result.prompt).not.toContain('list:tts-profiles');
      if (goal === 'master') {
        expect(result.audioMode).toBe('silent');
        expect(result.prompt).toContain(locale === 'zh' ? '底片无音轨、无旁白字幕和审片标记' : 'The master has no audio track, narration captions or review markers');
      } else {
        expect(result.audioMode).toBe('external');
        expect(result.prompt).toContain(locale === 'zh' ? '使用外部旁白，不调用 TTS' : 'use external narration, not TTS');
      }
    }
  });
  it('hides fixed-style-only recipes without removing shared selectable or production capabilities', () => {
    const visible = recipeLibraryItems(catalog);
    const hiddenIds = ['annotated-image', 'scene-narrative', 'annotated-manuscript', 'editorial-flow', 'whiteboard-board', 'illustrated-hero', 'illustrated-explain', 'illustrated-compare', 'illustrated-process', 'illustrated-breakdown', 'illustrated-metric'];
    expect(visible.filter(recipe => recipe.kind === 'scene')).toHaveLength(46);
    for (const id of hiddenIds) {
      expect(catalog.recipes.some(recipe => recipe.id === id)).toBe(true);
      expect(visible.some(recipe => recipe.id === id)).toBe(false);
    }
    for (const id of ['semantic-default', 'whiteboard-process', 'whiteboard-compare', 'whiteboard-explain']) expect(visible.some(recipe => recipe.id === id)).toBe(true);
    expect(visible.filter(recipe => recipe.kind !== 'scene')).toEqual(catalog.recipes.filter(recipe => recipe.kind !== 'scene'));
    for (const style of ['retro-zine', 'signal', 'scatterbrain', 'archive-grid', 'signal-noir', 'studio-frame']) {
      for (const canvas of ['landscape', 'portrait']) expect(visible.filter(recipe => compatible(recipe, style, canvas)))
        .toEqual(catalog.recipes.filter(recipe => compatible(recipe, style, canvas)));
    }
  });
  it.each(['annotated-reasoning', 'editorial-typography'])('retains %s historical text sample aligned with the original whiteboard', style => {
    const load = file => JSON.parse(fs.readFileSync(path.join(projectRoot, file)));
    const original = load('examples/whiteboard-original/storyboard.json');
    const sample = load(`examples/text-led-video/${style}/storyboard.json`);
    const visibleCopy = board => [...new Set(board.scenes.flatMap(scene => [scene.title, ...scene.layers.flatMap(layer => [layer.label, layer.text])]).filter(Boolean))].sort();
    expect(sample.project.title).toBe(original.project.title);
    expect(sample.project.durationFrames).toBe(original.project.durationFrames);
    expect(sample.scenes.map(scene => scene.narration).join('')).toBe(original.scenes.map(scene => scene.narration).join(''));
    expect(visibleCopy(sample)).toEqual(visibleCopy(original));
    expect(sample.scenes.filter(scene => scene.layers.some(layer => layer.asset)).every(scene => scene.layers.some(layer => layer.asset === 'assets/family.png'))).toBe(true);
  });
  it('showcases original whiteboard content without bundling upstream reader or private project assets', () => {
    const fixture = libraryFixtures().find(item => item.id === 'whiteboard-board');
    expect(fixture.source).toBe('examples/whiteboard-original/storyboard.json');
    const board = JSON.parse(fs.readFileSync(path.join(projectRoot, fixture.source)));
    expect(board.scenes[0].title).not.toBe('道理都懂，日子没变');
    const subjects = board.scenes.flatMap(scene => scene.layers.filter(layer => layer.asset));
    expect(subjects.length).toBeGreaterThan(0);
    for (const subject of subjects) {
      expect(subject.asset).not.toContain('reader.png'); expect(subject.asset).not.toContain('projects/');
    }
    expect(catalog.styles.find(style => style.id === 'whiteboard').videoSource).toContain('whiteboard-original.mp4');
  });
  it.each(['whiteboard', 'annotated-reasoning', 'editorial-typography'])('fixes primary style %s despite stored or linked manual selections', style => {
    const stale = {style, canvas: 'landscape', shotSelection: 'manual', selected: ['semantic-default', 'paper-title']};
    const state = normalizeSelection(catalog, stale);
    expect(state.shotSelection).toBe('fixed'); expect(state.selected).toEqual([]);
    const prompt = createExports(catalog, stale).prompt;
    expect(prompt).toContain('固定内置流程'); expect(prompt).not.toContain('可用镜头配方：'); expect(prompt).not.toContain('list:shots');
    expect(prompt).toContain('不要求用户选择 --shots');
    expect(normalizeSelection(catalog, JSON.parse(JSON.stringify(state)))).toEqual(state);
    const target = initProject(['--slug', `fixed-${style}`, '--style', style, '--projects-dir', path.join(directory, 'projects')]);
    const draft = JSON.parse(fs.readFileSync(path.join(target, 'storyboard.draft.json')));
    expect(draft.schemaVersion).toBe('2.4'); expect(draft.scenes).toEqual([]);
    expect(draft.shotRecipes.map(recipe => recipe.id)).toEqual(fixedStyleRecipeIds(style));
    expect(() => initProject(['--slug', 'reject-manual', '--style', style, '--shots', 'semantic-default', '--projects-dir', path.join(directory, 'projects')])).toThrow(/固定内置镜头/);
    expect(normalizeSelection(catalog, {...state, style: 'retro-zine'}).shotSelection).toBe('auto');
  });
  it('joins actual catalog entries and public fixtures without counting hosted actions as scenes', () => {
    expect(catalog.styles).toHaveLength(9);
    expect(catalog.recipes.filter(item => item.kind === 'scene')).toHaveLength(57);
    expect(catalog.recipes.filter(item => item.kind === 'hosted-action')).toHaveLength(9);
    expect(catalog.recipes.filter(item => item.kind === 'cross-scene-transition')).toHaveLength(5);
    for (const fixture of libraryFixtures()) expect(fs.existsSync(path.join(projectRoot, fixture.source))).toBe(true);
    for (const recipe of catalog.recipes) {
      expect(recipe.name).toBeTruthy(); expect(recipe.recipe).toBeTruthy();
      if (recipe.posterSource) expect(recipe.posterSource).toBe(`library/previews/${recipe.styles.includes('retro-zine') ? recipe.id : `${recipe.id}--${recipe.styles[0]}`}.png`);
      else expect(['stale', 'missing']).toContain(recipe.previewStatus);
    }
  });
  it('filters all style and orientation combinations using manifest compatibility', () => {
    for (const style of catalog.styles) for (const canvas of ['landscape', 'portrait']) {
      const recipes = catalog.recipes.filter(item => compatible(item, style.id, canvas));
      const directionCount = ['retro-zine', 'signal-noir', 'studio-frame'].includes(style.id) ? 1 : 0;
      expect(recipes).toHaveLength(style.role === 'primary' ? canvas === 'landscape' ? style.id === 'whiteboard' ? 11 : 3 : 0 : canvas === 'landscape' ? 43 + directionCount : 4);
      expect(recipes.some(item => item.id === 'semantic-default')).toBe(canvas === 'landscape' || style.role !== 'primary');
    }
  });
  it('restores only unique, current and compatible selected scene recipes', () => {
    expect(normalizeSelection(catalog, {style: 'signal', canvas: 'portrait', selected: ['semantic-default', 'paper-title', 'missing', 'marker-underline', 'semantic-default']}))
      .toEqual({style: 'signal', font: 'source-han-sans-sc', fontMode: 'recommended', canvas: 'portrait', selected: ['semantic-default'], shotSelection: 'manual', production: defaultProduction});
  });
  it('defaults a new visit to document-driven selection and preserves legacy manual intent', () => {
    expect(normalizeSelection(catalog).shotSelection).toBe('fixed');
    expect(normalizeSelection(catalog, {style: 'retro-zine'}).shotSelection).toBe('auto');
    expect(normalizeSelection(catalog, {style: 'retro-zine', selected: ['paper-title']}).shotSelection).toBe('manual');
    expect(normalizeSelection(catalog, {style: 'retro-zine', selected: ['missing']}).shotSelection).toBe('manual');
    const automatic = normalizeSelection(catalog, {style: 'retro-zine', shotSelection: 'auto', selected: ['paper-title']});
    expect(normalizeSelection(catalog, JSON.parse(JSON.stringify(automatic)))).toEqual(automatic);
    expect(createExports(catalog, automatic).prompt).not.toContain('可用镜头配方：paper-title');
  });
  it.each(['landscape', 'portrait'])('exports automatic planning without a preselected pool for %s', canvas => {
    const value = createExports(catalog, {style: 'retro-zine', canvas, selected: []});
    expect(value.prompt).toContain('镜头选择方式：根据文档自动推荐。');
    expect(value.prompt).not.toContain('镜头选择方式：使用用户指定集合');
    expect(value.prompt).toContain(`list:shots -- --style retro-zine --canvas ${canvas}`);
    expect(value.prompt).toContain('选定后初始化时显式传入 --shots');
    expect(value.prompt).toContain('SKILL.md 及相关指南');
    expect(value.prompt).toContain('不新增组合确认步骤');
    expect(value.prompt).not.toContain('可用镜头配方：');
    expect(value).toMatchObject({mode: 'fast', audioMode: 'tts'});
  });
  it('warns for manual title-only pools without blocking or expanding them', () => {
    const selection = {style: 'retro-zine', canvas: 'landscape', selected: ['paper-title', 'blur-slide']};
    expect(shotSelectionWarning(catalog, selection)).toContain('只有标题镜头');
    expect(createExports(catalog, selection).prompt).toContain('只有标题镜头');
    expect(shotSelectionWarning(catalog, {...selection, selected: ['paper-title', 'semantic-default']})).toBe('');
    expect(shotSelectionWarning(catalog, {...selection, shotSelection: 'auto'})).toBe('');
  });
  it('requires review only when requested and rejects stale selection modes', () => {
    const value = createExports(catalog, {style: 'retro-zine', selected: [], production: {...defaultProduction, review: true}});
    expect(value.prompt).toContain('先展示推荐组合、讲稿、分镜和时间安排，等我审核后再渲染');
    expect(value.prompt).not.toContain('不新增组合确认步骤');
    expect(() => createExports(catalog, {shotSelection: 'invalid', selected: []})).toThrow('镜头选择方式');
  });
  it('exports a chosen pool without adding a fallback or forcing every recipe into the video', () => {
    const value = createExports(catalog, {style: 'retro-zine', canvas: 'landscape', selected: ['paper-title', 'concept-matrix']});
    expect(value.prompt).toContain('在对话中提供的文档'); expect(value.prompt).toContain('可重复、调整顺序或只用其中一部分');
    expect(value.prompt).toContain('视频风格：retro-zine\n');
    expect(value.prompt).toContain('可用镜头配方：paper-title、concept-matrix\n');
    expect(value.prompt).toContain('镜头选择方式：使用用户指定集合，严格限定。');
    expect(value.prompt).toContain('不足时说明具体缺口，不擅自添加配方');
    expect(value.prompt).not.toContain('镜头选择方式：根据文档自动推荐');
    expect(value.prompt).not.toMatch(/@\d+\.\d+\.\d+|Storyboard \d+\.\d+/u); expect(value.prompt).not.toContain('semantic-default');
    expect(value).not.toHaveProperty('command');
  });
  it('presents all recipe docs without release numbers and retains technical limits', () => {
    for (const recipe of catalog.recipes) {
      const text = recipeDisplayText(recipe.recipe);
      expect(text).not.toMatch(/\d+\.\d+\.\d+/u);
      expect(text).not.toContain('版本与验证边界');
      expect(recipeDisplayText(JSON.stringify(recipe.provenance))).not.toMatch(/\d+\.\d+\.\d+/u);
      if (recipe.recipe.includes('真实TTS与竖屏须另行验收')) expect(text).toContain('真实TTS与竖屏须另行验收');
    }
    expect(recipeDisplayText('版本 1.2.0，仅 retro-zine@1.0.0；scale=1.28→1；0.2–0.8 秒')).toBe('仅 retro-zine；scale=1.28→1；0.2–0.8 秒');
  });
  it('uses the CLI contract to create the exact selected 2.4 pool', () => {
    const chosen = ['paper-title', 'concept-matrix'];
    const target = initProject(['--slug', 'library-proof', '--style', 'retro-zine', '--shots', chosen.join(','), '--canvas', 'landscape', '--input-mode', 'document', '--projects-dir', path.join(directory, 'projects')]);
    const draft = JSON.parse(fs.readFileSync(path.join(target, 'storyboard.draft.json'), 'utf8'));
    expect(draft.schemaVersion).toBe('2.4'); expect(draft.shotRecipes.map(item => item.id)).toEqual(chosen); expect(draft.scenes).toEqual([]);
  });
  it('produces review and real-TTS instructions without claiming approval or configured credentials', () => {
    const value = createExports(catalog, {style: 'retro-zine', canvas: 'landscape', selected: ['paper-title'], production: {...defaultProduction, review: true}});
    expect(value.prompt).toContain('等我审核后再渲染'); expect(value.prompt).toContain('无可用配置时说明缺口'); expect(value.prompt).not.toContain('approve:delivery');
    expect(value.prompt).toContain('先展示指定集合内的镜头安排');
    expect(value.prompt).not.toContain('先展示推荐组合');
    expect(value).toMatchObject({purpose: 'in-project-video', audioMode: 'tts', mode: 'review'});
  });
  it.each([[], ['missing'], ['marker-underline'], ['blinds-wipe'], ['paper-title', 'paper-title']])('refuses empty, unregistered, hosted or duplicate pools: %j', selected => {
    expect(() => createExports(catalog, {style: 'retro-zine', canvas: 'landscape', shotSelection: 'manual', selected})).toThrow();
  });
  it.each([{goal:'unknown'}, {audio:'auto'}, {ttsPreset:'missing'}, {review:'true'}, {ttsPreset:'$(touch foo)'}])('rejects invalid production choices: %j', production => {
    expect(() => createExports(catalog, {style: 'retro-zine', canvas: 'landscape', selected: ['paper-title'], production})).toThrow();
  });
  it.each(['doubao', 'openai', 'elevenlabs', 'aliyun', 'minimax'])('exports the selected public TTS preset %s precisely without claiming it is enabled', id => {
    const preset = catalog.ttsPresets.find(item=>item.id === id);
    const value = createExports(catalog, {style:'retro-zine', canvas:'landscape', selected:['paper-title'], production:{...defaultProduction,ttsPreset:id}});
    expect(value.prompt).toContain(`provider=${preset.provider}`);
    if(preset.model)expect(value.prompt).toContain(`model=${preset.model}`);
    if(preset.voice)expect(value.prompt).toContain(`voiceType=${preset.voice}`);
    else expect(value.prompt).toContain('音色使用本地配置解析的音色');
    expect(value.prompt).toContain('若未启用或参数不匹配');expect(value.prompt).toContain('--tts-config');
    expect(value.prompt).toContain('不自动换服务、模型或音色');
  });
  it('uses an external narration route without retaining an inactive TTS preset in the instructions', () => {
    const value = createExports(catalog, {style:'retro-zine',canvas:'landscape',selected:['paper-title'],production:{...defaultProduction,audio:'external',ttsPreset:'openai'}});
    expect(value).toMatchObject({purpose:'in-project-video',audioMode:'external'});
    expect(value.prompt).toContain('尚未提供时请我提供音频');expect(value.prompt).not.toContain('provider=openai');
  });
  it('exports a clean silent master and handoff script even when a voice option was previously chosen', () => {
    const value = createExports(catalog, {style:'retro-zine',canvas:'landscape',selected:['paper-title'],production:{...defaultProduction,goal:'master',ttsPreset:'aliyun'}});
    expect(value).toMatchObject({purpose:'visual-master',audioMode:'silent'});
    expect(value.prompt).toContain('无旁白字幕和审片标记');expect(value.prompt).toContain('逐镜时间表');expect(value.prompt).not.toContain('provider=aliyun');
  });
  it('restores public workflow preferences and safely resets stale options from local storage', () => {
    const selection={style:'retro-zine',canvas:'landscape',selected:['paper-title'],production:{goal:'master',audio:'external',ttsPreset:'elevenlabs',review:true,colorMode:'source'}};
    expect(normalizeSelection(catalog,selection).production).toEqual({...selection.production, brandName: ''});
    expect(normalizeSelection(catalog,{...selection,production:{goal:'unknown',audio:'invalid',ttsPreset:'stale',review:'true'}}).production).toEqual(defaultProduction);
  });
  it('publishes only allowlisted TTS example metadata, never credentials, local profiles or availability', async () => {
    const data=await (await fetch(`${base}/catalog.json`)).json();
    expect(data.ttsPresets).toEqual(catalog.ttsPresets);expect(data.ttsPresets).toHaveLength(5);
    for(const preset of data.ttsPresets)expect(Object.keys(preset).sort()).toEqual(['id','model','name','provider','voice','voiceFromLocalConfig'].sort());
  });
});
describe('read-only library serving', () => {
  it('rejects foreign Host headers while permitting local hostnames', async () => {
    const requestStatus = host => new Promise((resolve, reject) => {
      http.get(`${base}/index.html`, {headers: {Host: host}}, response => {
        response.resume(); response.on('end', () => resolve(response.statusCode));
      }).on('error', reject);
    });
    for (const host of ['untrusted.example', 'localhost.untrusted.example', '127.0.0.1.untrusted.example', 'untrusted.example:4318']) {
      expect(await requestStatus(host), host).toBe(403);
    }
    for (const host of ['localhost', `localhost:${server.address().port}`, '127.0.0.1', '[::1]']) {
      expect(await requestStatus(host), host).toBe(200);
    }
  });
  it('blocks symlink escapes and hidden targets, and handles broken links without stopping the server', async () => {
    const outside = path.join(directory, 'outside'); fs.mkdirSync(outside);
    fs.writeFileSync(path.join(outside, 'canary.txt'), 'private test canary');
    fs.mkdirSync(path.join(output, '.private'));
    fs.writeFileSync(path.join(output, '.private/secret.txt'), 'hidden test canary');
    fs.symlinkSync(path.join(outside, 'canary.txt'), path.join(output, 'external.txt'));
    fs.symlinkSync(outside, path.join(output, 'external-dir'), 'junction');
    fs.symlinkSync(path.join(output, '.private'), path.join(output, 'hidden-alias'), 'junction');
    fs.symlinkSync(path.join(directory, 'missing.txt'), path.join(output, 'broken.txt'));
    for (const name of ['external.txt', 'external-dir/canary.txt', 'hidden-alias/secret.txt']) {
      const response = await fetch(`${base}/${name}`);
      expect(response.status, name).toBe(403);
      expect(await response.text()).not.toContain('canary');
    }
    expect((await fetch(`${base}/broken.txt`)).status).toBe(404);
    expect((await fetch(`${base}/%00.txt`)).status).toBe(400);
    expect((await fetch(`${base}/index.html`)).status).toBe(200);
  });
  it('serves separate style, shot and export pages with relative navigation', async () => {
    const pages = [
      ['index.html', 'styles', 'id="styles"', ['id="cards"', 'id="prompt"']],
      ['shots.html', 'shots', 'id="cards"', ['id="styles"', 'id="prompt"']],
      ['selection.html', 'selection', 'id="prompt"', ['id="cards"', 'id="styles"']]
    ];
    for (const [file, page, required, absent] of pages) {
      const response = await fetch(`${base}/${file}`);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain(`data-page="${page}"`); expect(html).toContain(required);
      for (const id of absent) expect(html).not.toContain(id);
      for (const link of ['index.html', 'shots.html', 'selection.html']) expect(html).toContain(`href="${link}"`);
    }
  });
  it('loads the page, modules, catalog and media under a GitHub Pages project subpath', async () => {
    await buildLibrary(path.join(output, 'frame-loom'));
    const pageUrl = `${base}/frame-loom/`;
    const html = await (await fetch(pageUrl)).text();
    expect(html).toContain('src="app.mjs"'); expect(html).toContain('href="library.css"');
    for (const name of ['index.html', 'shots.html', 'selection.html']) {
      const page = await (await fetch(new URL(name, pageUrl))).text();
      expect(page).toContain('<small>本地视频工作流</small>');
      expect(page).toContain('src="brand/logo.svg"');
      for (const [asset, type] of [['favicon.svg', 'image/svg+xml'], ['favicon.ico', 'image/vnd.microsoft.icon'], ['apple-touch-icon.png', 'image/png']]) {
        expect(page).toContain(`href="brand/${asset}"`);
        const icon = await fetch(new URL(`brand/${asset}`, pageUrl));
        expect(icon.status).toBe(200);
        expect(icon.headers.get('Content-Type')).toBe(type);
        expect((await icon.arrayBuffer()).byteLength).toBeGreaterThan(0);
      }
    }
    const logo = await fetch(new URL('brand/logo.svg', pageUrl));
    expect(logo.status).toBe(200);
    expect(logo.headers.get('Content-Type')).toBe('image/svg+xml');
    expect(await logo.text()).toContain('viewBox="0 0 64 64"');
    for (const file of ['shots.html', 'selection.html', 'app.mjs', 'selection.mjs', 'dropdown.mjs', 'presentation.mjs', 'detail.mjs', 'recipe-copy.mjs', 'style-cards.mjs', 'playback.mjs', 'library.css']) expect((await fetch(new URL(file, pageUrl))).status).toBe(200);
    const data = await (await fetch(new URL('catalog.json', pageUrl))).json();
    expect(data.fonts).toHaveLength(5);
    expect(data.fontSampleText).toBe('把材料变成可检查的画面');
    for (const font of data.fonts) {
      const sample = await fetch(new URL(font.sampleFace.file, pageUrl), {method: 'HEAD'});
      expect(sample.status).toBe(200);
      expect(sample.headers.get('Content-Type')).toBe('font/woff2');
      expect(Number(sample.headers.get('Content-Length'))).toBeGreaterThan(0);
      expect(Number(sample.headers.get('Content-Length'))).toBeLessThan(100_000);
      for (const face of font.faces) {
        const response = await fetch(new URL(face.file, pageUrl), {method: 'HEAD'});
        expect(response.status).toBe(200);
        expect(response.headers.get('Content-Type')).toBe(face.format === 'woff2' ? 'font/woff2' : 'font/ttf');
        expect(Number(response.headers.get('Content-Length'))).toBe(face.bytes);
      }
      const license = await fetch(new URL(font.licenseFile, pageUrl));
      expect(license.status).toBe(200);
      expect(await license.text()).toContain('SIL OPEN FONT LICENSE');
    }
    expect(data.demo.video).toBe('media/demo-recording.mp4');
    expect(data.demo.poster).toBeTruthy();
    for (const item of [data.demo, ...data.styles, ...data.recipes, ...data.recipes.flatMap(recipe => [...(recipe.stylePreviews ?? []), ...(recipe.previewVariants ?? []).flatMap(variant => [variant, ...(variant.stylePreviews ?? [])])])]) {
      if (item.poster) {
        expect(item.poster).toMatch(/^media\//u);
        expect((await fetch(new URL(item.poster, pageUrl), {method: 'HEAD'})).status).toBe(200);
      } else expect(['stale', 'missing']).toContain(item.previewStatus);
      if (item.video) expect((await fetch(new URL(item.video, pageUrl), {headers: {Range: 'bytes=0-31'}})).status).toBe(206);
    }
    expect(fs.existsSync(path.join(output, 'frame-loom/.nojekyll'))).toBe(true);
  });
  it('serves a complete generated page with valid local media and no private project files', async () => {
    expect((await fetch(base)).status).toBe(200);
    const data = await (await fetch(`${base}/catalog.json`)).json();
    for (const item of [...data.styles, ...data.recipes, ...data.recipes.flatMap(recipe => [...(recipe.stylePreviews ?? []), ...(recipe.previewVariants ?? []).flatMap(variant => [variant, ...(variant.stylePreviews ?? [])])])]) {
      if (item.poster) expect(fs.existsSync(path.join(output, item.poster))).toBe(true);
      else expect(['stale', 'missing']).toContain(item.previewStatus);
      if (item.video) expect(fs.existsSync(path.join(output, item.video))).toBe(true);
    }
    expect((await fetch(`${base}/projects/private/source.md`)).status).toBe(404);
    expect((await fetch(`${base}/.env`)).status).toBe(403);
    expect((await fetch(`${base}/index.html`, {method: 'POST'})).status).toBe(405);
    expect((await fetch(`${base}/%2e%2e%2fpackage.json`)).status).toBe(403);
  });
  it('supports video seeking, suffix ranges and HEAD; rejects invalid ranges', async () => {
    const data = JSON.parse(fs.readFileSync(path.join(output, 'catalog.json'), 'utf8'));
    const video = data.styles[0].video;
    const response = await fetch(`${base}/${video}`, {headers: {Range: 'bytes=0-99'}});
    expect(response.status).toBe(206); expect((await response.arrayBuffer()).byteLength).toBe(100);
    expect((await fetch(`${base}/${video}`, {headers: {Range: 'bytes=-10'}})).status).toBe(206);
    expect((await fetch(`${base}/${video}`, {headers: {Range: 'bytes=100-0'}})).status).toBe(416);
    const head = await fetch(`${base}/${video}`, {method: 'HEAD'});
    expect(head.status).toBe(200); expect((await head.arrayBuffer()).byteLength).toBe(0);
  });
});

describe('detail guide presentation', () => {
  it('routes fixed styles directly to production and editable styles to automatic or manual planning in both languages', () => {
    for (const style of catalog.styles) {
      const lines = styleUsageInstructions(style);
      const text = lines.join(' ');
      if (fixedStyleRecipeIds(style.id)) {
        expect(text).toContain('固定内置流程');
        expect(text).toContain('直接前往制作组合');
        expect(text).not.toContain('手动');
      } else {
        expect(text).toContain('自动选镜头');
        expect(text).toContain('手动限定');
      }
      for (const line of lines) expect(translateUI(line, 'en')).not.toMatch(/[\u4e00-\u9fff]/u);
    }
    for (const label of ['适合的内容', '画面气质', '使用方式']) expect(translateUI(label, 'en')).not.toMatch(/[\u4e00-\u9fff]/u);
  });
  it('extracts P2 motion without moving input constraints into the animation description', () => {
    const recipe = catalog.recipes.find(item => item.id === 'scroll-brake').recipe;
    const overview = recipeOverview(recipe);
    expect(overview.motion.join(' ')).toContain('刹停时清零');
    expect(overview.motion.join(' ')).not.toContain('不把假条目');
    expect(overview.input.join(' ')).toContain('不把假条目');
    const guide = recipeSections(recipe).flatMap(section => section.lines).join(' ');
    expect(guide).toContain('focusId 必须属于集合');
    expect(guide).toContain('完成态至少 1.2 秒');
  });
  it('surfaces the dedicated motion plan for older recipes and preserves input lists and sound guidance', () => {
    const recipe = catalog.recipes.find(item => item.id === 'card-stack').recipe;
    expect(recipeOverview(recipe).motion.join(' ')).toContain('共享一次 focus');
    expect(recipeOverview(recipe).input.join(' ')).toContain('2–4');
    expect(recipeSections(recipe).find(section => section.title === '声音建议').lines.join(' ')).toContain('运行时默认静音');
    expect(JSON.stringify(recipeSections(recipe))).not.toMatch(/\b\d+\.\d+\.\d+\b/u);
  });
});

describe('Pages publication gate', () => {
  it('refuses missing font combinations instead of publishing an empty preview panel', () => {
    const incomplete = {styles: [], recipes: [], fontPreviews: [{id: 'scatterbrain--lxgw-wenkai', kind: 'font-combination', posterSource: null, videoSource: null}]};
    expect(() => assertLibraryPreviews(incomplete)).toThrow(/scatterbrain--lxgw-wenkai\/poster/u);
  });
  it('rejects missing media for a selected style even when the default sample exists', () => {
    const source = {posterSource: 'library/previews/research-stack.png', videoSource: 'library/previews/research-stack.mp4'};
    const incomplete = {styles: [], recipes: [{id: 'research-stack', ...source, stylePreviews: [{id: 'research-stack--signal', ...source, videoSource: null}]}]};
    expect(() => assertLibraryPreviews(incomplete)).toThrow(/research-stack--signal\/video/u);
  });
  it('refuses missing or stale recipe animations instead of publishing static fallbacks', () => {
    const incomplete = structuredClone(catalog);
    incomplete.recipes.find(item => item.id === 'paper-title').videoSource = null;
    expect(() => assertLibraryPreviews(incomplete)).toThrow(/paper-title\/video/u);
  });
  it('requires public style videos as well as recipe previews', () => {
    const incomplete = structuredClone(catalog);
    incomplete.styles.find(style => style.id === 'retro-zine').videoSource = null;
    expect(() => assertLibraryPreviews(incomplete)).toThrow(/retro-zine\/video/u);
  });
  it('checks that referenced posters exist and are not just catalog entries', () => {
    const incomplete = structuredClone(catalog);
    incomplete.styles.find(style => style.id === 'retro-zine').posterSource = 'library/previews/nonexistent.png';
    expect(() => assertLibraryPreviews(incomplete)).toThrow(/retro-zine\/poster/u);
  });
});


describe('portable recipe copying', () => {
  it('exports every registered entry with useful sections and without production schema or versions', () => {
    for (const item of catalog.recipes) {
      const text = portableRecipe(item);
      for (const heading of ['适用内容', '所需输入', '运动顺序', '时长与节拍', '关键参数', '声音建议', '容易做错的地方', '来源与使用边界']) expect(text).toContain(`## ${heading}`);
      expect(text).toContain(`镜头 ID：${item.id}`);
      expect(text).not.toMatch(/slots|visual\.|\b(?:schema|manifest|beats?|focusId|flagged|shotRecipes|renderer|QA|layers)\b|\d+\.\d+\.\d+|\/Users\/|\.\.\//u);
      const source = item.provenance;
      if (source?.repository?.startsWith('https://') && source.recipe) expect(text).toContain(`${source.repository}/blob/${source.commit ?? 'HEAD'}/${source.recipe}`);
      if (source?.repository?.startsWith('https://') && source.implementation) expect(text).toContain(`${source.repository}/blob/${source.commit ?? 'HEAD'}/${source.implementation}`);
    }
  });
  it('preserves real member identities, motion order and timing without a random percentage', () => {
    const text = portableRecipe(catalog.recipes.find(item => item.id === 'member-grid'));
    for (const requirement of ['4–12', '按中心距离分环显影与缩放', '集合完全建立后', '分母只计算实际可见成员', '绝不随机按百分比染色', '至少1.2秒', 'Apache-2.0']) expect(text).toContain(requirement);
  });
  it('keeps chapter and auxiliary methods distinct instead of copying their shared guide boilerplate', () => {
    const get = id => portableRecipe(catalog.recipes.find(item => item.id === id));
    expect(get('page-turn-transitions')).toContain('向两侧打开');
    expect(get('page-turn-transitions')).not.toContain('线条必须');
    expect(get('line-carry-transition')).toContain('已有同名、同语义的标题线');
    expect(get('scan-bracket-sweep')).toContain('扫描线与括角');
    expect(get('scan-bracket-sweep')).not.toContain('冻结窗');
    expect(get('speed-ramp-freeze')).toContain('冻结结束后继续同一条运动轨迹');
    expect(get('mosaic-reframe')).toContain('4–7');
  });
  it('preserves numeric motion parameters, optional sounds and the default scope of a preview variant', () => {
    const item = catalog.recipes.find(item => item.id === 'blur-slide');
    expect(portableRecipe(item)).toContain('y=40→0');
    expect(portableRecipe(item)).toContain('blur=10→0');
    expect(portableRecipe(item)).toContain('低音量软 whoosh');
    expect(portableRecipe({...item, variantId: 'test'})).toContain('配方范围：默认效果');
  });
});


describe('style card capability and preview evidence', () => {
  it('marks unsupported canvases unavailable instead of advertising a fixed workflow', () => {
    for (const style of catalog.styles) for (const canvas of ['landscape', 'portrait']) {
      const info = styleCardInfo(style, catalog.recipes, canvas);
      expect(info.available).toBe(catalog.recipes.some(recipe => compatible(recipe, style.id, canvas)));
      if (style.role === 'primary' && canvas === 'portrait') {
        expect(info.available).toBe(false);
        expect(info.capability).toBe('仅支持横屏');
        expect(translateUI(info.capability, 'en')).toBe('Landscape only');
      } else expect(info.available).toBe(true);
    }
    const style = catalog.styles.find(style => style.id === 'retro-zine');
    expect(styleCardInfo(style, [], 'landscape')).toMatchObject({available: false, capability: '当前画幅不支持'});
  });
  it('counts compatible scenes for the current canvas, excluding auxiliary actions and chapter transitions', () => {
    const retro = catalog.styles.find(style => style.id === 'retro-zine');
    expect(styleCardInfo(retro, catalog.recipes, 'landscape').count).toBe(44);
    expect(styleCardInfo(retro, catalog.recipes, 'portrait').count).toBe(4);
    expect(styleCardInfo(retro, catalog.recipes, 'portrait').basicOnly).toBe(false);
    for (const style of catalog.styles.filter(style => style.id !== 'retro-zine')) expect(styleCardInfo(style, catalog.recipes, 'landscape').capability).toBe(style.role === 'primary' ? '镜头自动编排' : `${['retro-zine', 'signal-noir', 'studio-frame'].includes(style.id) ? 44 : 43} 个可用镜头`);
  });
  it('publishes same-video covers and colors from the actual sample palette or original style tokens', async () => {
    const published = await (await fetch(`${base}/catalog.json`)).json();
    for (const style of published.styles) {
      const tokens = JSON.parse(fs.readFileSync(path.join(projectRoot, 'styles', style.id, 'style.json'), 'utf8')).tokens;
      const colors = JSON.parse(fs.readFileSync(path.join(projectRoot, 'examples', samples[style.id], 'storyboard.json'))).palette?.colors;
      const background = style.id === 'signal-noir' ? colors?.darkBackground : colors?.lightBackground;
      expect(style.displayColors.map(color => color.color)).toEqual(colors ? [background, colors.ink, colors.accent] : [tokens.background, tokens.ink, tokens.accent]);
      expect(style.displayColors.map(color => color.role)).toEqual(['背景','文字','强调']);
      const cover = await fetch(`${base}/${style.poster}`);
      expect(style.poster).toMatch(/\.webp$/u);
      expect(cover.headers.get('Content-Type')).toContain('image/webp');
      expect(cover.status).toBe(200);
      expect(style.video).toBe(`media/style-${style.id}.mp4`);
    }
  });
});


describe('recipe preview invalidation', () => {
  it('does not replace stale samples with historical beige fixture images', () => {
    const stale = buildLibraryCatalog({previewManifest: {fingerprint: 'outdated', samples: [{id: 'blur-slide'}]}});
    for (const recipe of stale.recipes) {
      expect(recipe.posterSource).toBeNull(); expect(recipe.videoSource).toBeNull();
      expect(recipe.previewStatus).toBe('stale');
      for (const variant of recipe.previewVariants) {expect(variant.posterSource).toBeNull(); expect(variant.videoSource).toBeNull();}
    }
    expect(() => assertLibraryPreviews(stale)).toThrow(/blur-slide\/poster/u);
  });
  it('does not borrow another recipe image when the manifest is absent', () => {
    const missing = buildLibraryCatalog({previewManifest: null});
    for (const recipe of missing.recipes) {
      expect(recipe.posterSource).toBeNull(); expect(recipe.videoSource).toBeNull(); expect(recipe.previewStatus).toBe('missing');
    }
  });
  it('publishes only completed pairs while an updated render is still in progress', () => {
    const previewFilesRoot = fs.mkdtempSync(path.join(directory, 'partial-previews-'));
    const files = ['blur-slide.png', 'blur-slide.mp4', 'paper-title.png'];
    try {
      for (const file of files) fs.writeFileSync(path.join(previewFilesRoot, file), 'fixture');
      const partial = buildLibraryCatalog({previewManifest: {fingerprint: previewFingerprint(), samples: [{id: 'blur-slide'}, {id: 'paper-title'}]}, previewFilesRoot});
      const complete = partial.recipes.find(item => item.id === 'blur-slide');
      expect(complete).toMatchObject({posterSource: 'library/previews/blur-slide.png', videoSource: 'library/previews/blur-slide.mp4', previewStatus: 'ready'});
      expect(partial.recipes.find(item => item.id === 'paper-title')).toMatchObject({posterSource: null, videoSource: null, previewStatus: 'missing'});
      expect(() => assertLibraryPreviews(partial)).toThrow(/paper-title\/poster/u);
      expect(previewStatusText({previewStatus: 'stale'})).toBe('样片待更新');
      expect(previewStatusText({previewStatus: 'missing'})).toBe('样片待生成');
    } finally {
      for (const file of files) {
        const fixture = path.join(previewFilesRoot, file);
        if (fs.existsSync(fixture)) fs.unlinkSync(fixture);
      }
      fs.rmdirSync(previewFilesRoot);
    }
  });
});
