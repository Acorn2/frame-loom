# 三条短片，三种讲解任务

点击画面看完整样片。三条片子均为 1080p、30 fps，保留中文字幕，无音轨。每个目录包含原始材料说明、逐场计划、可读讲稿、素材清单和可渲染分镜。 [制作方法](../../references/visual-stories.md) · [有声白板案例](../nature-museum-case/README.md)

## 搜到零条视频，还能找到原片吗？

[![在国家分类找到条目，再查看资料来源](search/preview.gif)](search/preview.mp4)

约 36 秒。只记得一个国名，先查视频，再从国家档案找到出处。在同一张结果图上依次标出「视频 0 条」「国家 1 条」和国名，点击后转到真实档案截图。截图反映采集时的产品状态。演示只到原视频入口，不包含第三方视频片段。

[来源](search/source.md) · [逐场审阅](search/scene-review.md) · [镜头安排](search/shot-map.md) · [分镜](search/storyboard.json) · [截图登记](search/asset-manifest.json)

## 毛毛虫的翅膀从哪儿来？

[![观察卵、幼虫、蛹和成蝶](butterfly/preview.gif)](butterfly/preview.mp4)

约 42 秒。先把两个外形完全不同的阶段放在一起，再回到叶片上寻找起点。复用[自然博物馆案例的四张原创 AI 插画](../nature-museum-case/ASSET-NOTICE.md)。中间四场使用另绘的分层矢量图集，呈现叶片摆动、幼虫体节起伏、蛹悬摆和双翼开合。结尾让成蝶缩回右侧，与原来的卵、幼虫和蛹插画组成一行。复现时无需再次生图。

[来源](butterfly/source.md) · [逐场审阅](butterfly/scene-review.md) · [镜头安排](butterfly/shot-map.md) · [分镜](butterfly/storyboard.json) · [插画登记](butterfly/asset-manifest.json)

## 两倍高，只差十？

[![保持柱顶数值，移动纵轴起点](scale/preview.gif)](scale/preview.mp4)

约 39 秒。演示数据取 90 和 100。柱顶数字飞入算式，纵轴起点从 80 回到 0，两张图并排对照。零起点的两根柱子逐行变成点，额外的一行对应新增的 10 个单位，最后用 90 个原有单位解释 11.1% 的增幅。

[计算过程](scale/source.md) · [逐场审阅](scale/scene-review.md) · [镜头安排](scale/shot-map.md) · [分镜](scale/storyboard.json)

## 用自己的材料试一次

按[安装指南](../../references/installation.md)准备好环境后，在仓库根目录运行。可以把两处 `search` 换成 `butterfly` 或 `scale`，再次渲染时请更换输出文件名。

```bash
npm run render:storyboard -- examples/visual-stories/search/storyboard.json .tmp/search.mp4 --mode fast
```

该命令读取本地素材和完整分镜，生成带审片标记的静音预览。上面的展示视频由本地配音样片移除音轨得到，保留了与配音同步的短句字幕。两者的字幕时序和审片标记会有差异。

向 Agent 提交自己的材料时，可直接这样说。

> 使用 frame-loom Skill，参考 examples/visual-stories/search 的做法，拿我附上的操作前、操作后截图做一条横屏静音预览。先交代用户想做什么，把指针移到实际按钮，最后让我看到操作结果。缺截图就告诉我少了哪一步。

有声版需要另备有使用权的旁白。示例的 `audio-config.json` 只记录本地审听配置，`audio.local/` 不随仓库分发。更换音轨后请更新来源、许可和路径，按新录音核对 `captions.srt` 和分镜时长，按[使用指南](../../references/usage-guide.md)重新执行音画检查。公开展示前仍需完整播放复核及素材授权核对。
