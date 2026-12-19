# Tech Stack

[项目首页](README.md) · [文档导航](references/README.md) · [架构](ARCHITECTURE.md)

运行版本与依赖以 [package.json](package.json) 和锁文件为准。本文说明当前实现选型；带日期的扩展段落保留当时范围。

## 统一命令行入口

`scripts/frameloom.mjs` 同时服务于 npm 脚本和 `frameloom` 可执行入口。Node.js 子进程沿用调用目录解析用户路径，加载 TypeScript 的命令从 FrameLoom 自身解析 `tsx/esm`。因此 `tsx` 列在运行依赖中。命令示例见[阶段操作指南](references/skill-operations.md)。

## 混合视频素材层

基于 Node.js 原生 `node:http` 回环只读 Range 服务、`ffprobe` 元数据探查与 Remotion 内置 `OffthreadVideo` 实现本地视频片段逐帧确定性渲染，不增加外部 npm 依赖。

## [瑞士蓝竖屏栏目](references/mobile-production.md)

使用 Remotion 原生组件和现有字幕时间驱动聚焦，FFmpeg 按帧提取 360 × 640 的复核图，不增加依赖。

## 选题与内容复核

用现有 Markdown 策划稿、Node.js 文件工具和逐场计划校验器做本地复核。脚本检查原文片段、场景引用、字面重复和前后版本差异。可选的首现标记按原词匹配标题、观看要点和旁白，画面和同义表达由编导核对。题材选择、因果判断与表达质量由 Agent 结合材料评审。无需新增模型服务、数据库或依赖。

## 风格动作编排

连续运动使用已有的 Remotion 帧时钟、SVG、CSS 透视与纯函数几何。检查点沿用编译后的帧索引，旧输入不补写运动标记。

九套风格的编排偏好集中在 scripts/lib/motion-profiles.mjs。Node 在草稿阶段读取现有配方、辅助动作及编译器，不改变既有渲染参数包。

## 连续运动与分层插画

柱形分解使用 SVG 矩形的尺寸、圆角和位置插值。截图局部强调与插画移位共用取景投影和逐帧几何检查，保持现有依赖。

受控动作通过现有 Zod 契约、Remotion 帧函数、SVG 与 CSS 三维旋转实现。图集按相同尺寸横向排布透明图层，用归一化支点和关键帧控制各部件，保留原有静态图片路径。

## 渲染与本地工具

配方库国际化使用原生 ES modules、显式英文词典与浏览器语言偏好，不增加 npm 依赖或远程翻译服务。语言层、英文 catalog 呈现和英文 Agent 指令均为相对路径静态模块，兼容 GitHub Pages 项目子路径；Vitest 验证选择状态与制作契约在两种语言下的一致性。

插画风格差异化复用 React、Remotion、原生 SVG/HTML 和 Vitest，不新增依赖。有机曲面与阶梯边框按固定几何绘制；连续入场与像素显现由镜头帧数确定，完成后静止阅读。各风格文字区域和连线端点由共享 TypeScript 函数定义，预检与实际渲染共同验证。

本地风格与镜头配方库使用原生 HTML/CSS/ES modules 与 Node.js 静态文件服务，不新增依赖。构建时从既有 catalog 输出 JSON 和公开媒体；Remotion 复用同一打包生成配方样片。三个独立 HTML 页面使用相对链接、共享 CSS 与 ES module，支持 GitHub Pages 子路径。浏览器存储保存风格、镜头选择和样片播放位置，不要求填写文档路径；禁用存储时 URL 参数仅携带公开选择。导出逻辑与 DOM 分离，Vitest 覆盖兼容性、制作路由、公开TTS元数据与媒体请求。

公开页面使用 GitHub Pages + Actions 静态 artifact 发布，生成产物不提交到 Git。独立工作流固定 Ubuntu 24.04 / Node.js 24，安装 FFmpeg、Noto CJK 和 Liberation 字体；预览以输入指纹缓存，发布构建检查全部图片与动画完整性。没有增加项目 npm 依赖或运行时后台。

- Node.js 24+（推荐 Node.js 24 LTS）、TypeScript、React 和 Remotion 负责本地确定性画面渲染；CI 与 Pages 工作流统一使用 Node.js 24。
- Zod 定义并导出 JSON Schema；Vitest 运行分镜契约测试；ESLint 与 TypeScript 检查代码。
- FFmpeg/ffprobe 用于媒体检查、抽帧和音频测量。
- Remotion 的确定性逐帧计算用于入场与转场；FFmpeg `silencedetect` 用于有声成片的片尾检查。
- Style Pack 是项目内 JSON 配置；2.3 语义构图使用现有运行时，不引入新渲染服务或依赖。

核心验证命令见 `AGENTS.md` 和 `package.json`。新增语义画面可运行 `npm run preview:semantic -- --output <new-directory>` 检查全部 Style Pack。

没有新增运行时服务。Vitest 固定为 4.1.12；Zod 固定为 4.6.6，并通过 `overrides.zod: "$zod"` 同步 Remotion 的传递依赖，修复 GHSA-mrhx-c7xc-m3w5 的内存耗尽漏洞。Remotion 升级后需重新核对其 Zod 约束再决定是否移除覆盖。语音缓存使用 Node.js 文件与 SHA-256，真实时长来自现有 ffprobe。字幕精确时间暂采用人工 cue，不内置强制对齐模型。


2.4继续使用现有React/Remotion/Zod/tsx；shot与video-template为仓库内JSON，不增加运行时依赖或加载任意代码。`init:project --style ... --shots ...` 通过既有tsx读取类型契约并保存用户的配方集合，`list:shots` 查询实际兼容能力，`validate:shots` 与 `test:shots` 覆盖新注册能力。生产锁使用Node.js原生SHA-256与文件快照。

清单增量沿用现有依赖；新标题、矩阵和层级组件使用 DOM/SVG 与纯帧函数，不复制上游 `_fixtures`、假UI、私有页面或媒体；48项台账为本地 JSON。宿主动作使用单独严格契约并绑定 SHA-256 生产指纹。

P1扩展仍不添加依赖：浏览器 `document.fonts.ready` 与DOM测量标题基线/最长词；Remotion纯帧函数驱动滚轮、翻面和换章；SVG互补裁切不复制场景DOM。宿主动作、换章与场景各有独立JSON Schema和SHA-256锁。

本轮镜头动效重做复用Remotion内置Easing/spring，不新增依赖。每帧只从frame、beat与纯几何计算状态；字体测量仍经document.fonts.ready及delayRender绑定。浏览库使用原生video、IntersectionObserver与prefers-reduced-motion，继续输出相对路径静态站点。

当前镜头视觉继续使用现有DOM/CSS/SVG：白色/冷灰/石墨画布、细网格、柔和阴影、透视卡片与纯帧运动；强调色与字体由现有Style Pack提供，无新增依赖、远程字体或图片素材。独立的历史1.1渲染快照保持精确版本解析；Vitest覆盖深浅背景、正文与字幕对比度、字幕跨镜切换和历史兼容。

制作向导仍使用原生radio/select/details和既有ES module，无新增依赖或生产API。公开TTS元数据在build-library阶段从已校验样例提取，浏览器仅保存公开选项；测试覆盖五预设、外部旁白、静音底片、先审分镜、过期选项与元数据字段白名单。

TTS 配置使用既有 Zod 与导出的 JSON Schema，不新增服务商 SDK；Node.js fetch 继续只访问官方 HTTPS 主机。试听复用适配器与 ffprobe，最终采样率由既有 FFmpeg 混音设置处理。回归测试使用模拟 HTTP 响应和本地音频，真实账号、音色权限与听感需要显式在线试听。

MiniMax 复用 Node.js fetch 和 Buffer hex 解码，接入同步 HTTP JSON 响应，不增加 SDK 或流式基础设施。参数范围与模型限制在 Zod／JSON Schema 中声明；模拟响应覆盖业务错误与损坏音频，MP3/WAV 经既有 FFmpeg／ffprobe 验证。

P2 继续使用现有 React / Remotion / Zod；SVG 滤镜与确定性闭式粒子不引入新运行时依赖。

六套风格差异化仍使用现有React/Remotion、CSS与SVG，不增加依赖或远程字体。中文标题分别显式选择宋体、楷体及无衬线字体栈，使用已安装的系统字体和Noto回退；未打包字体，不保证不同系统的字形完全一致。标题采用平衡换行，渲染与预检共享字体适配及槽位尺寸。

## 横屏风格与镜头自由组合

跨风格镜头继续使用现有静态 renderer、Zod 校验及 Remotion，不新增依赖。公开样片生成覆盖当前catalog声明的风格与画幅组合，构建复制对应媒体并检验完整性。深色原生画布依据背景亮度确定文字颜色。

独立字体选择使用浏览器原生 FontFace/FontFaceSet 与现有 Remotion delayRender，不新增运行时依赖。思源黑体／宋体使用官方 CN 可变 WOFF2，霞鹜文楷使用官方 Regular/Medium TTF；得意黑使用官方 WOFF2，小赖字体使用比例版 Regular TTF。清单固定版本和 SHA-256，保留 SIL OFL 1.1。DOM.Iterable 补全 FontFaceSet 的标准集合方法类型。网页字形示例与 renderer 共用项目字体文件，字重映射在清单记录；组合样片由同一正式 composition 生成。

镜头自动/手动入口沿用原生radio与ES module，选择方式随既有localStorage/URL保存，无新增依赖或生产API。Agent承担文档语义推荐；Node.js共享预检仅做重复率与标题停留警告，复用现有分镜时间线，不改生产schema或renderer。

## 画面与讲解对应

逐场计划复用 Zod 和现有预检。截图指示使用 Remotion 帧号、归一化坐标和 SVG，跟随取景，不依赖录屏工具或远端脚本。示例旁白采用本地生成的外部音轨，复用现有 FFmpeg、字幕和音画检查流程。

## 项目配色

继续使用 TypeScript/Zod、Node.js 原生文件与 SHA-256、既有 FFmpeg/ffprobe、原生页面控件，无新增依赖、服务或环境配置。Agent 处理素材语义，sample:palette 对显式区域输出像素候选；palette 1.1 保存完整颜色角色与采样／推导证据，固定区域候选由本地 FFmpeg 重采样核对；纯函数采用来源色并调整前景对比度。新初始化启用 source-roles-v1，旧 1.0 保持原行为。palette/usage/colorMode 为显式可选契约，历史输入缺字段不迁移。截图采集由 Agent 的可用浏览器执行，不成为 renderer 的网络依赖。

## 横竖屏镜头扩充（2026-10-09）

新增 type-and-filter、ai-stream-response、unit-dot-regroup；六套风格、16:9和9:16共用严格内容契约与独立画幅布局。该次接入后为40个横屏场景、4个竖屏场景；当前能力以catalog为准；原专用配方不自动扩展画幅。搜索结果、任务状态与点阵总数均由输入给定，预检拒绝不一致数据和错误时序。公开库按风格×画幅读取实际样片，旧画幅/版本不迁移，不新增依赖；竖屏素材配色仍保持原限制。范围、验收与验证见[接入记录](references/shot-expansion-20261009.md)。

## 内容布局验证

复用React/Remotion、Chromium的DOM Range、Canvas字体墨迹测量及现有Vitest；不新增依赖。共享TypeScript布局函数提供确定性区域和节点边界，渲染器在同帧加载字体和图片后记录布局证据，Node端在候选发布和QA时校验。回归入口 `npm run test:content-layout`，完整矩阵使用 `--all`；见[布局契约](references/content-layout.md)。

## 白板绘制

三个基础白板镜头复用 React、Remotion 与原生 SVG/HTML：固定种子折线路径、归一化 stroke-dashoffset 和基于帧的笔尖插值，使用受控字体加载后的横向文字揭示。新的开放白板另外使用 Rough.js 4.6.6，移植上游的双线、填充、逐行文字与铅笔绘制方法；均未实现字形笔顺，不安装系统字体或执行上游场景脚本。方法来源固定于 simon-skills 提交 `3ad0a25127c17da48a0e869c9efbf4136c40848b`，各镜头 provenance 记录改编或独立实现范围。

## 插画讲解素材

三套主风格提供 `illustration.json`；`illustration-plan.json` 经严格 schema 与本地路径检查生成提示词，Agent 调用原生 imagegen，检查结果后由 `register:illustration` 复制透明 PNG 并登记风格、计划、提示词与字节指纹。渲染时只读取本地素材；截图输入拒绝生成策略。历史六个 illustrated-* 静态 renderer 共享槽位几何与预检，字体沿用既有受控清单。未新增外部服务或密钥配置，原六套保留兼容。

## Whiteboard 视觉基准修正

以用户提供的上游 sample-preview.gif 为基准，whiteboard-board 提供开放白板的明确元素几何、实际选定字体的逐行擦出、贴纸擦出、Rough.js 双线分段／填充及同步铅笔。移植代码保留 trustfuture MIT 声明，新增固定 roughjs 4.6.6；不引入上游 TTS 或可执行场景脚本。FrameLoom 的分镜、字体、素材、生产锁与审核仍为唯一生产入口。Flat 的有机情境舞台和像素讲解笔记的阶梯模块使用各自布局，文字预检与 renderer 共享该布局。

两种插画媒介不增加依赖：原生 imagegen 生成独立 PNG 主体，Remotion 用帧数确定平滑漫画或像素素材按块显现；SVG clipPath 以确定性的方块序列揭示图片，关系使用直角折线，文字保留正常字体。

## 语音时间与增量渲染

产物空间管理复用 Node.js 原生文件操作、流式 SHA-256 与 FFmpeg JPEG 4:4:4；不增加依赖。审片索引记录实际帧号、共享图片、媒体摘要和字节预算；修订快照按当前 run 选择产物，避免复制历史输出和可重建逐帧图。见[空间管理](references/artifact-storage.md)。

复用 Zod、Node crypto、ffprobe / FFmpeg 与 Remotion 4.0.522 的 frameRange / WAV 输出，不新增依赖。豆包 v3 可保留 sentence.words 的秒级时间戳；是否请求时间戳继续由用户的 requestBody 设置决定。分场缓存保存 H.264 静音画面，整片音频只编码一次 AAC。契约与限制见 [生产说明](references/speech-driven-production.md)。

## 品牌标识

复用 Zod、Node 文件和字节摘要、ffprobe / FFmpeg、本地 Remotion 图层与浏览器字体测量，不新增依赖。原生 SVG 绘制星形和下划线；品牌名继承项目字体，Logo 使用本地 PNG。


## 文案优先风格接入

文案优先风格继续使用现有 Remotion、React、Zod、本地字体与 PNG，不增加依赖。批注绑定文字短语，排印阶段绑定 focus beat，renderer 与预检共用几何。

## 机制图解与产品实演

沿用 Remotion、React、Zod、原生 SVG/DOM 和已固定字体，不新增依赖。机制的关系线绑定内容端点；产品取景使用本地图片真实尺寸、归一化 crop 与受控 focus。用途入口为现有静态配方库的纯展示模块，不引入在线编辑、上传、云渲染或用户数据库。

### 编辑讲解增量

继续使用现有 Zod、React、Remotion 与受控字体，无新增依赖。HTML承载来源分栏文字，SVG从原始数值绘制条形图，同组数据通过显式focus重标尺；不执行文档中的代码或远程内容。

## 图像主导样片

沿用 Remotion、HTML 文字、Img 与 SVG 矢量标记，不新增依赖。原生 imagegen 生成的本地 PNG 与旁白分离；透明主体和完整场景通过版本化规范校验，FFmpeg 与现有布局测量验证正式输出。
