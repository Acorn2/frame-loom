# FrameLoom 使用指南

[项目首页](../README.md) · [文档导航](README.md)

[制作路线](#选择风格镜头配方模式和交付目标) · [风格](#九套视频风格) · [字体](#全片字体选择) · [手动初始化](#风格--多镜头配方24) · [审核与导出](#进阶选择素材风格与命令行)

首次安装与排错见[安装指南](installation.md)，自带样片和文档试跑见[项目首页](../README.md#快速开始)。本文保留制作路线、手动 CLI、字体与音频配置，以及审核交付的详细步骤；所有命令从仓库根目录运行。

FrameLoom 是一个以 Codex 为主要入口、兼容 Claude Code、Kimi Code、OpenCode 等 Coding Agent 的本地视频生产工作流，通过 Skill 调用。Agent 从文档编排逐场计划、讲稿和分镜，调用工具完成校验、Remotion 渲染与 QA，并把审阅文件或本机审片入口交给创作者。

当前为 **v0.5 公开测试阶段**，支持内容审阅、跨会话续作、时码反馈、修改镜头确认和新版整片交付，也支持按系列配置制作多期。`fast` / `review` 控制分镜审核；交付用途可选审片预览、供外部剪辑的干净画面底片或项目内有声视频。音频可来自内置 TTS 或用户提供的录音。

从**已有文档**（文章、讲稿或产品说明）开始即可。首次体验默认使用纯文档、横屏和静音预览；有本地图片或指定网页截图时可选择“文档＋图片”。主张提炼、画面路线和内容缺口由 Agent 判断，仍需创作者审阅；CLI 不会自动理解一篇文章。

```text
文档与素材 → 逐场计划、讲稿与分镜 → 校验、渲染与 QA → 创作者播放审片 → 交付
审片提出修改 → 修改镜头预览 → 创作者确认 → 新版整片与 QA → 再次审片
```

**静音 MP4 有两种不同用途。**`preview-silent.mp4` 是带审片标记的画面预览；纯文档静音预览不会为了填充时间自动增加底部旁白字幕。`visual-master-vNNN.mp4` 是无音轨、无旁白字幕和审片标记的干净画面底片，可供创作者在剪辑软件里配音、叠加出镜画面和字幕。底片经完整视觉检查后可以完成 FrameLoom 的**画面交付**；外部剪辑完成的视频由外部流程验收。若要在 FrameLoom 内完成有声讲解视频，则必须接入匹配的旁白，完成音频与画面 QA，再完整播放人工复核。

当前已知限制及实测时间提案、字幕修订、镜头扩展用法见[质量生产说明](quality-production.md)。发布状态与验证缺口见[发布检查记录](release-readiness.md)。

## 接手已有项目

接手已有制作时运行 `npm run workflow:status -- projects/<项目>`。命令只读，输出当前阶段、应打开的文件、下一步负责人和动作。文档任务还显示本次委托目标。

如果本次工作先停在提纲、讲稿或分镜方案，由制作 Agent 在接单和交稿时各登记一次。文档路径可按项目选择。例如：

```bash
npm run workflow:checkpoint -- projects/<项目> prepare drafts/outline.md "先审本期提纲"
npm run workflow:checkpoint -- projects/<项目> review drafts/outline.md "先审本期提纲"
```

第二条在文档完成并核对后执行。登记后文件变动或缺失会提示 Agent 重新核对。创作者要求继续制作后，`produce` 或 `prepare:script-handoff` 会在运行记录中关联当时的交接版本；状态查询随即按该次生产的阶段、QA 和批准证据给出下一步。没有交接记录的旧项目继续读取已有分镜和运行记录。

## 逐场计划、讲稿与审阅表

新建 2.4 项目时，`init:project` 会创建 `scene-plan.json`。Agent 先在其中编排每一场，再选择配方和具体动作。每场有稳定 ID，数组顺序即播放顺序。

旁白默认使用简洁易懂、自然顺口的大白话，保留原文事实、必要条件、数字口径和不确定性。Agent 按[旁白写作与复核指南](narration-writing.md)先理顺整条讲解，再编排逐场表达；导出后连续通读讲稿，并逐场核对来源和画面意图。`fast` 自行复核后继续，`review` 将听得懂、说得顺和含义准确合并到原有讲稿分镜审核，不增加确认步骤。用户指定的语气或逐字保留要求优先，已有确认稿、匹配录音和系列固定结尾按原要求保留。

可编辑的中文旁白在初稿完成后调用已安装的 `chinese-native-editor`，按视频口播润色并核对原意，再将逐场正文导出为讲稿或用于配音。调用方式及独立安装的本地复核流程见[调用中文母语编辑器](narration-writing.md#调用中文母语编辑器)。

一个场景的写法如下：

```json
{
  "id": "choices",
  "title": "两种查找方案",
  "source": "source/source.md 第 1 段",
  "kind": "compare",
  "visualIntent": "左侧展示按地点查找，右侧展示按人物查找。",
  "takeaway": "记得什么，就从对应的入口查。",
  "narration": "记得地点就从地图找，记得人物就从人物表找。",
  "estimatedSeconds": 4
}
```

1. 把场景写入初始文件的 `scenes` 数组。运行 `npm run export:scene-plan -- <项目目录>`。所得 `script.md` 是逐场讲稿，`scene-review.md` 并列展示来源、旁白、画面意图和观看要点，适合创作者直接审阅。需要先审计划时，可用已有 `workflow:checkpoint` 登记这份审阅表。
2. Agent 按 ID 编排正式分镜。计划的 `title`、`narration` 对应分镜同名字段，`kind`、`visualIntent`、`source` 分别对应 `visual.kind`、`visual.explanation`、`visual.source`，`takeaway` 对应 `primaryClaim`。可选 `assets` 填须出镜的项目内素材路径，对应 `layer.asset`。可选 `estimatedSeconds` 是编排预估，正式时长由阅读和实测音频确定。
3. 要把第三场改成两个方案并排，先在计划里修改这场的 `kind`、`visualIntent` 和相应观看要点，重新导出，再给同 ID 镜头安排实际可见的两个主体。修改旁白也从计划开始，导出后将该字段原样带入分镜。运行 `validate:storyboard` 时，漏场、多场、顺序或字段差异会按场景报告；镜头布局和时间仍由原有预检、实测及审片核对。
4. 旧项目可继续使用既有讲稿和分镜。未声明正式格式的历史场景数组沿原路径处理。如需主动采用计划，先保留手写讲稿和审阅文件，建立与新项目相同的版本化计划再导出。命令会保护原有独立文稿。完整结构见[逐场计划契约](../schemas/scene-plan.schema.json)。

## 基于系列新建一期

系列目录放一份 `series.json`、角色图片和可选来源文件。可以从仓库的[公开系列配置](../examples/whiteboard-original/series.json)开始。角色的 `source`、`license`、`intendedUse` 记录出处、许可与用途，`sourceFile` 可以指向原始素材清单、生成记录或授权说明。文件路径相对系列配置目录。品牌 Logo 可沿用现有品牌格式，使用目录内的 PNG。品牌层的可见性沿用所选风格。

```bash
npm run init:project -- --slug observe-details --series examples/whiteboard-original/series.json --output-purpose in-project-video
npm run init:project -- --slug compare-details --series examples/whiteboard-original/series.json --output-purpose visual-master
```

- **创建一期。** 单期用途选 `visual-preview`、`visual-master` 或 `in-project-video`。已有角色按文档加图片路线登记。风格与字体引用精确版本，惯用画法写入当期制作简报，角色位置和具体镜头由当期编排。普通风格原有的 `--shots`、画幅与预设选项继续适用。
- **编写与核对。** 在 `scene-plan.json` 的固定结尾前加入当期内容，从 `asset-manifest.json` 选择角色文件。按通常流程导出讲稿、逐场审阅表并编排分镜。结尾可按原有段落拆镜，旁白须逐字保留一次。有声版核对最终字幕来源与片尾时码；外部录音的实际朗读在完整播放时复核。干净底片将口播留在后期交接讲稿。
- **生产。** `produce` 默认采用 `episode.json` 中的本期用途。有声版照常提供 TTS 或外部配音；底片使用静音路线。需要另一次用途时仍可显式传 `--output-purpose`。
- **更新角色。** 修改系列目录的素材及来源，更新 `series.json` 的 `version`，再建下一期。每期的 `series-lock.json` 固定采用的配置和文件 SHA-256，角色、Logo 和来源证据均在本期目录中。重制时使用该期原有分镜、音频、素材和原运行环境；核对发现本期副本发生变化时，恢复该期归档中的原文件。

## 边看边提意见，按镜头复核新版

1. 有声视频或画面底片通过自动 QA 后，Agent 运行 `npm run export:delivery -- projects/<项目>`，先给创作者可直接打开的 MP4。底片另附讲稿和逐镜时间表。需要记录修改时，运行 `npm run review:player -- projects/<项目>`，打开终端显示的本机链接，播放到对应位置后点「暂停并记问题」，再点「保存反馈」。可以连续记多条或关闭后重新打开。
2. Agent 用 `npm run workflow:status -- projects/<项目>` 接手。反馈记录保留原话、视频版本、时间码和场景 ID；换场重叠会记录两个镜头。先用 `archive:revision` 归档当前候选，按场景修订。采用逐场计划时从计划改起，重新导出并同步分镜。若改旁白，更新音频、字幕和实际镜头时长。TTS 项目先准备与新版匹配的音频包。
3. Agent 运行 `npm run review:preview -- projects/<项目> <反馈编号>`。它沿用原版用途与声音，只渲染对应镜头区间，另存独立 MP4。场景改名或拆分时可在最后传入替代场景 ID。多条意见可在同一批编辑后分别生成预览。
4. 创作者刷新播放器，在反馈旁播放修改镜头。展开「时码与字幕」可看到全片新旧时长、受影响场景的起止时码和每条显示字幕的新旧时间。底片会标明无显示字幕。外部字幕使用文件时码，TTS 的字幕时间来源取自配音包。
5. 选择「继续修改镜头」并写下补充意见，或点「确认镜头，允许生成整片」。本轮反馈全部确认后，Agent 运行原用途的 `produce` 生成新版并执行 QA。预览后再次编辑制作输入，需要重新预览和确认；`--force` 只控制输出覆盖。新版候选仍按原交付用途完整复核。
6. 在「逐帧 QA」中按场景和规则展开一组，点帧号可跳回当前候选视频的原始帧。同一帧的多条证据分别保留；没有帧号的检查只展示报告内容。

播放器只在本机运行，Ctrl+C 可停止。重启命令会显示新地址。升级前登记的历史反馈沿用 `review:revision` 复核已生成的新版。

## 选择风格、镜头配方、模式和交付目标

用户只需给出材料和想得到的结果，**不需要知道项目 ID、填写 JSON 或运行 CLI**。先决定交付什么，再决定是否要在渲染前审核分镜；输入是纯文档还是文档＋图片，不影响下面的选择。

先选择视频风格和全片字体，再按风格进入对应制作流程：

- **三套 AI 插画风格**：手绘白板、批注图解、情境叙事使用[固定内置镜头流程](primary-style-production.md)，不需要选择镜头集合。纯文档由 Agent 实际生成透明主体或完整场景插画，文档＋截图使用真实素材。
- **六套图文动效风格**：Agent 根据原文推荐兼容镜头，或遵守你指定的严格集合；详见[镜头编排](shot-planning.md)与[配方目录](../shots/README.md)。`retro-zine-explainer` 是可选预设快捷入口。

风格决定构图、装饰与基础运动；提供主体截图时，全片配色优先参考来源。字体独立单选，覆盖标题、正文、图解和旁白字幕。风格与镜头流程、`fast`／`review`、音频来源和交付目标分别设置。

### 截图配色与风格配色

**有主体截图时，优先参考截图配色，不完全依赖视频风格默认色。** 你可以提供本地截图，或提供准确网址让 Agent 截图。背景、标题／正文、卡片表面和强调色分别参考来源，不仅取按钮颜色；来源中的暖色或有色背景可保留，真实截图不重新染色。选择 `retro-zine` 等风格只确定画面语言，不强制使用其默认色。

| 配色选择 | 实际行为 |
| --- | --- |
| 自动判断（默认，`--color-mode auto`） | 主体产品截图用于全片配色；引用、竞品截图不自动决定主体颜色。没有配色参考时沿用风格与配方默认色 |
| 跟随产品素材（`--color-mode source`） | 必须使用有效截图来源及完整取色记录，缺少来源时说明缺口，不静默回退 |
| 使用风格配色（`--color-mode style`） | 明确保留风格与配方默认色；画面中的真实截图仍保持原貌 |

素材配色支持 Storyboard 2.4 中已声明兼容的当前横屏风格与镜头，不支持竖屏或历史镜头版本。Agent 会记录取色与推导理由，并在实际镜头中检查颜色及文字可读性；公开样片仍展示默认色。操作与校验细节见[项目配色](project-palette.md)。

### 初始化与审核模式

**默认值要分清：**直接运行 `init:project` 且省略 `--style`，代码默认使用 `retro-zine`；通过 Skill 未指定组合时，Agent 应查可用能力后推荐风格和配方集合。三套主风格用 `--style <id> --font <font-id>` 自动填入 2.4 内置范围；六套图文动效风格用 `--style <id> --font <font-id> --shots <id,id,...>` 初始化 2.4 独立组合。六套图文动效风格只传 `--style` 的旧 2.3 入口仍保留。`review` 审核组合与逐场编排，`fast` 按已说明的选择继续。

| 分镜模式 | 渲染前的停点 | 适合什么时候使用 |
| --- | --- | --- |
| `fast` | Agent 写好讲稿和分镜后自动校验、继续执行；中途不等分镜批准 | 首次试效果，或已经确定制作方向、希望连续完成当前阶段 |
| `review` | Agent 先展示讲稿、分镜、时间安排和画面预留区；你确认后记录当前版本的审核指纹，才能交讲稿或渲染 | 要先核对观点、镜头、字幕或后期叠加位置，再进入生产 |

`fast` 和 `review` **都能**制作下表中的任一种结果。`review` 不是音频开关；它只增加分镜审核停点。两者都要通过自动校验；底片交后期和项目内有声视频还各有一次**完整播放人工复核**。修改已批准的讲稿、分镜、素材、模板或画面预留配置后，需要展示变更并重新批准。

| 这一步要拿到什么 | 音频与阶段 | 主要文件 | `run.json` 的 `deliveryStatus` |
| --- | --- | --- | --- |
| 静音审片预览 | 不用音频，一阶段 | `output/preview-silent.mp4` | `preview-only`；仅供检查画面 |
| 供后期剪辑的干净画面底片 | 不用音频，一阶段；可在外部完成最终视频 | MP4、讲稿、逐镜时间表（CSV） | 自动 QA 后 `visual-handoff-pending`；全片视觉复核后 `visual-handoff-ready` |
| 使用真实 TTS 的项目内有声视频 | 配置可用时可一阶段完成渲染 | `output/pilot-audio.mp4` | 自动 QA 后 `manual-review-pending`；全片复核后 `release-ready` |
| 先交讲稿，再等外部配音回流 | 两阶段；第一阶段**不生成 MP4** | 先交 `output/script-handoff/`，音频回来后再交 `output/pilot-audio.mp4` | 先 `script-ready`，再 `manual-review-pending` |
| 先交画面底片，之后让外部配音回流 | 两阶段；第一阶段**确实生成静音 MP4** | 先交底片，再另出 `output/pilot-audio.mp4` | 先 `visual-handoff-pending`／`visual-handoff-ready`，再 `manual-review-pending` |
| 开始时已有匹配的外部录音 | 可直接一阶段合成，无需虚构等音频的阶段 | `output/pilot-audio.mp4` | 自动 QA 后 `manual-review-pending` |

下面的 `<文档绝对路径>`、`<音频绝对路径>` 和可选的 `<字幕绝对路径>` 换成真实路径即可。每个新场景可从新项目开始，由 Agent 自动创建目录；同一条两阶段路线的第二阶段必须回到**刚才那个项目**。独立测试“讲稿先行”时，应在尚未渲染视频的新项目开始，不能对已经有 MP4 生产记录的项目补跑讲稿交接。

### 先看画面：静音审片预览

下面以墨白杂志为例。使用三套 AI 插画风格时，只替换风格名称并省略镜头配方行。`fast` 使用：

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，用 fast 模式制作静音视频预览。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

`review` 使用：

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，制作静音视频预览。
使用 review 模式，先给我审核讲稿、分镜和时间安排；我确认后再渲染。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

预期：`review` 在你确认前**没有 MP4**；确认后与 `fast` 一样得到 `preview-silent.mp4` 和代表帧。它带审片标记，不能当作交给后期的干净底片；只有接入实际旁白或明确提供字幕素材时才制作旁白字幕。审过预览后，可以在**同一项目**提出“导出干净画面底片”或“接入音频做有声版”，无需重新提供文档。

### 交画面给后期：干净静音底片

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，用 fast 模式制作供后期剪辑的干净静音画面底片。
我会在外部自己配音，并在右上角叠加出镜画面、底部加字幕；请为这些位置留白，交付讲稿和逐镜时间表。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

`review` 的输入：

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，制作供后期剪辑的干净静音画面底片。
使用 review 模式，先给我审核讲稿、分镜、时间安排和留白区域；我确认后再导出。
我会在外部自己配音，并在右上角叠加出镜画面、底部加字幕；请为这些位置留白，交付讲稿和逐镜时间表。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

底片无音轨、无逐句旁白字幕和审片标记，但保留必要的标题、图解和步骤文字。请完整查看底片，确认留白和可读性后再标记为 `visual-handoff-ready`。若后期在剪辑软件里配音和叠加人像，FrameLoom 到此就完成**画面交接**，无需把音频交回项目。

### 用 TTS 在项目内制作有声视频

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，用 fast 模式制作项目内有声视频。
使用已配置的真实 TTS；如果有多个可用配置，先列出名称、服务和音色让我选一个。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

`review` 的输入：

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，使用已配置的真实 TTS 制作项目内有声视频。
使用 review 模式，先给我审核讲稿、分镜和时间安排；我确认后再合成。
如果有多个可用配置，先列出名称、服务和音色让我选一个。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

只有一个可用的真实 TTS 配置时，Agent 应告知实际选用项；多个配置必须选定其中一个，不能替你猜。尚无真实配置时，应说明缺口，不能把静音预览或 `mock` 语音冒充可交付有声视频。真实 TTS 生成后要按实测音频时长检查分镜；若因此修改已批准内容，`review` 必须再次确认。通过自动 QA 得到的是**有声待审版**，完整播放复核后才可标记 `release-ready`；`mock` TTS 只用于测试管线。

### 用外部配音：选讲稿先行或画面先行

**讲稿先行**适合先按稳定讲稿录音，再让音频返回 FrameLoom。第一阶段请求：

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，用 fast 模式先交视频讲稿和分镜。
我会据此录制配音，收到音频前不要渲染 MP4。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

`review` 的第一阶段输入：

```text
请使用 frame-loom Skill，读取 <文档绝对路径>，用 review 模式先准备视频讲稿和分镜。
先给我审核讲稿和分镜；我确认后再交给我录音。收到音频前不要渲染 MP4。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

第一阶段应得到按镜头编号的讲稿和 `script-ready`，**不会得到静音预览**。配音完成后，在原项目的对话中继续，沿用第一阶段选定的模板：

```text
这是上一阶段讲稿对应的配音：<音频绝对路径>。
请在同一个 FrameLoom 项目里核对讲稿版本，按实际声音时长调整画面并制作有声待审视频。
```

如果已有对应的 SRT/VTT 字幕文件，在请求末尾附上其绝对路径。

**画面先行、音频再回流**适合先确定镜头和时间线。第一阶段可以沿用上面的 `fast` 或 `review` 底片输入，并补一句“我之后会把配音交回这个项目合成有声版”；此时**已有静音 MP4**。录音回来后，在同一项目发送上述配音请求。若录音时长与底片不同，先确定保持 `picture-locked` 画面让配音适应，还是按 `audio-adjustable` 方案调整分镜并另出新版；已交出的底片不应被覆盖。`review` 模式下，因音频而修改已批准时间线时还需重新审核。

**已经录好音**时，可以直接开始，不必先制作静音文件或等待第二次交接：

```text
请使用 frame-loom Skill，读取 <文档绝对路径> 和已有配音 <音频绝对路径>，用 fast 模式制作项目内有声视频。
请先核对配音与讲稿是否匹配，按实测时长安排画面，完成后交给我审片。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

`review` 的输入：

```text
请使用 frame-loom Skill，读取 <文档绝对路径> 和已有配音 <音频绝对路径>，制作项目内有声视频。
使用 review 模式，先核对配音与讲稿是否匹配，并给我审核讲稿、分镜和时间安排；我确认后再合成。
视频风格：retro-zine；镜头配方：请根据文档推荐兼容集合。
```

外部音频须能读取、来源和使用权清楚，并与已交讲稿相符；可提供 SRT/VTT 字幕。两条外部配音路线完成自动 QA 后都处于 `manual-review-pending`，需要完整播放并确认声音、字幕和画面后才能标记 `release-ready`。

下面是[公开纯文档试点](../examples/creator-production-pilot/README.md)的实际渲染帧，用于展示一种画面效果；运行上面的提示词会依据**你的文档**另建项目并生成专属 MP4。

![纯文档试点的流程镜头](../examples/creator-production-pilot/previews/process.png)

## 九套视频风格

风格分为三套 AI 插画风格和六套图文动效风格。实际封面与动画见[首页风格对比](../README.md#选一种喜欢的风格)，本节说明选择边界。

### 三套 AI 插画风格

| 风格（`--style` ID） | 画面表达 | 内置镜头 |
| --- | --- | --- |
| 手绘白板 · `whiteboard` | 开放白板、逐行书写、贴纸与同步铅笔 | `whiteboard-board` |
| 批注图解 · `annotated-reasoning` | 大幅主体、细节取景、源图区域圈注与引线 | `annotated-image`、`semantic-default` |
| 情境叙事 · `editorial-typography` | 完整场景、连贯人物与有限取景 | `scene-narrative`、`semantic-default` |

三套目前只支持横屏。纯文档路线实际生成透明主体，文档＋截图保留真实来源；后两套辅助插画的声明框总面积最多占画布8%。镜头流程固定，文案、场景数、旁白和字体由项目决定。见[主风格制作](primary-style-production.md)、[插画生产](illustrated-production.md)与[文案动画](text-led-production.md)。

### 六套图文动效风格

六套风格通过标题构图、中文字体、节点形状、流程布局和入场方式形成不同的画面语言。Style Pack 提供配色、默认字体与基础动效，显式选择的全片字体覆盖默认字体，基础语义 renderer 根据风格组织画面；文字、数字、连接和素材仍由分镜提供。

六套风格均支持横屏 `landscape`（1920×1080）和竖屏 `portrait`（1080×1920）。六套风格的 16:9 横屏均有 43 个可用场景配方；竖屏组合支持 `type-and-filter`、`ai-stream-response`、`unit-dot-regroup` 和 `semantic-default`，这一基础配方覆盖观点、对照、顺序、关联、变化、数据和素材七种语义画面，可在同一视频中重复使用。风格支持某种画幅不代表所有专用配方都已适配，实际选择以页面和 catalog 的兼容清单为准。

展示名称已更新，命令行 ID 保持不变：墨白杂志仍使用 `retro-zine`，瑞士蓝使用 `archive-grid`，手绘便签使用 `scatterbrain`。已有分镜更换风格或采用更新后的实现时，需要重新校验布局并渲染。

| 风格（`--style` ID） | 适合的文档 | 构图与动效 | 状态 |
| --- | --- | --- | --- |
| [墨白杂志 / Editorial Ink](../styles/retro-zine/preview.md) · `retro-zine` | 观点文章、知识解释、故事 | 中性白底、中文宋体、杂志分栏与朱红印章；横向揭示 | stable |
| [暗场信号 / Signal](../styles/signal/preview.md) · `signal` | 核心观点、转折、重点说明 | 石墨暗场、淡紫焦点与中央构图；克制缩放 | experimental |
| [手绘便签 / Sketch Notes](../styles/scatterbrain/preview.md) · `scatterbrain` | 学习笔记、方法拆解、灵感整理 | 白色点阵、黄色便签、中文楷体与蓝色批注；错落贴入 | stable |
| [瑞士蓝 / Swiss Blue](../styles/archive-grid/preview.md) · `archive-grid` | 报告、分析、结构化方法论 | 克莱因蓝、直角色块与强字号对比；网格裁切揭示 | experimental |
| [工程蓝图 / Blueprint](../styles/signal-noir/preview.md) · `signal-noir` | 系统、机制、技术流程 | 石墨蓝灰网格、等宽标注与琥珀路由；模块按连接展开 | experimental |
| [产品演示 / Product Frame](../styles/studio-frame/preview.md) · `studio-frame` | 产品说明、教程、工作流 | 冷灰工作台、窗口层次与绿色状态；说明和来源素材分区 | experimental |

六套使用同一份50.8秒语义分镜进行比较，完成态和动画见[公开样片说明](../examples/template-families/README.md)。样片中的演示插画有来源登记，不代表真实产品界面。

新项目内置思源黑体、思源宋体、霞鹜文楷、得意黑和小赖字体，使用固定版本的本地字体文件；字体来源、许可和 SHA-256 见 [字体清单](../fonts/font-index.json)。未指定 `font` 的历史分镜继续使用原有系统字体栈，不同系统的字形可能略有差异。画布以白色、冷灰或石墨色为主，黄色用于便签等内容形状；字幕直接显示在画布上，按深浅背景使用独立文字颜色。

六套风格已检查同内容的横竖屏代表帧与公开静音样片，具体范围及证据见[风格实施记录](../designs/style-language-redesign/README.md)。`experimental` 表示仍需更多文档与完整播放复核。静音样片供选型和审片参考，项目内有声讲解视频需要匹配旁白与交付检查。旧 `retro-windows` 已标记为 deprecated，仅保留对已有 Storyboard 2.1 项目的兼容。

## 成片系统标签语言

需要英文系统标签时，可以直接告诉 Agent：“把这个项目的系统标签设为英文，保留现有讲稿、正文、字幕和字体。”Agent 在 `storyboard.json` 的 `project` 中设置 `"language": "en"`；中文使用 `"zh"`，省略时沿用中文。已有 2.1–2.4 分镜均支持该可选字段，其他值会被拒绝。

它只切换“来源”“之前／之后”、图解徽标和数据说明等系统标签，不翻译用户文案、素材、单位或来源字符串，也不改变配音服务的语种设置。配方库界面语言独立保存，不会自动写入这个字段。英文说明可能更长，需要通过文字预检并检查实际画面；修改后重新渲染和复核，详见 [Storyboard 语言契约](storyboard-schema.md#rendered-ui-language)。

## 全片字体选择

视频风格与字体独立选择，一次选择一个字体家族。风格页提供五套字体的真实字形与九套风格 × 五套字体的横屏组合样片。墨白杂志推荐思源宋体，批注图解与情境叙事推荐思源黑体、手绘便签推荐霞鹜文楷、手绘白板推荐小赖，其余风格推荐思源黑体；手动选字体后切换风格保留该选择，“使用当前风格推荐字体”恢复跟随推荐。字体与其他公开选择跨页保存，并进入 Agent 制作指令。

```bash
npm run validate:fonts
npm run preview:fonts
npm run init:project -- --slug font-demo --style scatterbrain --font source-han-sans-sc --shots paper-title,concept-matrix
```

`--font` 支持 `source-han-sans-sc`、`source-han-serif-sc`、`lxgw-wenkai`、`smiley-sans`、`xiaolai`；新建项目省略时选择当前风格推荐字体。初始化写入独立的 `font: {id, version}`，实际字体文件加载完成后才挂载镜头并测量文字；缺失、损坏、未知字体或版本不匹配会报错。字体与许可进入生产／审核指纹，换字体后需要重新渲染和复核。字号、字重、字幕颜色及安全区仍按原规则；素材截图中的原有文字保持原貌。

风格卡片与镜头库原样片保留其原始字体；风格页的字体组合样片才展示当前风格与所选字体的实际效果。组合样片是横屏静音示例，点击封面后才加载视频；竖屏、真实旁白和长文排版需在实际项目中检查。字体卡片使用仅含固定示例文字的小型字体文件，进入视野或选中时才加载；实际视频制作仍使用完整字体。`preview:fonts` 输出在被忽略的 `library/font-previews/`，普通静态构建对缺失或过期组合样片显示明确状态。

字体采用 SIL OFL 1.1，保留独立的版权及许可文件，不随项目改成 MIT；来源与文件说明见 [项目字体](../fonts/README.md)。字体文件约 88.8 MiB，无需安装到操作系统，也不使用远程字体 CDN。

## 风格 + 多镜头配方（2.4）

本节面向六套图文动效风格的手动 CLI 操作。三套 AI 插画风格请使用[固定制作流程](primary-style-production.md)中的初始化命令，省略 `--shots`。使用配方不必先选预设模板。风格控制外观，配方集合限定可选镜头，Agent 再按内容决定每场使用哪个配方。要直接开始制作，可复制开头的 Agent 指令；下面是手动运行 CLI 的步骤。

### 查询组合并初始化项目

在仓库根目录执行，首次使用先安装项目依赖：

```bash
cd "<仓库绝对路径>"
npm ci
npm run list:styles
npm run list:shots -- --style retro-zine --canvas landscape
npm run init:project -- --slug my-explainer --style retro-zine --shots paper-title,document-conclusions,list-reveal,concept-matrix,compare-reveal,semantic-default --canvas landscape --input-mode document
```

`--slug` 换成简短的英文主题，不带日期。命令打印 `PROJECT INITIALIZED` 和实际项目绝对路径，目录格式为 `projects/YYYYMMDD-my-explainer`，同日同名会加序号。后续命令使用这个实际路径；继续同一条视频时无需重新初始化。

草稿中的 `shotRecipes` 固定可用集合，逐场 `shot` 填实际选用项；允许重复、调整顺序和只用其中一部分，不能悄悄添加集合外镜头。初始化只创建待编排文件，不读取文档、不渲染视频。具体说明及适配上游的方法见[配方库](../shots/README.md)。六套图文动效风格各支持 43 个 16:9 横屏场景配方；竖屏可选基础语义配方及操作筛选、结果生成和单位点阵重组；不支持的组合会明确报错。`--shots` 只接收场景配方 ID，辅助动作和跨场转场不能填入这个参数。

### 让 Agent 完成原文到分镜的编排

初始化后，在 Agent 对话框输入下面的指令，把两个路径替换为真实绝对路径：

```text
请使用 frame-loom Skill，在已初始化的 <项目绝对路径> 中继续制作。
读取 <文档绝对路径>，完整保留原文及来源路径，沿用项目已有风格和 shotRecipes 集合。
完成讲稿、shot-map 和 Storyboard 2.4；根据内容选择、重复和排列镜头，不必全部使用。
将编排完成的分镜保存为 storyboard.json，fast 模式使用 generated 状态，并通过校验。
先完成编排与校验，渲染由我在终端执行。
```

原始文章不能直接传给 `produce`；它需要已经编排的项目。`storyboard.draft.json` 也不能直接传给渲染命令。若只有**编排完成且有效**的草稿，`produce --mode fast` 可以生成 `storyboard.json` 后继续；已有 `storyboard.json` 时则以它为输入，不会自动采用后来修改的草稿。

修改已有视频时，按[已有项目修订流程](production-pipeline.md#revising-an-existing-production)先保留上一版，再把改动采用到 `storyboard.json`，同步讲稿、映射与音频。内容变化后从 `storyboard` 阶段重新生产；`--from qa` 只适合输入未变的恢复，不能用旧视频验证新内容。review 模式重新批准，交付状态依据新视频的 QA 与完整播放复核。

### 校验并制作视频

把变量值换成初始化命令打印的实际项目路径，再在同一个终端执行：

```bash
video_project="<项目绝对路径>"
npm run validate:storyboard -- "$video_project/storyboard.json" --mode fast
npm run produce -- "$video_project" --mode fast --audio-mode silent --output-purpose visual-preview
```

成功后查看项目内的 `output/preview-silent.mp4`、`output/preview-silent-review/qa-report.json` 和 `run.json`。`produce` 包含校验、渲染和 QA，无需再手动重复渲染。它是静音审片预览；若要交给剪辑软件配音，可改为制作干净画面底片：

```bash
npm run produce -- "$video_project" --mode fast --audio-mode silent --output-purpose visual-master
```

若要在项目内制作有声视频，先按下文[音频配置步骤](#6-接入音频制作项目内有声视频)启用真实 TTS 配置，再运行：

```bash
npm run list:tts-profiles -- "$video_project"
npm run produce -- "$video_project" --mode fast --audio-mode tts --output-purpose in-project-video --tts-config "$video_project/audio/tts-config.json"
```

`--tts-config` 指向实际启用的配置文件，不能使用默认关闭的 `.example.json`。如果实测语音时长与分镜不匹配，命令会报错；让 Agent 根据[质量生产说明](quality-production.md)生成时间提案、检查镜头动作和阅读窗口，再采用提案重新校验、制作。成功后的有声输出是 `output/pilot-audio.mp4`，自动 QA 后仍需完整播放复核。外部录音和 `review` 模式的命令见下文；`review` 需要先审过分镜并记录当前版本的审核指纹，不能只替换命令中的模式就直接渲染。

无项目配色时，图文动效镜头使用白色、冷灰或石墨底色；开放白板使用点阵纸色。封面和样片由同一 renderer 生成，字体独立选择；使用主体素材配色时按来源角色覆盖默认色。

### 预设组合快捷入口

首套视频模板 **`retro-zine-explainer@1.2.0`** 为 experimental：默认 `retro-zine@1.0.0`，仅适配 16:9 横屏。包含纸面标题、标题降格、原文与三条结论、并列清单、原生文本对照及向外关系展开；另有 `semantic-default` 保留其他语义图解和收尾。模板选用与素材条件见 [guide](../video-templates/retro-zine-explainer/guide.md)，实际帧和验证缺口见 [preview](../video-templates/retro-zine-explainer/preview.md)。

```text
请使用 frame-loom Skill，读取 <文档路径>，用 fast 模式制作静音预览。
视频模板：retro-zine-explainer
```

```bash
npm run list:video-templates
npm run init:project -- --slug my-explainer --video-template retro-zine-explainer
npm run validate:shots
npm run migrate:storyboard -- <old-2.3.json> <new-2.4.json>
```

Agent 按原文选择镜头，逐场显式填写精确 `shot` 与 layer 槽位；模板不会强制每篇文章使用全部镜头。指定模板与 `style` 必须匹配，未支持画幅或镜头会报错。仍说“视频模板：retro-zine”时按历史风格选择理解，不自动改成新镜头序列。原六套图文动效风格的 `init:project --style` 旧 2.3 入口继续保留。

2.4 的 dock、demote 和逐项入场全部进入 beats；实测音频提案保留动作范围、阶段顺序与阅读窗口。渲染记录绑定所选模板、配方、风格、代码与解析计划，派生证据存于 `<video.mp4>.production/production-lock.json` 和 `resolved-shot-plan.json`，更改输入或实现后须重新渲染。QA 覆盖每个动作中途与结束，不以自动通过代替完整播放复核。迁移只输出新文件和报告，不继承审核状态；2.1/2.2 继续保留原路径，转为语义镜头需人工编排。

公开示例：[资料笔记](../examples/video-templates/knowledge-notes/README.md)、[演示产品更新](../examples/video-templates/product-update/README.md)，以及 [单镜 fixture](../examples/shot-recipes)。两份原始文档均为自有演示材料，不代表第三方产品事实。阶段完成情况、实际验证与剩余缺口见[实施记录](video-template-refactor-status.md)。

### 能力与输入边界

当前运行时注册 52 个场景配方、9 个宿主动作与5个换章配方；注册总数包含历史兼容配方，不代表每套风格都能选择全部镜头。六套图文动效风格各有43个横屏、4个竖屏场景；三套主风格按内置范围编排。以 `list:shots`、[能力清单](../src/renderer/capability-manifest.ts)和[固定流程](primary-style-production.md)为准。

数据镜头需要真实记录、单位与来源；前后对照需要两份有来源、同尺寸同视角素材；代码镜头需要原文；字形描画需要输入 SVG 几何。辅助动作由 `shot.effects` 绑定声明宿主与目标，换章由 `transitionIn` 声明并避开字幕，均不加入 `--shots`。输入、阶段及来源见[配方目录](../shots/README.md)，历史验证见[文档导航](README.md#历史实施与回归记录)。

## 进阶：选择素材、风格与命令行

需要 Node.js 24+，推荐 Node.js 24 LTS；两条 GitHub Actions 工作流也使用 Node.js 24。首次在仓库根目录运行 `npm ci`。Skill 负责读文档、拆主张、设计画面路线和编写分镜；命令行负责校验、渲染与 QA。`init:project` 只生成占位草稿，不能直接出片。

### 1. 让 Agent 加载 Skill

- **Codex**：在本仓库开启新会话，直接说明“使用 `frame-loom` Skill”；Codex 从 [Skill 入口](../.agents/skills/frame-loom/SKILL.md)读取根目录的[共享流程](../SKILL.md)。
- **Claude Code**：从仓库根目录运行 `claude --plugin-dir .`，通过 `/frame-loom:frame-loom` 调用 Skill。[插件清单](../.claude-plugin/plugin.json)注册仓库内的 Skill 入口，再读取根目录的共享流程。
- **其他 Coding Agent**：让 Agent 先读取根目录 [`SKILL.md`](../SKILL.md)，命令均从仓库根目录执行。

### 2. 按需选择输入方式并比较模板

`document` 是纯文档，画面使用有原文依据的文字和图解；`document-images` 是文档＋图片，可附本地图片或给 Codex 明确的网址去截图。网址本身不能直接用于渲染，须先保存真实截图。首次预览未指定图片时，Agent 直接选择 `document`，不要求用户先回答输入模式。输入方式与音频路线无关；项目初始化时用 `--input-mode` 记录实际选择。

Skill 会先判断文档适合的画面路线，再选择可用模板并记录理由；首次 `fast + silent` 不必为常规模板选择中断。如果想自己选，可让 Agent 推荐至多三套并说明取舍，再用命令核对代码 ID 和画幅支持。`preview:styles` 是轻量视觉画廊；`preview:templates` 默认比较全部六套风格，使用同一份 2.3 语义分镜生成实际 Remotion 帧，去掉 `--stills-only` 还会生成各 50.8 秒的静音视频和自动 QA。默认写入新的 `projects/template-family-gallery-*` 目录，也可用 `--output` 指定新目录；已有目录不会被覆盖。

```bash
npm run list:styles
npm run list:styles -- --content knowledge --canvas portrait
npm run preview:styles -- /tmp/frame-loom-style-gallery.html
# 六套风格的横屏代表帧
npm run preview:templates -- --stills-only --output .tmp/style-gallery-landscape
# 六套风格的竖屏代表帧
npm run preview:templates -- --portrait --stills-only --output .tmp/style-gallery-portrait
# 六套完整静音样片与自动 QA，使用新的默认输出目录
npm run preview:templates
```

新的“风格＋镜头配方”项目使用上面的 `--style ... --shots ...` 入口，生成 Storyboard 2.4。下面仅传 `--style` 的示例保留旧 2.3 语义分镜入口，可用表格中的 **代码 ID** 指定风格；例如选择 Blueprint：

```bash
npm run init:project -- --slug knowledge-explainer --style signal-noir --canvas landscape --input-mode document

# 已选择文档＋图片时，例如使用 Product Frame
npm run init:project -- --slug product-walkthrough --style studio-frame --canvas landscape --input-mode document-images
```

`--slug` 只写简短的英文内容主题。命令用本地创建日期生成 `projects/YYYYMMDD-<slug>`；同一天同名的新项目依次加 `-02`、`-03`，并打印实际路径。日期固定为创建日，不随修改或重渲染改变。继续同一视频制作时沿用原目录；明确开始另一版独立制作时再建新项目。模板、`fast`／`review` 和音频模式写在项目文件里，不放进目录名。旧项目目录保持原名，避免使 `run.json` 和 QA 文件里的路径失效；`template-` 开头的预设示例不受这条生产目录规则约束。

`--style` 会把候选模板写入项目 `storyboard.draft.json` 的 `style.id`；不写时默认 `retro-zine`。`--input-mode` 写入 `project-input.json`，供素材校验；`--canvas` 可选 `landscape` 或 `portrait`。若想看所选模板的动作，把 `--stills-only` 去掉并将 `--styles` 设为该 ID，例如 `npm run preview:templates -- --styles signal-noir`；竖屏代表帧可用 `npm run preview:templates -- --styles signal-noir --portrait --stills-only`。这些仍是**通用示例预览**，不是你的文档成片。

### 3. Agent 负责的项目文件

首次使用按开头的自然语言示例即可，不必执行这里的命令。若手动初始化，请将原文完整复制到 `source/source.md`，同时记录原始路径。Agent 先按[选题与内容复核](content-planning.md)填写 `content-brief.md`，再填写 `route-card.md`、`content-gaps.md` 和 `shot-map.md`，核对原文与镜头工作。新 2.4 项目从逐场计划导出讲稿和审阅表，随后按 ID 编排 `storyboard.draft.json`；旧项目可沿用手写讲稿。图片模式还需填写 `visual-sources.md`，把真实图片登记到 `asset-manifest.json` 并放入对应的 `media` 镜头。**初始化草稿的 20 秒和占位文字不能直接拿来出片。**

### 4. 生成与检查预览

```bash
# 自动预览：Agent 完成有效草稿后运行
npm run produce -- projects/my-video --mode fast --audio-mode silent --output-purpose visual-preview
npm run produce -- projects/my-video-with-images --mode fast --audio-mode silent --output-purpose visual-preview

# review：Agent 写出 reviewed 的 storyboard.json，创作者确认后记录审核指纹，再渲染
npm run approve:storyboard -- projects/my-video projects/my-video/storyboard-review.json
npm run produce -- projects/my-video --mode review --audio-mode silent --output-purpose visual-preview
```

`projects/my-video` 是命令示例中的占位目录；实际操作要替换成 `init:project` 打印的带日期目录。独立测试不同路线时分别让 Agent 建新项目；继续同一条路线时沿用原项目。`fast` 可将有效草稿推进到 `generated`／`validated`，不代表人工审核通过。`review` 需要状态为 `reviewed` 或 `approved` 的 `storyboard.json`，以及**创作者确实审过后**由 Agent 写出的审核记录，例如 `storyboard-review.json`：

```json
{"reviewer": "项目负责人", "notes": "已核对讲稿、逐镜内容、时间安排和预留区域。"}
```

运行 `approve:storyboard` 后会生成 `storyboard-approval.json`，绑定当前讲稿、分镜、素材、模板和画面预留配置的指纹。这个批准步骤同样适用于 `review` 的底片、讲稿先行和有声视频；批准前不能运行相应的 `produce` 或 `prepare:script-handoff`。静音审片产物见 `projects/my-video/output/preview-silent.mp4`、`run.json`、`output/preview-silent-review/qa-report.json` 和代表帧。这个 MP4 只供审片。若想在已有项目里换模板，告诉 Agent 新的代码 ID，让它保留原文与镜头职责、检查新布局并重新校验和渲染；已有输出默认不会被覆盖。

### 5. 导出干净画面底片，或先交讲稿

若要自己在剪辑软件中配音、叠加出镜画面与字幕，把项目里的 `visual-handoff.json` 设为实际预留比例：`facecamRightFraction` 留出画面右侧整列，`subtitleBottomFraction` 留出底部横带；均设为 `0` 表示不预留。右侧最多 `0.35`，底部最多 `0.25`。渲染器会等比缩小镜头内容，保证标题、卡片等落在预留区之外；请根据最终画幅完整检查可读性。`timelinePolicy` 可填 `picture-locked`（后期按画面配音）或 `audio-adjustable`（录音回流后允许另出新版）。

```bash
npm run produce -- projects/my-video --mode fast --audio-mode silent --output-purpose visual-master
# review 项目先完成上节的分镜批准，再运行：
npm run produce -- projects/my-video --mode review --audio-mode silent --output-purpose visual-master
```

产物是独立版本的 `output/visual-master-vNNN.mp4`，同名 `-review/handoff/` 下有逐镜 `narration-script.md`、`shot-timing.json` 和 `visual-handoff.json`。底片无音轨、无逐句旁白字幕和 `SILENT PREVIEW` 标记；画面标题和必要图解文字保留。自动 QA 后状态为 `visual-handoff-pending`。创作者完整查看、确认预留区域与文字可读后，填写 `reviewer`、`notes`，并将 `fullPlaybackPassed`、`visualHierarchyPassed`、`textReadabilityPassed`、`overlaySafeAreaPassed`、`assetRightsPassed` 设为 `true`，再运行批准命令。开始审片前先用下面的 `prepare:review` 生成新文件，保留其输入与视频指纹；重新渲染后旧记录失效：

```bash
npm run prepare:review -- projects/my-video projects/my-video/output/visual-review.json
# 完整审片并填写该文件后
npm run approve:visual-handoff -- projects/my-video projects/my-video/output/visual-review.json
```

状态变为 `visual-handoff-ready`，表示 **FrameLoom 的画面交接完成**。这不代表用户在外部剪辑软件制作的最终视频已在本项目验收。现有连续录屏输入和出镜画面合成不属于此底片能力。

有声视频和底片均可在自动 QA 后导出到项目的 `交付/<版本>/`。待审版本的 MP4 带 `-待审` 后缀。通过相应用途的人工复核与批准后，再运行 `npm run export:delivery -- projects/<项目>` 可领取正式版本。底片时间表的结束帧为不包含的边界，剪辑时以帧列为准。相同版本重复导出会复用原包。生产、审片和复现记录保存在工程目录。

若先交讲稿给外部录音，第一阶段不渲染 MP4：

```bash
npm run prepare:script-handoff -- projects/my-video --mode fast
# review 项目先完成分镜批准，再运行：
npm run prepare:script-handoff -- projects/my-video --mode review
```

上面两条是不同模式的示例，**一次只运行一条**，而且应在没有 MP4 生产记录的新项目中进行。命令检查 `script.md` 与每个 `scene.narration` 的文字对应关系，写入 `output/script-handoff/`，状态为 `script-ready`。录音回来后复用同一项目，用下面的 `external` 路线完成视频；命令会拒绝与已交讲稿不同的版本。画面先行且音频要回到 FrameLoom 时，旧底片文件会保留；若 `timelinePolicy=picture-locked` 而确实要按录音修改分镜，Agent 应先明确选择新版本，再在有声制作命令中加 `--retime-from-master`。

风格与镜头配方组合采用 Storyboard 2.4；原六套旧的仅风格初始化保留 2.3：每屏先确定是对照、顺序、关联、前后变化、数据还是来源素材，再由风格模板决定外观；字段及约束见 [Storyboard 契约](storyboard-schema.md)。[语义画面示例](../examples/semantic-visuals) 可用 `npm run preview:semantic -- --output .tmp/semantic-gallery` 在全部已安装模板上生成完成态画廊。仓库仍保留 [文章讲解](../examples/article-video)、[数据讲解](../examples/data-explainer)和[同分镜模板对比](../examples/template-families)等旧版示例。

完成分镜后可先运行 `npm run preview:shot -- <storyboard.json> <scene-id> <new-output.mp4>`，检查实际镜头的短片、入场中途、完成态和切镜前画面，再渲染全片。命令不会覆盖现有输出，也不接受草稿文件直接渲染。

### 6. 接入音频，制作项目内有声视频

可以从文档直接开始，也可以在审片预览、底片或讲稿交接之后继续。`produce` 会在渲染有声 MP4 后运行 QA；音频就绪后须按实测时长调整分镜，重新校验并渲染。明确指定 `--output-purpose in-project-video` 时，没有有效旁白不会回退为静音文件；只有配乐或音效也不能通过讲解视频交付门禁。

**内置 TTS**：根据 `scene.narration` 生成旁白和字幕。目前支持豆包、OpenAI、ElevenLabs、阿里百炼 Qwen3-TTS-Flash 和 MiniMax。五份[配置样例](../examples/tts-profiles)默认关闭；新项目初始化时会复制到项目的 `audio/` 目录。

第一次接入按 [TTS 配置指南](tts-setup.md)配置实际使用的一家服务；该指南集中维护凭据入口、启用 JSON、环境变量、多配置选择、参数和显式在线试听。API Key 只通过环境变量读取，FrameLoom 不自动加载 `.env`。

```bash
npm run list:tts-profiles -- projects/my-video
```

`ready` 只表示本地参数和环境变量通过预检，不证明在线 Key、余额或音色权限。多个可用配置时先选定一个，再通过 `--tts-config` 指定；真实配置缺失时不回退 mock。显式 `preview:tts` 可能收费，不能当作生产音频包。服务参数的技术边界见[音频接入](audio-integration.md#validated-voice-controls)。

```bash
npm run produce -- projects/my-video --mode fast --audio-mode tts --output-purpose in-project-video --tts-config projects/my-video/audio/tts-config.json
```

**外部音频**：提供本地制作的音频、需要的 SRT/VTT 字幕和 `audio-config.json`，记录素材来源与使用权限，再运行：

```bash
npm run produce -- projects/my-video --mode fast --audio-mode external --output-purpose in-project-video --audio-config projects/my-video/audio/audio-config.json
```

人工审过分镜的项目先运行 `approve:storyboard`，再将上述命令中的 `--mode fast` 改为 `--mode review`。两条音频路线都会输出 `output/pilot-audio.mp4`。`run.status=completed` 仅表示本次命令结束；有声输出在人工复核前是 `manual-review-pending`。

先为当前候选生成一份新的审片记录：

```bash
npm run prepare:review -- projects/my-video projects/my-video/output/manual-review.json
```

模板包含当前 `inputFingerprint`、`outputFingerprint`，所有检查初始为 `false`。创作者完整播放音频视频、检查声音与画面对齐、字幕可读性和素材权限后，保留模板指纹，填写其余字段，例如下面这些审核字段（不是完整文件）：

```json
{
  "reviewer": "项目负责人",
  "notes": "完整播放后记录发音、节奏、字幕和素材核查结果。",
  "fullPlaybackPassed": true,
  "visualHierarchyPassed": true,
  "textReadabilityPassed": true,
  "transitionTimingPassed": true,
  "audioQualityPassed": true,
  "captionReadabilityPassed": true,
  "assetRightsPassed": true
}
```

重新渲染或修改输入后必须重新生成记录并审片，不能只把旧记录的指纹替换为新值。确认记录真实、各项均通过后运行 `npm run approve:delivery -- projects/my-video projects/my-video/output/manual-review.json`。有声候选文件已保留声音和字幕并移除审片标记，文件名暂沿用 `pilot-audio.mp4`。命令会再次核对音频流、自动 QA、渲染记录以及输入和视频指纹，然后标记 `deliveryStatus=release-ready`；静音 MP4 和用于测试的 mock TTS 不能通过。音频路线不绑定内置 TTS 服务；外部音频也可通过下列独立命令先测量时间轴和响度，再渲染：

```bash
npm run inspect:audio -- projects/my-video/storyboard.json projects/my-video/audio/audio-config.json
npm run render:storyboard -- projects/my-video/storyboard.json projects/my-video/output/pilot-audio.mp4 --mode fast --audio-config projects/my-video/audio/audio-config.json --output-purpose in-project-video
npm run qa:storyboard -- projects/my-video/storyboard.json projects/my-video/output/pilot-audio.mp4 --mode fast --audio-config projects/my-video/audio/audio-config.json --output-purpose in-project-video
```

## 模板契约与能力

以下是分镜使用的底层场景组件，并非让用户再选一次的视频模板：

- `statement`：主张、标题和结论
- `graph-explainer`：节点关系和连线演进
- `metric-grid`：指标比较和数据摘要
- `interaction-flow`：真实产品截图的状态切换

新项目使用受控的 Storyboard 2.4 镜头路径；历史 2.1–2.3 分镜继续按原契约渲染，兼容风格仍可加载。模板只展示分镜提供的内容，不替用户确认事实来源或视频完成状态。详细内容槽位及限制见 [`references/storyboard-schema.md`](storyboard-schema.md)。

视频质量契约支持场景主结论与焦点目标、节点的当前/完成状态、带来源声明的观察对象和局部放大框、显式重叠转场与结尾停留。QA 报告记录场景时间线、稳定停留帧数和焦点数量，并抽取关键动作与交接代表帧。旧 storyboard 未使用新字段时保留原有时长与转场行为；新字段与示例见 [`references/storyboard-schema.md`](storyboard-schema.md)。

各模板的重叠镜头统一采用旧信息先退、新信息后入的淡入交接，Style Pack 的入场曲线用于主体动效，已看过的主体降低视觉权重。配乐仍需创作者提供来源与许可；启用后默认首尾淡入淡出，成片 QA 会提示超过两秒的片尾静音。静态背景和硬切仍可用于需要稳定阅读或明确换题的镜头。

### 维护者验证

维护者可以运行 `npm run test:audio-pilot`，使用临时生成的测试音频和字幕验证完整的 audio pilot 渲染与 QA 闭环；测试不会把音频文件写入仓库。

维护者可以运行 `npm run test:visual-regression`，用三个历史示例检查 `retro-zine`、`retro-windows`、`scatterbrain`、四类底层场景及横屏／竖屏覆盖；六套当前模板可用上文的 `preview:templates -- --styles ...` 生成代表帧或静音短视频。输出 contact sheet 供人工复核，不使用像素快照替代完整播放。

### 历史 2.3 扩展

历史 Storyboard 2.3 可选用文档镜头试点 `document-conclusion-deal`：保留来源摘录，并随旁白逐条呈现三条有连接的结论；使用方式和输入约束见[分镜契约](storyboard-schema.md#opt-in-23-quality-extensions)。

较长的 2.3 视频会按每页最多 48 帧生成审片接触表，`review-frames.json.pages` 可定位每页的帧号与时间范围。渲染会先在隔离目录完成媒体检查，失败后可根据 `run.json` 从 `render` 或 `qa` 阶段恢复；人工全片播放仍是交付前提。

## 工作边界

FrameLoom 适合知识讲解、产品说明、报告摘要、数据解释和文档汇报。它不承诺剧情片、真人表演、复杂 3D 或主要依赖生成式镜头的宣传片。AI 负责内容判断和 storyboard 草稿，程序负责时间轴、布局、动作和渲染；`review` 模式使用审核后的 `storyboard.json`，`fast` 模式可生成自动预览。

音频扩展说明见 [`references/audio-integration.md`](audio-integration.md)。

## 许可证

FrameLoom 自有代码采用 [MIT](../LICENSE)。Remotion 是独立许可的依赖；使用前请按安装版本核对 [Remotion 官方许可](https://www.remotion.dev/license)，其免费使用存在适用条件，不能由本项目的 MIT 推断所有使用场景均免费。字体、图片、配乐和 TTS 输出仍按各自来源条款使用。

参与开发见 [CONTRIBUTING.md](../CONTRIBUTING.md)，变更见 [CHANGELOG.md](../CHANGELOG.md)，漏洞反馈见 [SECURITY.md](../SECURITY.md)。
