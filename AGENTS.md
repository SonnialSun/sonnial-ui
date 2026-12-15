# Sonnial UI 布局

- 生成新页面前阅读 layout.html 的「标题与间距」和「通栏与自适应分列」。复用 ui-page-heading、ui-flow、ui-section 和 ui-subsection。
- 二级标题后只用一个 ui-subsection-content 容器。需要同时展示辅助说明和内容时，容器加 ui-stack，说明在前、内容在后。
- 目录自己的 CSS 负责排列示例。标题和分组的间距由 ui.css 提供，禁止用目录选择器或内联样式重设这些间距。
- 面板搜索等表单使用 ui-field。卡片标题和副标题放在 ui-card-header，标题组与正文放在 ui-card-body，使用公共的字号和间距。
- 卡片集合用 ui-card-grid，内容较宽的卡片加 ui-card-grid--media。桌面至少留两列，单个条目也只占一格。普通非卡片条目用 ui-grid 及其 compact、wide 变体。
- 改动布局后，在 Chromium 用 1280、390 和 320 px 核对实际距离，再运行 tests/layout.cjs。脚本需安装 Playwright，并指向当前静态预览地址。

- 目录示例照片从 https://unsplash.com/t/nature 选取。只使用照片原页明确标示适用免费 Unsplash License 的图片，保存经压缩的本地副本，并在示例页记录摄影师、原图链接和许可。
