# dsh-ui-tune

一个给 **DeepSeek Harness (DSH)** 用的界面调节插件：在「设置 → 通用」里加一块可视化面板，左侧栏的字号、面板入口的显隐和名字、顶部「新会话」按钮，全部点一点就改，改完立刻生效并自动保存。不用改任何 CSS，也不用动 `app.asar`。

## 功能

设置 → 通用 → 语言 / 字体那几项的下方。

| 项 | 说明 |
| --- | --- |
| 左侧栏标题字号 | 10–20px，每档 1px。控制侧栏分组标题（工作区 / 会话）、会话列表标题与重命名输入框。 |
| 左侧栏入口字号 | 10–20px，每档 1px。控制顶部面板入口（OpenMotion、插件、免费搜索、自动化任务…）的文字大小。 |
| 快捷样式 · 标准 | 标题 14px、入口 14px，并显示全部面板入口。 |
| 快捷样式 · 简洁 | 标题 13px、入口 13px，并隐藏「插件」「免费搜索」两个面板入口。 |
| 左侧栏入口显隐 | 每个面板入口一个开关，关掉即从左侧栏消失；入口对应的功能本身不受影响（例如免费搜索的工具仍可调用、自动化任务照常运行）。 |
| 侧栏入口改名 | 每个入口那一行有「改名」按钮：输入新显示名（最多 16 个字符）回车或点保存立刻生效并保存；点取消 / Esc 不改。只替换左侧栏显示的 label，插件详情页和插件自身名称不变；清空保存即恢复原名。 |
| 顶部「新会话」按钮 | 单独控制左侧栏最上面那个带加号的原始新建会话按钮（`.newSessionRow`，它不归 `sidebar.panellist` 管，所以固定列一项）。默认隐藏，打开后按钮回来，快捷键本来就能用。 |
| 恢复默认 | 清掉本插件保存的各项设置，回到默认：13px / 13px，隐藏「插件」「免费搜索」，顶部「新会话」按钮隐藏，自定义显示名清空。 |

- 如果当前字号与某个预设完全一致，对应预设按钮会高亮；套用预设后还能继续单独调字号或某个入口。
- 关掉入口只是样式隐藏，不改插槽注册，所以不会影响 OpenMotion、自动化任务、免费搜索这些功能本身。

## 怎么工作

- `client.js` 往 `settings.general.item` 插槽注册一块面板（id `ui-tune`），并维护一个自己拥有的 `<style id="dsh-ui-tune-style">` 标签。
- 样式根据 Host 的实时配置生成；字号通过 `!important` 覆盖同级规则，入口显隐按面板的 `aria-label` 精准命中。顶部原始「新会话」按钮由本插件显式接管（`html body [class*="newSessionRow"]{display:flex|none !important}`），能盖过 better-sidebar 的隐藏规则，同时 better-sidebar 自己的 `customCss` 一字未改。
- 五项设置（`titleSize` / `panelSize` / `hidden` / `showNewSession` / `names`）写在 DSH 自己的用户设置文档里（entry id `dsh-ui-tune` 的 volatile 字段），重启 / 刷新后仍然生效。
- 改名方式：`ui-sidebar` 从 `entriesOfSlot('sidebar.panellist')` 的 `options.label` 取名字，本插件把每个入口的 `options.label` 换成返回「自定义名 / 原名」的函数，再调用 `ctx.locale.publish(active, false)` 让订阅 locale 的侧栏重读一次。入口显隐的 CSS 同时匹配新名字和原名做兜底。卸载或清空名字时把 label 还原为原名。
- 只注册了设置页这一块；卸载插件，面板和它注入的样式一起消失，侧栏恢复原样。

## 文件

| 文件 | 作用 |
| --- | --- |
| `package.json` | bundle patch + client 声明；依赖 `@deepseek-ai/schemastery`（随 DSH 内置） |
| `index.js` | Host 半边：声明 `titleSize` / `panelSize` / `hidden` / `showNewSession` / `names` 五个 volatile 配置字段，关闭自动表单 |
| `client.js` | Client 半边：设置页面板、侧栏样式生成、订阅配置 / 入口 / 语言变化 |
| `cordis.patch.yml` | 把插件的 Host 行插进 profile |
| `locale/zh.json`、`locale/en.json` | 插件详情页与设置面板里的中英文文案 |
| `icon.svg` | 插件图标（调节滑轨） |

## 安装

插件通过 DSH 的 bundle 机制加载（和 dsh-openmotion 等同类插件一致），需要在能访问 DSH 插件管理器的环境里操作，并且需要 `danger-full-access` 权限：

1. 把本仓库整个目录放到本机任意位置（路径里最好别带空格）。
2. 在 DSH 里用插件管理器安装这个目录，或者按 DSH 当前的插件文档把 `dsh-ui-tune` 加进你所用 profile 的 `dependencies` 与 `dsh.profile.bundles`，并以 `link:` 或拷贝等方式让 `node_modules/dsh-ui-tune` 指向它。`cordis.patch.yml` 里已经写好了 Host 行，不需要额外手写。
3. Host 插件只在 DSH 启动时加载，所以安装或更新后要**重新打开 DSH**。
4. 打开 设置 → 通用，滑到「界面调节」面板。

### 卸载

1. 退出 DSH。
2. 从 profile 里移除 `dsh-ui-tune`（依赖、bundles 列表以及 `node_modules` 里的对应项目）。
3. 重新打开 DSH。设置文档里残留的配置不会被读取，留着无害；插件目录本身也可以保留以后重装。

## 兼容性与限制

- 仅实现 `web` 平台（DSH 桌面端的内嵌 Web GUI 也算），没有做独立移动端适配。
- 依赖 DSH 侧栏现有的内部实现细节（`sidebar.panellist` 插槽、`.panelRow` / `.newSessionRow` 等类名、`aria-label` 与 locale 发布机制），**DSH 大版本升级后类名或插槽若有变化，相关功能可能失效**，届时需要按新版前端重新对齐。
- 字号通过样式覆盖实现，不是 DSH 原生设置项，不保证与所有主题 / 自定义 CSS 同时生效。
- 只改显示层：隐藏入口和改名不影响对应插件或工具的注册与运行。

## 隐私与改动范围

- 纯本地前端插件，不联网、不上传任何数据、不收集任何信息。
- 不修改 DSH 的 `app.asar`，也不修改 better-sidebar 等其它插件的 `customCss`。
- 设置保存在 DSH 自己的用户设置里，仅在插件生命周期内生效；卸载即恢复原样。

## 致谢与许可

使用 [MIT](./LICENSE) 许可。

DeepSeek Harness 是 DeepSeek 的产品；本插件是非官方社区插件，与 DeepSeek 无隶属关系。
