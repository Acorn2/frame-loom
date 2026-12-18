# 静音看画面，能看懂哪一步？

[三个完整示例](../examples/visual-stories/README.md) · [动作与衔接](motion-planning.md) · [内容编排](shot-planning.md) · [插画制作](illustrated-production.md) · [方向配方](direction-recipes.md)

先写下观众看完最需要回答的一个问题。找出作答时必须指给人看的对象、操作或数字，优先把制作时间花在这些镜头上。先检查关键帧，再把旁白加回来听一遍。

## 按材料决定画面

| 材料 | 先设计的变化 | 静音复核 |
| --- | --- | --- |
| [四张阶段插画与四组分层图集](../examples/visual-stories/butterfly/scene-review.md) | 让幼虫和成蝶同时出现，引出中间缺失的阶段。再看叶片、幼虫体节、蛹与双翼怎样运动，最后并排回看。 | 能指出哪张图是蛹吗？圈注落在要观察的部位吗？ |
| [五张界面截图](../examples/visual-stories/search/scene-review.md) | 用同一页上的“视频 0 条”和“国家 1 条”交代转折。点开国家条目，给出档案里的出处。 | 看得清该点哪里吗？能说出点开后找到了哪一期吗？ |
| [一组演示数值](../examples/visual-stories/scale/scene-review.md) | 把 90 和 100 移入算式，再把纵轴起点从 80 拉到 0。并排对照后，用点阵解释增量和基数。 | 两个数字变了吗？为什么原先看起来差了一倍？ |

**AI 插画。** 先列出每个关键阶段必须露出的对象。同一角色可以复用，若旁白讲的是它手里的工具，就把工具画清楚。讲外形可做源图圈注，讲动作前后可用两张连续情境图，讲逻辑关系可用白板连线。纯文档走已有生图流程，已有图片先核对来源、尺寸和用途。白板片长至少 30 秒、含至少 4 场开放白板且其中半数以上没有插画时，预检会提醒复看。这条提醒不阻止纯文字关系图。

**产品演示。** 用提供的真实截图，或在授权范围内打开指定网址，记录操作前、目标位置和操作后的真实状态。逐张检查来源与敏感信息，将可用的本地文件登记到 `asset-manifest.json`。缺少结果截图时，用指向画面说明当前状态，或先补素材。渲染只读本地文件。动画所示的指针不会访问网站、提交表单或触发交易。

**数据讲解。** 记录单位、口径和基数。演示数据要明确标注。重设量程使用同一张图的 `rescale`，保留原始值。若要表达的是数值随时间增长，应提供分期数据并选择能表达这种变化的镜头。

## 逐场计划怎样关联画面

新项目在 `scene-plan.json` 的 `scenes[]` 条目中，给上述关键镜头增加可选的 `evidence`。例子来自[检索分镜](../examples/visual-stories/search/storyboard.json)的 `change` 场。

```json
{
  "assets": ["assets/match.png"],
  "evidence": {
    "type": "interaction",
    "subject": "保留筛选栏，先指向国家分类，再推近国名并点击",
    "layers": ["screen"]
  }
}
```

`layers` 是该场实际展示的图层 ID，须列入 `shot.slots.items` 且不重复。涉及图片的图层还要出现在本场 `assets`。根据已选风格和镜头范围使用下列对应关系。

| 类型 | 分镜要求 |
| --- | --- |
| `illustration` | `whiteboard-board`、`annotated-image` 或 `scene-narrative` 中的 `object` 主体 |
| `screen` | `product-showcase` 中的 `screenshot`，可加 `point` 提示位置 |
| `interaction` | 同一截图绑定 `click`，下一场用 `screen` 或 `interaction` 展示操作结果 |
| `rescale` | `editorial-explainer` 中的图表 ID，`rescale.domain` 至少改变一个端点 |

未采用这些场景的计划可以省略该字段。旧计划继续可用。修改计划后重新执行 `npm run export:scene-plan -- <项目目录>`，核对 `scene-review.md` 的“静音看画面”表，讲稿仍只保留旁白。自动校验能发现缺失图层、相同截图和未变化的量程，画面含义、素材权利及讲解是否准确需要人工判断。

## 给截图添加指针

在 `product-showcase` 的 `shot.focus[]` 内使用已有的 `trigger`、`target`、`box`、`crop`，再加一个可选的 `pointer`。

```json
{
  "trigger": "look",
  "target": "screen",
  "box": {"x": 131, "y": 246, "width": 1658, "height": 600},
  "crop": {"x": 0.012, "y": 0.566, "width": 0.764, "height": 0.344},
  "pointer": {"mode": "click", "x": 0.175, "y": 0.73, "spotlight": {"x": 0.048, "y": 0.68, "width": 0.157, "height": 0.074}}
}
```

用目标像素位置分别除以原始截图宽、高得到 `x`、`y`，从左上角算起。目标必须落在最终取景框内部。指针和图片共用缩放、平移与留白计算。普通指针的 `focus` 至少持续 0.5 秒，使用 `spotlight` 时至少持续 1 秒，完成后仍需留出配方要求的阅读时间。仅指位置选 `point`。使用 `click` 时，素材预检会比较前后截图的文件内容，即使项目没有正式逐场计划也会拒绝同图改名或片尾悬空点击。

从操作开始前、指针落定时、下一状态出现后三处抽帧。若链接太小，缩小取景范围或补拍局部高清截图。若按钮位置与结果不符，先修正素材与讲稿，再调动画。
