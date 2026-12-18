# 九套风格的完整样片

下表链接到配方库风格卡实际播放的静音视频。全部使用 1920×1080、30 fps。时间从各自的片头算起，方便直接跳到动作发生的位置。

| 风格 | 时长 | 建议观看位置 |
| --- | ---: | --- |
| [手绘白板](../template-families/previews/whiteboard-original.mp4) | 18 秒 | 00:06 看笔尖从文字移到箭头，再落到下一行。 |
| [批注图解](../illustration-directions/previews/annotated.mp4) | 30 秒 | 00:06 看叶缘和叶脉如何依次被圈出，引线接到解释。 |
| [情境叙事](../illustration-directions/previews/narrative.mp4) | 30 秒 | 00:11 从人物观察切到桌面，拉开取景范围，让两片叶子同框。 |
| [墨白杂志](../scenario-directions/previews/editorial.mp4) | 40 秒 | 00:18 左图拆成点阵，右图圈出纵轴起点。再看起点移到零时，两根柱子的比例如何变化。 |
| [机制图解](../scenario-directions/previews/mechanism.mp4) | 40 秒 | 00:08 顺着连线读到返工步骤，再看反馈回到哪一站。 |
| [产品实演](../scenario-directions/previews/product.mp4) | 40 秒 | 00:08 指针先定位按钮，再把这块界面放大。画面来自已登记的真实截图。 |
| [暗场信号](previews/signal.mp4) | 21.8 秒 | 00:10 翻找通知，停在周五，再用滚动数字说明时间变化。[虚构故事](signal/source.md) |
| [瑞士蓝](previews/archive-grid.mp4) | 28.2 秒 | 00:16 对照两个周六的记录，框出相差的两人。80、40、78 均为[示例数据](archive-grid/source.md)。 |
| [手绘便签](previews/scatterbrain.mp4) | 23.7 秒 | 00:09 看三张纸条依次贴上，记录一天中的光斑位置。[观察故事](scatterbrain/source.md) |

## 复现

在仓库根目录运行。默认只在独立目录生成候选，终端打印路径。每套都有编排后的 `storyboard.json`、逐场动作记录 `decisions.json` 和 `output/review/qa-report.json`。

```bash
npm run preview:style-motion
npm run preview:style-motion -- --checks
```

第一条使用[公开样片的原始分镜](samples.mjs)。[样片编排](compose.mjs)指定本例的图表读法和截图目标，再调用生产用的[动作编排器](../../references/motion-planning.md)。重新制作自己的内容时，须按材料选镜、核对截图坐标和数值含义。公开样片使用示例品牌，保留原素材，不用联网生成图片。

第二条为每套风格生成另一条完整回归片。白板使用带 MIT 署名的历史参照，仅用于内部对照。两套插画回归共用蝴蝶素材和主要构图，用于检查切换风格后标注和取景是否正确。图文动效回归覆盖数据、产品和跨风格复用。切换风格不会自动重绘图片或改写故事。

确认要更新本地风格库时运行 `npm run preview:style-motion -- --force`。九条候选全部通过自动 QA 后，脚本核对生产锁、视频字节和公开输入，更新视频、同源封面及风格卡。回归模式禁止覆盖。再运行 `npm run library` 查看，配方缩略样片和字体组合另见[配方库说明](../../library/README.md)。这些样片用于选型，自动检查不能代替交付前的完整人工审片。
