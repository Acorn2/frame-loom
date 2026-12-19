# FrameLoom Skill 阶段操作细则

本文承接根目录 [SKILL.md](../SKILL.md) 下沉的详细步骤、参数约定与历史兼容规则；主 Skill 只保留状态机路由、统一 CLI 入口和不可违背红线，Agent 按当前所处阶段按需读取本文对应章节。

在仓库根目录安装依赖后，文中的 `frameloom` 可以替换为 `npm run frameloom --` 或 `npx frameloom`。例如 `npm run frameloom -- plan motion --help` 会列出该命令的参数、示例与指南，不读写项目。仓库外可用 `node /path/to/frame-loom/scripts/frameloom.mjs`。直接调用脚本或 bin 时，相对路径以调用目录为准，初始化默认仍写入 FrameLoom 的 `projects/`，需要在当前目录建项目时加 `--projects-dir ./projects`。

## 1. 首次静音预览标准步骤（First-use visual preview）

当创作者只提供可读的 Markdown 或纯文本文档并要求先看画面效果时，直接推进默认流程，不追问项目 ID、输入模式代号、模板 ID 或 TTS 配置：

1. **读取原文与命名**：确认原文可读并原样保留。根据标题和内容取简短的小写 ASCII 主题 slug（如 `tongliao-zhihu-update`，不包含风格、执行模式或音频模式）。初始化自动生成 `projects/YYYYMMDD-<topic-slug>`（同日重名追加 `-02`、`-03`），不要手动建目录，也不要复旧预览冒充新制作。
2. **默认路由与能力核查**：未指定时默认 `document` + `landscape`。先完成[路线能力检查](production-pipeline.md#route-capability-check)和[选题策划](content-planning.md)，再选风格：
   - 三套 AI 插画主风格（`whiteboard`、`annotated-reasoning`、`editorial-typography`）使用[固定内置流程](primary-style-production.md)，不向用户推荐或开放自选镜头池。
   - 六套图文动效风格默认先读原文，通过 `frameloom plan shots --style <id> --canvas <orientation>` 查询兼容配方，记录来源→主张→画面→配方/理由/素材到 `shot-map.md`，初始化时显式传入 `--shots`。手动限定池严格遵守白名单，不静默增补配方。
3. **初始化与内容编排**：
   - 运行 `frameloom init --slug <topic-slug> --style <id>`（原六套加 `--shots <id,id,...>`，按需加 `--canvas`、`--input-mode`、`--font`、`--color-mode`）。
   - 将原文无改写复制到 `source/source.md`，在 `production-brief.md`、`content-brief.md`、`route-card.md`、`content-gaps.md`、`shot-map.md` 记录依据与边界。
   - 在 `scene-plan.json` 编写逐场计划，对可编辑中文旁白调用 `chinese-native-editor`（`content_type: video_voiceover`、`mode: full`、`style_profile: preserve`），详见[旁白写作与复核](narration-writing.md#调用中文母语编辑器)。
   - 运行 `frameloom plan export <project>` 导出 `script.md` 与 `scene-review.md`，再运行 `frameloom plan review <project>` 核对首尾、原文摘录与推进。
   - 按稳定场景 ID 编写 `storyboard.draft.json`（替换脚手架 20 秒占位时长，保持 `project.status: "draft"`）。
4. **动作编排、单镜预检与整片生产**：
   - 完成必需素材的生成/截图、视觉复查与 `asset-manifest.json` 登记。
   - 对带 `motionPolicy: "style-directed-v1"` 的 2.4 草稿，先跑 `frameloom plan motion <project> --json` 预检，再跑一次 `frameloom plan motion <project> --compose` 生成 `storyboard.json`（不覆盖已有正式分镜，也不把 `motionPolicy` 带入正式分镜）。
   - 以下两步适用于 `fast`。若创作者要求 `review`，先按下节完成分镜批准，单镜和整片均改用 `--mode review`。
   - 运行 `frameloom produce shot projects/<id>/storyboard.json <scene-id> projects/<id>/output/shot-preview.mp4 --mode fast` 检查入场中点、完成态、切镜前帧、2.4 解析事件帧和实际视频。重试使用新文件名。
   - 运行 `frameloom produce projects/<id> --mode fast --audio-mode silent --output-purpose visual-preview`。显式静音预览不使用 `--audio-mode auto`。
   - 检查 `run.json`、QA 报告与 `review-frames.json.pages` 的每一页联系表，解决所有校验与 QA 错误。
5. **交接**：首选给出可直接打开的 `output/preview-silent.mp4` 链接、代表帧、实际时长与简洁 QA 结论，明确标注这是静音审片预览而非成片，保留项目目录供后续接入 TTS 或外部配音。

### 分镜批准与整片复核

下例中的 `projects/demo` 要替换成实际项目路径。分镜审核与整片复核使用两份独立记录。

1. **渲染前的分镜审核，仅限 review 模式。** `plan motion --compose` 生成的正式分镜初始状态为 `generated`。向创作者展示讲稿、分镜、时序和预留区域，收到明确确认后，将 `storyboard.json` 的 `project.status` 改为 `reviewed` 或 `approved`。在 `projects/demo/storyboard-review.json` 中如实记录非空的 `reviewer` 和 `notes` 字符串。执行 `frameloom deliver approve-storyboard projects/demo projects/demo/storyboard-review.json` 生成 `storyboard-approval.json`。输入变化后重新核对并取得确认，不能沿用失效指纹。
2. **生产与待审导出。** 按已选用途和音频来源运行 `produce`。检查 `run.json` 确认生产与 QA 均已完成。`visual-preview` 只交静音预览，到此停止。底片或有声候选可用 `frameloom deliver projects/demo` 导出待审包，运行 `frameloom review player projects/demo` 并验证 `/session` 后分享审片链接。
3. **创建空白复核记录。** 执行 `frameloom review prepare projects/demo projects/demo/output/manual-review.json`。输出必须是项目内的新文件。保留自动写入的输入和输出指纹，所有检查项初始为 `false`。完整播放当前版本后按实填写复核人、意见及检查项。输入或候选变化后，重新生产与 QA，使用新文件名重新复核。
4. **仅在全部实测合格后按用途执行一条批准命令。** 底片使用 `frameloom deliver approve-master projects/demo projects/demo/output/manual-review.json`，核对 `deliveryStatus` 为 `visual-handoff-ready`。有声视频使用 `frameloom deliver approve-video projects/demo projects/demo/output/manual-review.json`，核对为 `release-ready`。再运行 `frameloom deliver projects/demo`，交接本次导出的文件。详见[生产与交付检查](production-pipeline.md#stage-08--qa-and-delivery)。

## 2. 跨会话接手、文档检查点、系列与时码返工

- **接手项目**：先运行 `frameloom status <project-dir>`，报告当前阶段、关键文件与下一步负责人。检查或测试请求对真实生产目录保持只读，改代码/试验放在隔离临时夹具。
- **文档阶段检查点**：若当前任务只交付大纲、讲稿或镜头表，接单时运行 `frameloom review checkpoint <project> prepare <document> "<goal>"`；核对完成后用 `review` 动作锁定确切字节交接给创作者。检查点不构成审批或下一阶段授权。
- **系列制作**：运行 `frameloom init --slug <episode> --series <series.json> --output-purpose <purpose>`，沿用当期锁定的角色素材、字体、风格、品牌、画法与固定片尾，在 `scene-plan.json` 固定片尾之前编写本期内容。详见[基于系列新建一期](usage-guide.md#基于系列新建一期)。
- **时码反馈与局部返工**：
  1. 启动 `frameloom review player <project>`，验证 `/session` 可用后分享回环链接。对话中收到的反馈通过 `review-player.mjs` 的 `/session` 与 `/feedback` 接口绑定当前已检版本。
  2. 修改前先运行 `frameloom review archive <project> <revision-id>` 紧凑归档当前版本（禁止递归复制 `output/`、缓存或历史归档）。
  3. 若采用逐场计划，更新 `scene-plan.json` 并重新运行 `frameloom plan export <project>`。同步正式分镜及受影响的音频、字幕，review 模式在预览前重新取得分镜批准。没有原版快照的历史反馈使用 `npm run review:revision -- <project> <feedback-id> [replacement-scene-id]`，详见[时码返工说明](usage-guide.md)。
  4. 运行 `frameloom review preview <project> <feedback-id> [replacement-scene-id]`，向创作者交付修改镜头预览以及后续时码与字幕变化说明（`downstream timecode and subtitle changes`）。
  5. 等创作者在播放器确认每一条最新局部预览后，再沿原生产路线重生成并 QA 整片。

## 3. 配方库交接、字体、配色与 AI 插画细则

- **配方库交接**：在线配方库导出的中英文指令是精简任务与显式选项，不豁免任何来源、素材、时序、校验或审核要求。遵循 `style-directed-v1` 草稿编排，不要求创作者逐个选择单个动效。
- **字体独立性**：已注册 5 套字体（`source-han-sans-sc`、`source-han-serif-sc`、`lxgw-wenkai`、`smiley-sans`、`xiaolai`），见 [fonts/font-index.json](../fonts/font-index.json)。更改风格时保留创作者显式字体；缺失或指纹不符必须报错，禁止回退系统字体；换字体使生产与审核指纹失效。
- **配色优先级**：主体产品截图配色优先于风格默认色。初始化用 `--color-mode auto|style|source`，启用 `palettePolicy: source-roles-v1` 与 `palette 1.1` 八角色证据（背景、正文、强调色必须来自原图像素采样，其余角色采样或有理由推导），详见[项目配色](project-palette.md)。
- **白板与历史插画兼容**：
  - 手绘白板推荐 `--style whiteboard --font xiaolai`，默认使用[开放白板](../shots/whiteboard-board/recipe.md)：每项先 `trace` 轮廓后 `reveal` 文字，两端可读后再 `draw`，单笔动作不重叠；文字为横向揭示，不声明汉字笔顺。公共样片使用 `examples/whiteboard-original/`，`examples/whiteboard-reference/` 仅作上游对照回归。
  - `annotated-reasoning` 与 `editorial-typography` 新项目使用 `annotated-image` / `scene-narrative`（见[图像主导方向](image-led-directions.md)）；旧 `annotated-manuscript` / `editorial-flow` 沿用[文字主导规范](text-led-production.md)与 8% 辅助插画上限。
  - 已隐藏的 `flat-explainer` 与 `paper-collage` 保留既有兼容能力，详见[历史插画风格兼容](illustrated-production.md#历史插画风格兼容)。
- **混合视频素材（`layer.type: "video"`）**：
  - 2.3/2.4 语义 `media` 镜头支持本地 `.mp4` / `.mov` / `.webm` 片段，需在 `asset-manifest.json` 登记为 `type: "video"` 并说明来源与许可。
  - 支持 `trimStartSec`、`trimEndSec`、`playbackRate`、`muted`（默认 `true`）与 `fit`；`validate:assets` 通过 `ffprobe` 校验视频流与裁剪时长覆盖镜头时长。不与静态图 `mediaFocus` 混用。

## 4. 节奏估算、字幕规范与产物存储

- **静音预览阅读时长估算**：中文每字计 1 单位，非空白拉丁字母与数字计 0.5 单位；初始时长约 `units / 5 + 1` 秒（标题与图解共享窗口取较大值，不再额外叠加长尾停留）。首个主体尽早入场，后续主体间隔约 1–2.5 秒。
- **底部旁白字幕规范**：所有模板均直接显示在画布上，无底板/胶囊，使用 `captionInk`。按短句单行切分，首尾去掉停顿标点（逗号、句号、顿号、分号、冒号），保留句内分句标点与句末问号/感叹号；仅处理显示与导出字幕，不改 `scene.narration` 或 TTS 文本。TTS 镜头旁白结束后 0.5 秒内切入下一场；需要更长视觉停留拆成独立镜头。
- **声音与时间线**：`in-project-video` 必须含真实旁白，纯配乐/音效不满足交付条件；`mock` 仅限测试不可批准。使用 `frameloom produce voiceover <project> --plan-timing <new-storyboard.json>` 生成不覆盖原稿的实测时间提案，估算结果不得标为供应商实测。有声片尾检查 QA 的 `checks.audioTail`。
- **空间与存储门禁**：审片包采用原分辨率 4:4:4 JPEG 并共享同帧，单包上限 128 MiB；项目体积达到 256 MiB 提示时运行 `frameloom review storage <project> --duplicates --json` 只读审计，未经授权不得删除历史归档或付费音频。详见[产物存储](artifact-storage.md)与[安全边界](../SECURITY.md#本地产物与资源保护)。

## 5. 统一 CLI 与底层 `npm run` 对照表

所有历史 `npm run` 脚本保持完全兼容；日常推荐优先使用 `frameloom` 统一入口（可通过 `npm run frameloom -- <command>` 或 `npx frameloom <command>` 调用）：

| 场景 | 统一 CLI 命令 | 对应底层 `npm run` 脚本 |
| --- | --- | --- |
| 查询项目状态 | `frameloom status <project>` | `workflow:status` |
| 初始化项目 / 系列期数 | `frameloom init [options]` | `init:project` |
| 导出讲稿与审阅表 | `frameloom plan export <project>` | `export:scene-plan` |
| 选题与内容复核 | `frameloom plan review <project>` | `review:content` |
| 风格动作编排 / 预览 | `frameloom plan motion <project> [--json\|--compose]` | `plan:motion` |
| 查询镜头 / 风格 / 模板 / TTS | `frameloom plan shots\|styles\|templates\|tts` | `list:shots` / `list:styles` / `list:video-templates` / `list:tts-profiles` |
| 执行生产管线 | `frameloom produce <project> [options]` | `produce` |
| 渲染代表镜头预览 | `frameloom produce shot <board> <scene> <out>` | `preview:shot` |
| 导出先录音讲稿包 | `frameloom produce script-handoff <project>` | `prepare:script-handoff` |
| 合成 TTS 或时间提案 | `frameloom produce voiceover <project> [options]` | `synthesize:voiceover` |
| 校验分镜 / 素材 | `frameloom produce validate\|assets <board>` | `validate:storyboard` / `validate:assets` |
| 打开本机审片播放器 | `frameloom review player <project>` | `review:player` |
| 渲染局部修改预览 | `frameloom review preview <project> <fid> [scene]` | `review:preview` |
| 手机尺寸审片采样 | `frameloom review mobile <project>` | `review:mobile` |
| 创建未勾选人工复核记录 | `frameloom review prepare <project> <new-review.json>` | `prepare:review` |
| 文档检查点 / 紧凑归档 / 审计 | `frameloom review checkpoint\|archive\|storage` | `workflow:checkpoint` / `archive:revision` / `inspect:storage` |
| 导出按单交付包 | `frameloom deliver <project>` | `export:delivery` |
| 记录分镜批准 | `frameloom deliver approve-storyboard <project> <review.json>` | `approve:storyboard` |
| 确认画面底片可交后期 | `frameloom deliver approve-master <project> <manual-review.json>` | `approve:visual-handoff` |
| 确认有声成片可交付 | `frameloom deliver approve-video <project> <manual-review.json>` | `approve:delivery` |
