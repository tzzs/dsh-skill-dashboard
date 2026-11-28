# 界面组件与 DSH 集成

## 当前组件栈与 shadcn/ui 选择

插件继续使用宿主 React、React.createElement 和 Module Loader，样式在面板内隔离，没有独立 React 实例、Tailwind 编译器或第三方运行时主题管理器。

本轮新增本地 Button / Input / Badge 组件适配层，按钮与输入框通过 forwardRef 保留原生 ref；所有页面统一走这层组件。设计借鉴 shadcn/ui 的源码自持模式、语义颜色令牌及 default/outline/ghost 等变体思路，按 DSH 环境用普通 CSS 实现。它是 shadcn 风格的本地 React 适配，**没有宣称安装了原版 Radix/Base UI 组件库**。

官方参考：

- https://ui.shadcn.com/docs/installation/manual
- https://ui.shadcn.com/docs/theming
- https://ui.shadcn.com/r/styles/new-york/button.json

DSH 的 require 是模块表查找，不是 Node npm 解析；平台已有 React、ReactDOM 和 DSH primitives，没有预置 Radix。若以后要完整采用原版 shadcn 组件，应增加构建：打包所选 Radix/Base UI、工具依赖和组件 CSS，外置宿主 React/ReactDOM，再映射宿主颜色和深色选择器。仅 npm install 后直接 require Radix 不可用。本轮无需引入这套工具链即可保留已经验证的原生菜单、开关与表单交互。

## 本轮视觉调整

- 缩小页头，移除英文眉题与宣传式副标题，使用紧凑的图标、标题和功能说明。
- 页签改为轻量分段样式，选中态使用中性表面；普通按钮采用描边，主要操作采用前景/背景反色。
- 发现搜索去掉厚重底板，技能源、搜索框和搜索按钮形成单行操作区。
- 卡片统一图标、两行以内标题、次级版本号、三行描述与底部操作区；安装数量以次级文字显示，安装按钮不再整页高亮。
- 大面板三列，中等面板两列，窄面板一列；安装概览改为轻量指标行。
- 保留全部搜索、权限、安装、删除确认、菜单键盘交互、统计明细和响应式能力。

## 本轮：可定制 select 与单行控制带

五个原生下拉框（排序方式、按 Agent 筛选、调用状态、统计周期、趋势范围）此前直接绘制操作系统的方角边框与箭头，是面板里唯一不遵循设计系统的控件。现在保留 `<select>` 元素，用平台的可定制选择器接管外观。

- 触发器与弹层都声明 `appearance: base-select`。`::picker(select)` 必须一起声明，只改触发器会让弹层继续由 UA 绘制。
- 弹层用宿主令牌绘制：`--dsw-alias-bg-overlay` 背景、`--border` 描边、12px 圆角、`color-mix` 阴影；选中项加粗并带勾选，`option:checked` 同时用字重与底色，不依赖颜色单一表达；`forced-colors` 下回退成系统色并保留勾选。
- 没有自建 listbox、没有新增运行时状态或依赖。焦点、键盘（方向键、Home/End、输入法首字母、Esc 取消且不改值）、朗读角色与表单语义仍由浏览器负责，`selectOption()` 等既有契约不变，所以浏览器回归脚本无需改写定位。
- 入场动画只用 `opacity` 与 `translate`，不引入 `interpolate-size`，也不在弹层上设 `overflow:hidden`（弹层必须保持可滚动）。

控件边界令牌 `--input` 改为 50% 前景混合：浅色实测 3.1:1、深色 4.6:1，满足 1.4.11 对控件边界的要求。分区线、卡片描边与徽章继续用更轻的 16% 令牌，它们只承担装饰性分隔。

布局上做了两处收敛：筛选区从两行合成一条控制带（搜索、Agent、调用状态、排序），800px 以下换成三列加整行搜索，600px 以下单列；列表表头与行共用同一套列轨道 `minmax(0,1fr) 3.5rem 10.5rem 2.25rem`，行内 rail 用 subgrid 继承，调用次数与开关列因此逐像素对齐，600px 以下改为「统计列 | 开关 | 菜单」的单行 rail。

实测到的平台边界（浏览器实测，不是推测）：弹层在触发器下方空间约 400px 以上时向下展开，否则翻到上方，与原生选择一致；被选中项过长时触发器不再被撑高，但超长 option 文本在 Chrome 的匿名盒里不绘制省略号，只能硬裁；`::picker(select)` 的计算样式无法从脚本读取，因此弹层视觉以截图差值验证。不支持的渲染器（Firefox、Chromium 135 以下）保持原来的系统下拉框，插件不为它们增加第二套自定义控件。

## 本轮：列表密度与页面宽度

在操作者实际窗口（2194×1186 CSS px）上量到的问题：内容列只有 1360px，占窗口 62%，右侧留下 834px；四个数字拉满 79px 一条带；每行 109px，两行描述把 149 行撑成很长的滚动；筛选区是一块灰色表单底板。

处理方式：内容列上限提到 1680px（占 77%）；统计改成一行「标签 + 数值」的内联行（39px），不再是四个被拉满的数字；筛选区去掉灰色底板，改成一条带下边框的控制条；筛选结果数量并入小节标题行；列表变成带边框和圆角的卡片，行高 73px、描述单行截断，行悬停有底色。

取舍：描述截成一行会少看到一点文字，完整描述仍在技能详情弹层和 `title` 里。行高从 109px 降到 73px 后，同样窗口可见的技能从 5 个变成 9 个以上。

## 本轮：导航、预览与调用权限

- 顶部四个页签改为下划线导航，选中态用 2px 强调色下划线，不改变字重或尺寸；窄屏横向滚动而不换行。
- 预览正文列从 78ch 提到 92ch，字号 15px、行高 1.8，段落使用 `text-wrap: pretty`；文件数改为「共 N 个文件」；窗口工具合并为一组；文件侧栏上限 300px。
- 已安装行与发现卡片的身份区域整块可点，开关、菜单与安装按钮保持独立。
- 两个开关改名为「模型自动调用」与「/name 手动调用」，补充悬停说明与 `aria-describedby`；开关轨道加大到 36×20px。

这一轮按 Modern Web Guidance 的 `tabs`（下划线用伪元素边框绘制，不用 `box-shadow` 或背景）、`css-layout`（行截断与 `scrollbar-gutter: stable`）、`improve-text-layout-and-legibility`（`text-wrap: pretty`）和 `switch`（原生 `switch` 属性与 `.checked`）执行。

## 本轮：发现热门排行改为列表

发现页此前把搜索结果与热门排行都渲染成三列卡片网格。卡片适合并列浏览，不适合排行榜：每张卡都要容纳三行描述、来源标识、安装量与按钮，名次顺序不可见，描述在三行处被截断，安装量与按钮在每张卡里重复一次，读者要在三列之间来回比较数字。

处理方式：结果改为单列排行列表。列头为**排名 / 技能 / 安装量**；每行是两位名次、标题与版本号、单行截断的说明、来源标识与更新日期、右对齐的安装量与单位、安装按钮。前三名的名次用前景色加粗，其余为次级色。客户端按服务端返回的顺序编号，不重排行；数字列使用 `tabular-nums` 对齐。整行可点打开预览，安装按钮在其上方保持独立。

行内的小字号文字改用次级标签色（`--skd-muted`），因为三级标签色在浅色主题下与白底只有 3.71:1，11–12px 的文字达不到 AA；已安装列表的列头一起改过来，两处列表头保持一致。

取舍：描述截成一行后每条少看到约两行文字，完整描述仍在 `title` 与预览弹层里；20 条从 7 行网格变成 20 行列表，纵向更长，但安装量在同一列可以直接比较。移除了卡片里的统一图标，20 个技能共用同一个图标不携带信息，已安装列表行也没有它。

验证见 `docs/UI-DESIGN.md` 的验证一节与 `_verify/rank-list-check.mjs`。

## 语言跟随

`locale: NS` 的 DSH 插槽通过 renderer 订阅宿主语言修订，为页面注入实时 t。ctx.locale.bind 本身读取当前语言；不会绑定为首次加载时的语言。继续使用这一机制，不建立第二套语言设置。

- 中文和英文文案按 DSH 当前语言切换。
- 受控搜索、筛选及页签状态在语言切换时不重置。
- 结果播报以翻译后的文本为 effect 依赖；技能源名称在每次渲染时生成，腾讯源不再固定沿用后端的中文标题。
- 日期和数字使用宿主设置的 html.lang；数量通过 Intl.NumberFormat 格式化。
- 技能名称、作者提供的描述与检测到的 Agent 名称属于来源数据，不自动翻译。

## 主题跟随

DSH ThemePresenter 更新 html.style.colorScheme、body[data-ds-dark-theme]、body 上的主题令牌与字体设置。插件只读取继承值，不修改宿主主题，不使用 .dark 作为 DSH 合约，不添加独立 next-themes Provider。

本地 background / foreground / primary / card / muted / border / input / ring 语义变量映射到 --dsw-*。默认按钮使用前景/背景反色；焦点和权限开关使用宿主强调色。CSS palette 变化无需 React 重渲染。原生输入、选择器和滚动条继承 color-scheme。

字体遵循 --dsw-font-family，代码路径使用宿主的 --ds-font-family-code。浅色、深色、跟随系统及用户自定义令牌均从宿主继承。

## 验证与限制

- 现有 11 组布局检查、26 项现代控件检查与 10 项可定制 select 检查通过（含键盘改值、弹层开合、深色重绘、语言切换不改选中值、axe 浅深零违规）。
- 新增 `_verify/host-follow-checks.mjs`：中英文来回切换且不重挂载页面，保留搜索内容并更新结果播报、技能源标签。
- 使用从当前已安装 DSH 提取的真实主题 CSS，切换 body 深色标记和 html color-scheme，验证浅深主题及 system 来源下的实际深色。主题切换不调用插件 render。
- 验证宿主自定义背景令牌和字体变量即时生效。
- 使用真实 DSH 浅深调色板，对三个视图分别运行 axe 扫描，六次扫描均为零违规。
- 客户端、辅助函数与路由回归通过。结果见 `_verify/browser-results.json`。

浏览器验证使用固定技能数据和宿主真实 palette；不等同于已经在实际设置菜单里手动切换。宿主 API 的结论来自当前安装版本源码，源码研究保存在 `_verify/host-reference/locale-theme-research.md`。客户端最终改动在重新加载应用页面后生效。

## 技能详情与文件预览

点击已安装列表行或发现结果行中的技能名称，可打开技能详情与文件阅读弹层。窄面板默认展示正文，目录可通过「技能文件」展开。左侧按目录树展示文件，文件夹使用原生 details/summary，可独立展开/折叠，缩进和连线表现层级；右侧默认显示主说明；Markdown 提供阅读/原文切换，其他文本使用代码原文视图。阅读视图仅处理基本标题、列表、粗体、行内代码和代码块；其他 Markdown 语法保留文本，不注入 HTML、不加载远程图片、不执行脚本。

使用 ReactDOM portal 把 `.skd-previewOverlay` 挂到 `document.body`，内部是固定定位的遮罩与 `.skd-previewDialog` 面板；不再创建原生 `<dialog>`，也不调用 `showModal()`。原因：在 Electron 渲染器里，top-layer 弹层加 `::backdrop` 的 `backdrop-filter: blur()` 会出现弹层内容不绘制、整页被模态遮罩卡住且半重绘的故障，用户只能在重启后恢复。普通固定定位浮层走页面自己的合成层，绘制稳定。关闭按钮是普通 Button，Esc 由组件捕获，点击遮罩关闭；Tab/Shift+Tab 在浮层内循环，打开时聚焦关闭按钮，关闭后焦点回到触发按钮。语言变更不会重建浮层或重置文件选择。

滚动隔离由遮罩的固定定位和 `overscroll-behavior: contain` 提供，不修改 html/body 的 overflow；页面本身不被设为 inert，指针由遮罩拦截。旧浏览器不支持 `createPortal` 之外的特性时仍按同一路径工作。

预览浏览器检查现覆盖真实本地 Host 接口、目录层级与原生折叠键盘操作、文件切换及重复打开零请求缓存、只读当前文件响应、刷新绕过缓存、原生拖拽缩放与按钮缩放、最大化/还原、Markdown/原文、二进制及截断、异步竞态、失败重试、焦点/背景滚动、语言/配色、窄屏及 320px 大文字、Esc 返回焦点和发现技能预览。弹层 axe 扫描零违规；图片为 `_verify/skill-preview-desktop.png`、`_verify/skill-preview-desktop-dark.png`、`_verify/skill-preview-mobile.png`。预览接口有 17 项测试，周期统计接口有 4 项测试；远程请求使用 mock。

## 预览性能与窗口调整

此前每次选文件都会重新遍历目录并对所有文件读取 8 KiB；在线预览还会等待完整安装载荷。现在目录只读元信息，Host 目录缓存 15 秒且有容量上限，每次选中文件仍重验路径和真实目录边界。在线预览先取目录元信息，再读取当前文件的最多 128 KiB 前缀并取消剩余流；已知二进制文件不下载正文。切换文件使用 fileOnly:true，减少重复传输目录数据。

客户端缓存 30 秒，最多六个技能、每技能八个文件。返回已读文件或重新打开近期技能可零请求显示；刷新按钮发送 refresh:true 绕过两层缓存，成功修改技能后清除客户端缓存。测试通过 fs 调用计数证明首次只打开所选文件、缓存切换不重新 opendir；远程首次仅目录+当前文件两次请求，未选文件零下载。这里验证的是读取/请求工作量，没有宣称固定网络时延。

桌面默认窗口上限 1280px/92vw，高度 860px/88dvh；右下角原生 resize:both，另有缩小、放大、最大化、还原按钮，避免只能拖拽。尺寸受视口约束，常规尺寸在当前页面会话内保留；窄屏接近全屏且不提供拖拽手柄。

## 按周期逐技能统计

Host 在兼容原 14 天响应的基础上新增 60 天 usage.history 与 usage.skillUsage[].dayBuckets，保留累计次数/累计渠道计数，并包含不在当前技能库的历史技能。界面使用今天、近 7/14/30/60 天或自定义包含首尾日期的范围，展示周期总数、周期活跃数、可搜索排序的技能次数/占比表、全体或单技能趋势及逐日明细。搜索只改变表格，选择技能只改变趋势；最近活动和累计总数明确不受周期筛选。未存储历史逐日渠道拆分，因此不把累计模型/用户次数伪装成周期次数。老 Host 只能提供 14 天时按实际日期限定范围并提示；无效日期不展示误导的零值。

五组周期浏览器检查使用真实 Host summarizeUsage 生成样本，核对所有预设、自定义范围、零调用技能、当前库外记录、占比、搜索和趋势独立性、排序后行节点/焦点保留、语言切换保留选择、真实 DSH 浅深配色 axe 与窄屏内滚动。图片为 `_verify/period-statistics.png`、`_verify/period-skill-table.png`、`_verify/period-statistics-mobile.png`。

本轮 Modern Web Guidance 应用：accordion 指南 “Do not add arrow key navigation”——目录用原生 disclosure，保留 Enter/Space 和正常 Tab，而不冒充需要 roving tabindex 的 ARIA tree；dialog 指南 “The browser returns it to the invoker”——浮层改为记录触发按钮并在关闭时手动返回焦点；responsive-table 指南 “people using only a keyboard can consistently scroll the table”——给内滚动区域名称和键盘入口；sortable-table 指南 “currently sorted column only”——仅活动表头设置 aria-sort，支持原生自定义命令和不支持 Invoker 时的点击回退，React 稳定 key 保留行节点身份。

完整接口和上限见 `docs/CONTRACT.md`，使用说明见插件 README。本轮包含 Host 变更，已安装实例需要重启 DSH 加载新代码；仅刷新页面不会可靠地重载 Host 模块。

## 本轮：收敛为一个开关，删除改为回收站

`user-invocable` 不在 Agent Skills 规范里，只有实现了它的宿主才认识；本机 141 个技能中也没有一个声明 `user-invocable: false`。为它保留一个可写开关，既没有使用场景，也会让用户误以为关闭后对所有 Agent 生效。因此已安装行只保留**模型自动调用**一个开关；作者声明的 `user-invocable: false` 降级为只读的**仅模型可用**徽章。Host 的 `set-invocation` 不再接受 `userInvocable`，前端也不会再发送它；已有那一行在切换自动调用时逐字节留在原位置。

删除改成真正跨 Agent 的动作：Host 先把 bundle 移入 `$DSH_HOME/skill-dashboard/trash/<id>/`，再移除所有指向它的 symlink / junction，清理对应的 skills CLI lock 条目与插件溯源记录，并写一份可恢复清单。真实目录副本不会被当作镜像删除；技能自身是 junction 时也不会顺着链接递归删除目标。诊断页页尾新增**回收站**，按时间倒序列出删除记录与镜像数量，恢复会重建 bundle、镜像和两份安装记录；原位置已有新内容时返回 `conflict`，绝不覆盖。

`npm run ci` 新增的路由场景覆盖：镜像只删别名不删真实副本、lock 只删对应条目、bundle 与清单落盘、state.trash 发布、恢复后 bundle/镜像/lock 全部还原、恢复 id 不能穿越、重复恢复返回 404、原位置冲突返回 409 且保留新内容。客户端回归覆盖词典键同步、移除 `/name` 文案与错误码本地化。
