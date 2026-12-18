// Authoring preferences only. The catalog and the creator's pool own eligibility.
// Timing is in seconds so a 24/30/60 fps project has the same cadence.
const profile = (intent, lead, support, stagger, prefer, accents) =>
  ({intent, lead, support, stagger, prefer, accents});

export const profiles = new Map([
  ['whiteboard', profile('一支笔先画主体，再沿连线写出下一步', 'wipe', 'rise', .12,
    ['whiteboard-board'], [])],
  ['annotated-reasoning', profile('先看完整对象，推近细节，落定后再圈注', 'wipe', 'rise', .14,
    ['annotated-image'], [])],
  ['editorial-typography', profile('先交代场景，沿人物视线转移焦点，再回到全景', 'rise', 'wipe', .19,
    ['scene-narrative'], [])],
  ['retro-zine', profile('先排版，再提取证据，让原值留在画面上', 'wipe', 'rise', .12,
    ['editorial-explainer', 'paper-title', 'document-write', 'document-conclusions', 'evidence-relay', 'timeline-travel', 'odometer-roll'],
    ['marker-underline', 'scan-bracket-sweep', 'outline-trace'])],
  ['signal-noir', profile('沿实际关系依次激活来源、路径和结果', 'rise', 'wipe', .085,
    ['mechanism-map', 'structure-then-text', 'diagram-cascade', 'cycle-mechanism', 'integration-hub', 'chart-live', 'letterspace-materialize'],
    ['scanline-annotate-focus', 'outline-trace', 'speed-ramp-freeze'])],
  ['studio-frame', profile('完整界面定位，跟随控件，保留操作结果', 'rise', 'settle', .11,
    ['product-showcase', 'type-and-filter', 'media-before-after', 'scroll-brake', 'member-grid', 'title-to-label', 'card-stack'],
    ['speed-ramp-freeze', 'mosaic-reframe', 'marker-underline'])],
  ['signal', profile('先显示关键数值，短暂停留后再揭示关联信息', 'settle', 'wipe', .075,
    ['odometer-roll', 'chart-live', 'scroll-brake', 'ring-annotation', 'document-write', 'word-roll', 'blur-slide'],
    ['speed-ramp-freeze', 'scanline-annotate-focus', 'line-boil'])],
  ['archive-grid', profile('按网格对齐，先给总览，再逐组定位重点', 'wipe', 'rise', .095,
    ['member-grid', 'concept-matrix', 'unit-dot-regroup', 'structure-then-text', 'source-converge', 'document-write'],
    ['mosaic-reframe', 'scan-bracket-sweep', 'outline-trace', 'card-flip'])],
  ['scatterbrain', profile('便签依次落位，标记关键词，再引出关联', 'settle', 'rise', .155,
    ['row-embed', 'card-stack', 'paper-title', 'whiteboard-process', 'whiteboard-compare', 'whiteboard-explain', 'ring-annotation'],
    ['paper-tape', 'marker-underline', 'line-boil'])]
]);

export const motionProfile = style => profiles.get(style);

export function rankRecipes(pool, profile, row, prior, preserve) {
  // Prefer an explicit subject before visual variety. Materials that need
  // source screenshots cannot be inferred from an abstract visual kind.
  const score = recipe => {
    const index = profile?.prefer.indexOf(recipe.id) ?? -1;
    let points = index < 0 ? 0 : 20 - index;
    if (recipe.id === 'semantic-default') points -= 30;
    if (prior === recipe.id && !preserve) points -= 12;
    if (['product-showcase', 'media-before-after'].includes(recipe.id) && !row.assets?.length) points -= 50;
    return points;
  };
  return [...pool].sort((a, b) => score(b) - score(a));
}
