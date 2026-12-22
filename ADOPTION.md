# Sonnial UI 首批产品接入清单

本清单适用于首个发布候选。组件库使用原生 HTML、CSS 和按需加载的脚本。接入时在组件所在根元素加 `shared-ui`，将 `ui.css` 和所需资源复制到产品静态资源目录，并记录来源提交及校验值。图标需要保留 `icons.svg` 的符号名和引用路径。

## 首批候选

| 组件 | 必需文件 | 接入约定和验收 |
| --- | --- | --- |
| 色彩、字体、间距、标题与阅读宽度 | `ui.css` | 使用 `shared-ui` 与标准标题类，测量桌面和窄屏的文字、间距和溢出。 |
| 图标、普通按钮、图文按钮和图标按钮 | `ui.css`，使用图标时加 `icons.svg` | 用原生按钮或链接，图标按钮提供可访问名称。验证默认、悬停、聚焦、按下和禁用状态。 |
| 页内快速跳转 | `ui.css`、`ui-section-jump.js` | 使用标准单选卡和稳定分组 ID，见下方接入示例。 |
| 输入框、下拉框、筛选项和选项控件 | `ui.css` | 原生控件保留标签、键盘操作和错误反馈。产品负责查询、选中状态和数据。 |
| 标签、计数、表格容器和普通说明 | `ui.css` | 使用约定类和状态，产品负责数值、语义和表格内容。表格容器自行滚动。 |
| 普通面板及内部分区、卡片容器和图片布局 | `ui.css` | 按布局规范处理标题、水平留白和网格。卡片提供真实的链接或按钮时，由产品绑定动作。 |
| 行内无底色按钮 | `ui-button ui-button--text`，搭配图标，使用 `ui-button--with-icon` | 左右内边距 0，使用标准图标框与正文对齐；仅默认、悬停、焦点、禁用四态；键盘焦点为 1 px 深色下划线。按钮只表达操作，收藏等业务状态由图标或文字表达。操作组使用 `ui-inline-actions`，保留正常间距。 |
| 可伸展面板 | `ui.css`、`ui-panel.js` | 触发器有 `aria-controls` 和初始 `aria-expanded`，面板正文标记 `ui-panel-body`。验证按钮与正文显隐同步。 |
| 居中及响应式对话框 | `ui.css`、`ui-dialog.js` | 触发器用 `data-ui-dialog` 指向原生 `dialog`。验证打开、关闭、Escape、初始焦点与返回入口。产品也可保留自己的原生打开机制。 |

| 图文单选和范围滑块 | `ui.css`，范围滑块加 `ui-range.js` | 图文单选使用 `ui-choice ui-choice--tile` 和原生 radio。选项容器用 `ui-choice-grid`，按实际可用宽度换列。范围滑块使用有标签的原生 range 加 `ui-range`。如果代码直接赋值，更新后调用 `syncUiRange(input)`。 |
| 设置摘要和左右对话消息 | `ui.css` | 摘要用 `ui-settings-summary`；消息用 `ui-message-list`、`ui-message`、`ui-message-body`，右侧加 `data-align="end"`，当前消息用 `aria-current="true"`。 |

## 需产品接管的交互

`catalog.js`、`catalog.css` 和各目录页面仅提供示例。移动端导航生成、页内选项卡、搜索清除、定位、收藏和数据翻页由产品实现。后续可在多个产品的契约一致后提取为独立模块。

`ui-card-stack.js` 提供手势和动画。需要保留点击手势中的发音权限时，用 `dismissCardStack(stack, direction, update)` 同步切换内容。卡片顺序、翻页状态及读音由产品接管。包含地图、地理数据、真实记录和发音的完整页面是接入样板。

## 三个并行试点

| 产品 | 首批接入点 | 验收动作 |
| --- | --- | --- |
| 健康管理 | 真实查看器的全局搜索 | 保留输入法、实时搜索、Escape 清除和返回焦点。使用合成 API 响应。 |
| 旅行规划与记录 | 历史行程的筛选及卡片 | 验证筛选时间、按钮选中状态和结果同步。使用合成行程。 |
| 日语练习 | 全局设置入口和对话框 | 验证打开、关闭、Escape、桌面抽屉和手机弹窗。语言和发音设置仍由小游戏自己的脚本维护。 |

## 固定候选和发布

`sh scripts/package-candidate.sh <Git 提交或标签> <输出目录>` 将产品文件打成 ZIP，文件名包含完整提交号，旁边生成 SHA-256 校验文件。目录样例和产品数据不进包。

候选阶段先跑 `tests/layout.cjs` 和 `tests/materials.cjs`，再在三个真实产品的隔离环境里检查桌面、手机和键盘操作。生产升级前检查各产品的支持浏览器，并在 iPhone Safari 对触控与原生弹窗做实测。记录产品版本、组件来源提交和验收结果。正式发布后，产品通过修改锁定的版本来升级，GitHub Pages 继续提供实时预览。

## 页内快速跳转

适用于使用标准页面框架、各组按顺序连续展示的长页。先确定用户需要在什么内容之间往返。若分组太多，先合并相近主题，或拆成主菜单中的独立页面。互斥视图用选项卡，查找结果用筛选项。时间轴等带独立滚动区和业务联动的控件，保留自己的局部定位逻辑。

在页面中加载 `ui.css` 和带 `defer` 的 `ui-section-jump.js`。下面的结构放入 `ui-page-shell`。每个选项的 `value` 对应正文分组或组首标题的唯一 ID，按阅读顺序排列，同组共用独立的 radio 名称。多个连续章节可合并在同一个带 ID 的 `ui-section ui-flow` 容器中。保留原有子标题 ID 以兼容收藏链接。

```html
<main class="ui-page-content">
  <header class="ui-page-heading">
    <div class="ui-stack">
      <h1 class="ui-page-title">阅读资料</h1>
      <div class="ui-section-jump" role="radiogroup" aria-label="跳转到资料分组">
        <label class="ui-choice"><input type="radio" name="reading-jump" value="articles" checked><span>文章</span></label>
        <label class="ui-choice"><input type="radio" name="reading-jump" value="notes"><span>笔记</span></label>
      </div>
    </div>
  </header>
  <div class="ui-page-body">
    <div class="ui-flow">
      <section class="ui-section" id="articles">
        <h2 class="ui-section-title">文章</h2>
        <div class="ui-section-content">文章列表</div>
      </section>
      <section class="ui-section" id="notes">
        <h2 class="ui-section-title">笔记</h2>
        <div class="ui-section-content">笔记列表</div>
      </section>
    </div>
  </div>
</main>
```

验收时核对键盘方向键、重复点选、滚动高亮、深链接和浏览器前进后退。跳转时更新地址，单纯滚动不新增历史记录。手机按钮等宽，触控高度至少 44 px。到达首组与末组时，标题都应完整可见。可运行 `tests/section-jump.cjs` 和 `tests/card-sections.cjs` 复验。

### 双行日期变体

在可独立滚动的时间轴中使用 `ui-date-jump.js` 和 `ui.css`。日期条与列表是相邻元素。为日期条提供 `aria-label`，列表使用 `ui-date-list`、受限高度和纵向滚动，日期组按阅读顺序排列。每组有唯一 ID，末尾保留空间让短日期组也能滚到顶部。日期未定的记录只出现在列表中。没有有效日期时不挂载日期条。

```js
const jump = mountUiDateJump(strip, list, days.map(day => ({
  id: day.id, date: day.date, shortLabel: day.shortLabel,
  dayLabel: day.dayLabel, edgeLabel: day.edgeLabel, section: day.section
})), updateDayMap);
```

`section` 指向列表内对应日期的 DOM 节点。首日默认选中，首次地图渲染由宿主完成。点按、方向键、Home、End 和跨日滚动都通过同一个回调传递日期 ID。滚动只更新选中项和关联内容，不抢焦点、不改变页面地址。日期条自动横向跟随。地图反向定位调用 `jump.select(index, {notify:false})`，避免重复通知。销毁时先调用 `jump.destroy()` 再移除日期条和列表。参见 [时间轴](timeline.html) 和 [地图详情模板](map-timeline-detail.html)。
