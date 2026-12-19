# 制作设置录屏示例

这段 27 秒静音样片演示如何生成供后期剪辑的制作指令。开头和结尾由 `product-showcase` 对真实截图做取景动画，中间的 `semantic-default` 使用原速录屏，从 0.6 秒开始播放 15 秒。网页展示生成指令的过程，实际制作由本地 Agent 完成。

## 素材来源

截图和录屏来自本仓库的 [制作设置页](../../../library/selection.html)（MIT）。使用全新 Chrome 会话，在 1100 × 760 视口打开 `selection.html?style=studio-frame&lang=zh`。选择「仅画面，供后期剪辑」，展开「制作前的确认」，勾选先确认讲稿和分镜，最后打开完整指令。蓝圈跟随真实鼠标事件。录屏截取右侧操作区（左上角 368, 80，大小 704 × 584），两张截图保留整个视口。录屏记录拍摄时的界面，未使用个人项目或外部素材。

## 本地复现

从仓库根目录执行下列命令。重新制作时先在临时目录检查视频与封面，确认后一起更新本目录的公开文件。章节起点与首页按钮保持同步。

```sh
d=examples/scenario-directions/hybrid
out=$(mktemp -d)
npm run render:storyboard -- "$d/storyboard.json" "$out/master.mp4" --mode fast --output-purpose visual-master
npm run inspect:output -- "$out/master.mp4" "$d/storyboard.json"
ffmpeg -i "$out/master.mp4" -vf scale=1280:720 -c:v libx264 -crf 16 -movflags +faststart -an "$out/demo.mp4"
ffmpeg -ss 4 -i "$out/demo.mp4" -frames:v 1 "$out/poster.png"
```

构建只将成片和转换后的封面放进静态站点。录屏源文件、截图及制作配置保留在示例目录。
