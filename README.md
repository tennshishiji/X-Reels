# X Reels — Safari 兼容存档版

这是 [BenLi.ybl 的 X Reels 用户脚本](https://greasyfork.org/en/scripts/600242-x-reels-tiktok-style-video-feed-for-x-twitter) 的个人存档版本，并记录了 Safari + Userscripts 的兼容修复。

## Safari 兼容修复

在 Safari 的 Userscripts 扩展中，原脚本会因找不到 GM_addStyle 而报错，导致 Reel 入口无法显示。本版本增加了兼容实现，用页面中的 style 元素加载样式。修复后，X 左侧出现了 **Reel** 入口。

已验证环境：Safari 27.2、Userscripts 4.8.6、macOS 15.8.3。

## 文件

- X Reels — TikTok-style video feed for X (Twitter).user.js：修复后的用户脚本。

使用前需要在 Safari 中安装并启用 Userscripts 扩展。

## 致谢与许可

原脚本作者：**BenLi.ybl**。原脚本标注为 **MIT** 许可；此存档保留原作者署名和脚本内的许可信息。

- 原脚本与作者反馈入口：[GreasyFork 页面](https://greasyfork.org/en/scripts/600242-x-reels-tiktok-style-video-feed-for-x-twitter)
