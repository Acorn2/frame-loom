<div align="center">

[简体中文](README.md) · [English](README.en.md)

<img src="./library/brand/logo.svg" alt="FrameLoom：文档与播放符号" width="112" height="112">

<h1>FrameLoom</h1>

**把文章、截图和数据做成讲解视频**

A local video production workflow for Codex, Claude Code, and other coding agents

[![配方库](https://img.shields.io/badge/Library-live%20previews-2855d9)](https://acorn2.github.io/frame-loom/)
[![CI](https://github.com/Acorn2/frame-loom/actions/workflows/ci.yml/badge.svg)](https://github.com/Acorn2/frame-loom/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-24%2B-339933)](package.json)

[看实际效果](#效果展示) · [制作工作流](#制作工作流) · [做第一条视频](#快速开始) · [浏览风格](https://acorn2.github.io/frame-loom/) · [安装与排错](references/installation.md) · [作者的其他产品](#作者的其他产品)

</div>

把材料交给 Codex 或 Claude Code，告诉它观众最需要看懂哪一步。FrameLoom 在本机生成讲稿、分镜和视频。看完后直接说“把点开国家档案的那一步放慢”，就能先审修改过的镜头。

## 效果展示

| 产品教程 | AI 插画科普 | 数据讲解 |
| --- | --- | --- |
| [![从检索结果点开国家档案](examples/visual-stories/search/preview.gif)](examples/visual-stories/search/preview.mp4) | [![从毛毛虫到成蝶的四个阶段](examples/visual-stories/butterfly/preview.gif)](examples/visual-stories/butterfly/preview.mp4) | [![同样的数值，改变纵轴起点](examples/visual-stories/scale/preview.gif)](examples/visual-stories/scale/preview.mp4) |
| [搜到零条视频，还能找到原片吗？](examples/visual-stories/search/preview.mp4) | [毛毛虫的翅膀从哪儿来？](examples/visual-stories/butterfly/preview.mp4) | [两倍高，只差十？](examples/visual-stories/scale/preview.mp4) |
| 36 秒 · 跟着指针找到原片入口 | 42 秒 · 看幼虫蠕动、蛹摆动和成蝶展翅 | 39 秒 · 看柱子拆成圆点，数出多了多少 |

点击动图看完整视频。三条样片均有中文字幕，无音轨。数据为演示数值，网页保留采集时的真实状态。

[听有声白板案例 · 68 秒](examples/nature-museum-case/previews/nature-museum-narrated.mp4) · [查看三条样片的材料、分镜与复现方法](examples/visual-stories/README.md) · [按风格看九条完整样片](examples/style-motion/README.md) · [用自己的材料试一次](#快速开始)

<details>
<summary>更多样片与风格对照</summary>

以下三条为 40 秒、1080p 静音样片，用于观察构图、信息展开与取景。

| 文章、观点与数据 | 原理、流程与系统 | 产品介绍与功能教程 |
| --- | --- | --- |
| [![墨白杂志：来源分栏与数据对照](examples/scenario-directions/previews/editorial.png)](examples/scenario-directions/previews/editorial.mp4) | [![机制图解：从反馈定位到局部确认](examples/scenario-directions/previews/mechanism.png)](examples/scenario-directions/previews/mechanism.mp4) | [![产品实演：真实界面、字体选择与制作交接](examples/scenario-directions/previews/product.png)](examples/scenario-directions/previews/product.mp4) |
| 来源阅读 → 证据并置 → 连续重标尺 → 结论收束 | 工程分层 → 整体路径 → 时间轴定位 → 局部确认 | 看样片 → 选择字体 → 复制指令 → 本地制作 |
| [观看编辑讲解](examples/scenario-directions/previews/editorial.mp4) | [观看机制图解](examples/scenario-directions/previews/mechanism.mp4) | [观看产品实演](examples/scenario-directions/previews/product.mp4) |

更多表达参考：

- **对象观察与细节解释**：[批注图解 · 30 秒 · 静音](examples/illustration-directions/previews/annotated.mp4)，展示大幅主体、局部取景和源图圈注。
- **知识故事与情境讲解**：[情境叙事 · 30 秒 · 静音](examples/illustration-directions/previews/narrative.mp4)，用连贯人物和完整场景推进相同的观察故事。
- **知识与故事讲解**：[儿童自然博物馆案例 · 68 秒 · 含旁白](examples/nature-museum-case/previews/nature-museum-narrated.mp4)，展示白板书写、插画与四阶段图解。[材料与来源](examples/nature-museum-case/README.md)

[按用途浏览配方库](https://acorn2.github.io/frame-loom/) · [新配方与素材来源](examples/scenario-directions/README.md)。产品样片保留捕获时的真实网页，具体入口可能随版本调整；机制片的时间码与编号、编辑片的 90 与 100 均为明确标注的示意，不对应业务实测。公开样片不等于交付批准，正式成片仍需完整播放复核。在线站点需发布本版本后显示新入口。

</details>

## 适合用来做什么

| 你的材料 | 可以制作的内容 |
| --- | --- |
| 文章、学习笔记、讲稿 | 观点讲解、知识解释、方法拆解 |
| 产品说明、真实产品截图 | 功能介绍、操作步骤、工作流演示 |
| 报告、带来源的数据 | 要点摘要、对照分析、流程与数据图解 |

适合已经在使用 Codex、Claude Code 等 Coding Agent、希望把文字材料做成讲解视频的创作者。当前为 **v0.5 公开测试阶段**；以文字、图解和真实素材为主，不承诺真人表演、剧情片或复杂 3D 镜头。

## 制作工作流

```mermaid
flowchart LR
    A[文档与素材] --> B[逐场计划、讲稿与分镜]
    B --> C[渲染与自动 QA]
    C --> D[播放审片]
    D -->|提出修改| E[修改镜头预览]
    E -->|确认后重生成整片| C
    D -->|完整复核通过| F[交付]
```

Agent 负责编排、调用工具和整理检查结果；你负责审阅内容、提出修改和确认交付。`fast` 模式写好分镜后继续制作，`review` 模式先交你审核讲稿和分镜；两种模式都保留实际审片与交付复核。

| 制作中的需要 | 怎么配合 |
| --- | --- |
| 先审提纲或讲稿 | 可以先停在文档阶段。新建 2.4 项目从逐场计划导出讲稿与审阅表，按场景核对来源、旁白和画面意图。[内容编排与审阅](references/usage-guide.md#逐场计划讲稿与审阅表) |
| 换个会话接着做 | 告诉 Agent 项目目录，让它先查询制作状态，找到当前文件、待办事项和下一步负责人。[接手已有项目](references/usage-guide.md#接手已有项目) |
| 边看边改 | 在本机播放器暂停并记录问题，保留时间码、场景和视频版本。Agent 先给你修改镜头预览，并说明后续时码与字幕变化；你确认后再生成整片。[审片与返工](references/usage-guide.md#边看边提意见按镜头复核新版) |
| 连续制作多期 | 从系列配置复用角色素材、风格、字体、品牌、画法和固定结尾。每期保留自己的来源与配置快照，更新系列只影响之后新建的期数。[系列制作](references/usage-guide.md#基于系列新建一期) |

这些制作和审片步骤在本地项目中进行。在线配方库用于看样片、选风格和复制制作指令；Agent 根据材料编排内容，你在审片时检查事实、发音和画面效果。

## 快速开始

### 1. 安装并打开 Agent

准备 **Git、Node.js 24+、FFmpeg / ffprobe**。推荐 Node.js 24 LTS；还没装齐时，先按[安装指南](references/installation.md)操作并检查版本。

```bash
git clone --depth 1 https://github.com/Acorn2/frame-loom.git
cd frame-loom
npm ci
```

在仓库根目录运行 `npm run frameloom -- --help` 查看统一命令入口，或用 `npm run frameloom -- init --help` 查看初始化示例。完整命令与审核步骤见[阶段操作指南](references/skill-operations.md)。

**想先跑出一条视频？** 用自带截图和分镜在本地试跑，无需 Agent、TTS 或 API Key。首次渲染可能下载浏览器。

```bash
npm run render:storyboard -- examples/visual-stories/search/storyboard.json .tmp/search.mp4 --mode fast
```

打开 `.tmp/search.mp4`，跟着指针从搜索框找到原片入口。预期为约 36 秒的横屏静音审片版。再次试跑请更换输出文件名。

要制作新视频，在 Coding Agent 中打开整个 `frame-loom` 仓库。Agent 的使用权限与费用取决于你选择的服务。

| Agent | 如何使用 |
| --- | --- |
| Codex | 在仓库中开启会话，直接说“使用 frame-loom Skill” |
| Claude Code | 在仓库根目录运行 `claude --plugin-dir .`，再输入 `/frame-loom:frame-loom` |
| 其他 Coding Agent | 让它先读取仓库根目录的 [SKILL.md](SKILL.md)，从这里运行所有命令 |

### 2. 用自带文档做第一条视频

无需先准备自己的材料。在 **Agent 对话框**粘贴：

```text
使用 frame-loom Skill，把 examples/visual-stories/scale/source.md 做成横屏静音预览。
让观众看懂为什么 90 和 100 会看起来差一倍。保持这两个数字，演示纵轴起点回到零。
用 fast 模式直接制作，完成后先给我可打开的本机审片链接。
```

Agent 会新建 `projects/YYYYMMDD-内容主题/`，保留原文，编写逐场计划并导出讲稿与审阅表，再编排分镜、渲染和执行 QA。**预览阶段的结果是项目中的 `output/preview-silent.mp4`，以及可打开的本机审片链接、实际时长和检查结果。** 视频带审片标记且没有声音；新文档的内容与时长由实际编排决定。

你不需要手写 JSON、创建项目目录或逐个选择镜头。在审片页暂停并记下问题，或直接告诉 Agent 哪一幕需要修改，即可沿用同一个项目继续调整。收到修改镜头预览后，先确认局部改动，再继续生成整片。

### 3. 换成自己的材料

将下面的占位路径换成已有 Markdown 或纯文本文档的实际路径，也可以直接附上文件：

```text
请使用 frame-loom Skill，把 <文档路径> 做成横屏静音预览。
根据内容推荐风格和镜头，使用 fast 模式直接继续制作。
完成后给我本机审片链接，说明视频路径、时长、检查结果和下一步。
```

有产品截图时一并附上，或提供准确网址让 Agent 截图。主体产品截图默认用于参考全片配色，风格负责构图与动效；也可以明确说“使用风格默认配色”。需要先审稿时，改为“使用 review 模式，先给我审核讲稿和分镜，我确认后再渲染”。

## 选一种喜欢的风格

在配方库先选**产品教程、机制流程、文章观点、知识故事**之一，看对应用途的实际样片，再选择画法、字体和制作设置。用途筛选只改变浏览范围，保留当前制作选择。

新建 2.4 项目时，Agent 先根据原文和观众要解决的问题比较选题、选择开头，核对结尾能回答什么。已有明确主题或逐字稿时沿用你的要求。[看同一份客流记录如何改写成备货决策](examples/content-planning/README.md) · [了解选题与审稿](references/content-planning.md)

选择风格后由 Agent 按材料选镜。草稿转为正式分镜时，[动作编排器](references/motion-planning.md)会在已选范围内安排入场、辅助动作和相邻镜头的衔接。已有正式分镜保持不变。

原六套图文动效在主入口收敛为三条方向：

| 方向 | 基础风格与新配方 | 适合的材料 |
| --- | --- | --- |
| 编辑讲解 | 墨白杂志 `retro-zine`，可选 `editorial-explainer`；瑞士蓝为补充外观 | 文章、观点、报告与带来源的数据 |
| 机制图解 | `signal-noir`，可选 `mechanism-map` | 有依据的流程、系统结构与关系 |
| 产品实演 | `studio-frame`，可选 `product-showcase` | 产品说明、真实截图与操作状态 |

暗场信号 `signal` 作为深色外观，瑞士蓝 `archive-grid` 归入编辑讲解，手绘便签 `scatterbrain` 归入手绘讲解，在“更多外观与旧风格”中保留。**全部旧 ID、配方版本和项目继续可用，不自动映射或迁移旧分镜。**

三套 AI 插画风格按画面讲述方式选择，均使用[固定内置流程](references/primary-style-production.md)，全片字体独立选择：

| 风格 | 画面方式 | 适合的材料 |
| --- | --- | --- |
| 手绘白板 | 开放白板、原创贴纸、逐笔展开；保持原版 | 观察笔记、流程拆解、知识解释 |
| 批注图解 | 大幅主体、细节取景、源图区域圈注与引线 | 对象观察、细节解释、比较 |
| 情境叙事 | 完整插画场景、连贯人物与细节取景 | 知识故事、亲子观察、情境讲解 |

批注图解与情境叙事的两条 30 秒静音样片使用相同的旁白文本；手绘白板保留原 18 秒样片。纯文档路线需要 Agent 实际生成并检查插画；截图路线使用真实素材，不自动生图。旧风格 ID、`annotated-manuscript`／`editorial-flow` 和原有素材规范仍服务旧项目，旧分镜不自动迁移。新配方与样片来源见[制作指南](references/image-led-directions.md)。

`editorial-explainer`、`mechanism-map` 与 `product-showcase` 首轮仅支持 16:9，分别适配上述风格。原六套的既有竖屏能力保留，新配方不静默回退。完整步骤与输入约束见[编辑讲解、机制图解与产品实演指南](references/direction-recipes.md)；全部字体见[字体清单](fonts/README.md)。

例如，在 Agent 对话中开始新的机制讲解：

```text
请使用 frame-loom Skill，把我提供的文档做成机制图解横屏静音预览。
使用 signal-noir，根据原文评估 mechanism-map 与其他兼容镜头；只表现有依据的关系。
用 fast 模式继续制作，完成后给我本机审片入口、检查结果和下一步。
```

制作产品教程时，改为 `studio-frame`，附上真实截图或准确网址，要求评估 `product-showcase`。Agent 先读取文档再推荐镜头；手动限定的集合仍是严格白名单。

配方库中英文界面与制作指令保持相同参数，切换语言保留选择；界面语言不授权翻译讲稿。公开样片保留原始文字与来源。网页只用于浏览、选择和复制指令，视频生产在本地完成。

## 预览满意后，继续完成视频

| 想得到什么 | 下一步与输出 |
| --- | --- |
| 加旁白，得到有声视频 | 配置[豆包 TTS（通过火山引擎提供）、OpenAI、ElevenLabs、阿里百炼或 MiniMax](references/tts-setup.md)中的一家，或提供匹配的外部配音；输出 `output/pilot-audio.mp4` |
| 交给剪辑软件继续制作 | 要求导出干净画面底片；输出 `output/visual-master-vNNN.mp4`，无音轨、旁白字幕和审片标记，附讲稿与逐镜时间表 |
| 先录音，再制作画面 | 要求先交付讲稿和分镜；输出 `output/script-handoff/`，之后接回录音制作 |

例如，已配置好 TTS 后，在同一个项目中继续说：

```text
请在刚才的项目中继续制作有声版，使用已配置的真实 TTS。
如果有多个可用配置，先让我选择；按实测配音时长调整画面，完成渲染与 QA。
```

配置细节、外部配音和审核步骤见[使用指南](references/usage-guide.md)。有声视频与底片交接需要你完整播放复核；自动 QA 通过不等于事实、发音和视觉效果均已人工验收。

需要进一步调整时，可以让 Agent 按[实测语音时间](references/speech-driven-production.md)安排字幕与镜头。三套 AI 插画风格还支持右上角品牌名或本地 Logo，视频与同源封面共用配置，详见[品牌设置](references/branding.md)。

## 常见问题

**来源和图解说明能显示英文吗？** 可以让 Agent 把 `project.language` 设为 `en`；省略或设为 `zh` 时保留中文系统标签。它独立于配方库界面语言，不翻译讲稿、正文或字幕，也不改变字体和配音语种。[成片系统标签语言](references/usage-guide.md#成片系统标签语言)

**需要会写代码或分镜 JSON 吗？** 不需要手写。你需要安装本地工具、能使用 Coding Agent，并检查它生成的内容；CLI 和 JSON 是 Agent 的工作入口。

**必须配置配音吗？是否收费？** 第一条静音预览无需配音。使用 TTS 时只配置一家服务；Agent 和 TTS 的费用取决于各自服务，本地渲染不调用生成式视频 API。

**支持竖屏吗？** 六套图文动效风格支持 16:9 横屏和 9:16 竖屏：共享 43 个横屏场景配方，墨白杂志、机制图解、产品实演各新增 1 个专属横屏配方；竖屏支持基础语义、操作筛选、结果生成和单位点阵重组四项配方。三套 AI 插画风格目前只支持横屏，并按各自内置流程编排；完整兼容范围见[镜头配方库](shots/README.md)。

**文档会上传到配方库网站吗？** 网站不接收文档。渲染在本机进行；你选择的 Agent 或 TTS 服务可能接收文档内容或旁白，按其配置与服务条款使用。

**项目目录为什么比视频大？** 项目还保留素材、音频、审片图、缓存和修订记录。新审片包使用原分辨率 JPEG 并共享重复帧；修订使用紧凑归档。运行 `npm run inspect:storage -- projects/<id> --duplicates` 可只读查看体积与重复文件；旧目录不会自动清理。详见[空间管理](references/artifact-storage.md)。

**遇到错误或效果不满意怎么办？** 先看[安装与排错](references/installation.md#常见安装问题)。仍有问题时提交[安装或运行问题](https://github.com/Acorn2/frame-loom/issues/new?template=setup-problem.yml)或[视频效果反馈](https://github.com/Acorn2/frame-loom/issues/new?template=video-feedback.yml)。

## 深入使用与参与开发

- [文档导航](references/README.md)：按安装、制作、技术参考与维护查找文档。
- [使用指南](references/usage-guide.md)：选风格、字体、素材、配音、导出和审核。
- [TTS 配置](references/tts-setup.md)与[截图配色](references/project-palette.md)：按需加载的操作说明。
- [共享 Skill](SKILL.md)、[镜头配方](shots/README.md)与[Storyboard 契约](references/storyboard-schema.md)：Agent 与开发者入口。
- [贡献说明](CONTRIBUTING.md)、[变更记录](CHANGELOG.md)与[安全反馈](SECURITY.md)。

<details>
<summary>开发者：当前镜头能力摘要</summary>

当前运行时：57 个场景配方、9 个宿主动作、5 个换章配方；筛选清单接入 48/48。

注册总数包含历史兼容能力，具体风格可用范围与新项目的固定流程分别约束选用。当前场景配方与预设组合为 experimental；兼容范围以[能力清单](src/renderer/capability-manifest.ts)为准。可选预设见[知识讲解组合](video-templates/retro-zine-explainer/guide.md)，本地网页维护见[配方库指南](library/README.md)。

</details>

## 作者的其他产品

FrameLoom 由 **[Hresh赫什](https://hreshhao.com/)** 维护。我是一名用 AI 把想法做成产品的独立开发者，持续实践产品、效率工具与产品冷启动。除了 FrameLoom，我也在做这些产品：

| 产品 | 用来做什么 |
| --- | --- |
| [儿童 3D 自然博物馆](https://hreshhao.com/products/nature-museum/) | 和孩子一起旋转观察 3D 模型、听自然故事、讨论观察到的细节；也是上方视频案例的主题产品。 |
| [收链 / LinkBox](https://hreshhao.com/products/linkbox/) | iOS 本地链接收纳工具：通过分享面板先保存，再用标签、搜索与去重慢慢整理。 |
| [TabNest](https://hreshhao.com/products/tabnest/) | 把 Chrome 新标签页变成浏览器工作台，管理标签、书签与可恢复的工作会话。 |
| [ReadCover / 阅读掩护](https://hreshhao.com/products/readcover/) | 支持 TXT / EPUB 的本地阅读工具，提供 Word 风格界面、失焦保护与老板键。 |
| [通辽宇宙知识库](https://hreshhao.com/products/tongliao-universe/) | 将小约翰可汗视频中的人物、国家、历史、梗与配乐串成可回查的内容档案。 |

[查看完整产品作品集 →](https://hreshhao.com/products/) · [打开产品工作台 →](https://hreshhao.com/workbench/)

作品集还收录了读镜 / READFRAME、亲友记 / KinKeep、组局记等项目；各产品的介绍、当前状态与访问入口以网站为准。

## 致谢与许可

- [Remotion](https://www.remotion.dev/)提供基于 React 的确定性视频渲染能力。
- [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft)提供镜头配方方法与展示结构参考；来源及适配许可见各配方 `provenance.json` 与[接入台账](shots/shortlist-coverage.json)。
- [whiteboard-video](https://github.com/trustfuture/simon-skills/tree/3ad0a25127c17da48a0e869c9efbf4136c40848b/skills/whiteboard-video)提供白板绘制与生产方法参考，保留[原始 MIT 署名](references/licenses/simon-whiteboard-MIT.txt)。
- 项目字体保留原始版权与 SIL OFL 1.1 许可，见[字体目录](fonts/README.md)。

FrameLoom 自有代码采用 [MIT](LICENSE)。Remotion 使用独立的[官方许可](https://www.remotion.dev/license)；字体、图片、配乐和 TTS 输出按各自来源条款使用，本项目的 MIT 不替代这些许可。

PPT Master 的蓝图构图、真实产物优先与语义动画方法为三项新配方提供参考；实现与图形由 FrameLoom 原创，未复制上游素材。来源和 MIT 许可链接保留在 [editorial-explainer](shots/editorial-explainer/provenance.json)、[mechanism-map](shots/mechanism-map/provenance.json) 与 [product-showcase](shots/product-showcase/provenance.json) 的记录中。
