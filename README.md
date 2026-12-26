# dsh-ui-tune

在 DSH 的「设置 → 通用」里加一块可视化的「界面调节」面板：左侧栏字号、面板入口显隐、标准 / 简洁预设和恢复默认，全部点一点就改，改完立刻生效并自动保存。

## 在哪儿

设置 → 通用 → 语言 / 字体那几项的下方（order 12）。

## 能调什么

| 项 | 说明 |
| --- | --- |
| 左侧栏标题字号 | 10–20px，每档 1px。控制侧栏分组标题（工作区 / 会话）、会话列表标题与重命名输入框。 |
| 左侧栏入口字号 | 10–20px，每档 1px。控制顶部面板入口（插件、自动化任务、免费搜索、OpenMotion…）的文字大小。 |
| 快捷样式 · 标准 | 标题 14px、入口 14px，并显示全部面板入口。 |
| 快捷样式 · 简洁 | 标题 13px、入口 13px，并隐藏「插件」「免费搜索」两个面板入口。 |
| 左侧栏入口 | 逐个面板入口一个开关，关掉即从左侧栏消失；入口对应的功能本身不受影响（比如免费搜索的工具仍可调用、自动化任务照常跑）。 |
| 「取消固定」跨重启保持 | 不管是点入口上的内置「从左侧栏取消固定」，还是点「更多」菜单里的「固定」，或者直接点本插件面板里的入口开关，隐藏结果都会写进本插件的 `hidden` 并保存；重启 DSH 后自动把内置侧栏的内存固定状态对齐过来，不会再全部弹回来。「插件」入口内置本来就不能取消固定，只由本插件样式隐藏。 |
| 侧栏显示名改名 | 每个入口那一行有「改名」按钮：输入新显示名（最多 16 个字符）回车或点保存立刻生效并保存；点取消 / Esc 不改。只替换左侧栏显示的 label，插件详情页和插件自身名称不变；清空保存即恢复原名。 |
| 顶部「新会话」按钮 | 单独控制左侧栏最上面那个带加号的原始新建会话按钮（`.newSessionRow`，不归 `sidebar.panellist` 管，所以不是自动列出、而是固定一项）。默认关，沿用之前 CSS 隐藏后的外观；打开后按钮回来，快捷键本来就能用。 |
| 恢复默认 | 清掉本插件保存的各项设置，回到默认：13px / 13px，隐藏「插件」「免费搜索」，顶部「新会话」按钮隐藏，自定义显示名清空。 |

- 如果某两项刚好和预设完全一致，对应预设按钮会高亮；套用预设后还能继续单独调字号或某个入口。
- 关掉入口只是样式隐藏 + 对齐内置取消固定，不改 slot 注册，所以不会影响 OpenMotion、新会话、自动化任务这些功能本身；被隐藏的入口随时可以在本面板里重新打开（会自动固定回去）。
- 内置侧栏的 `unpinned` 只存在内存里，重启就清空，所以只靠它「取消固定」一定会全部弹回来。这就是为什么本插件要接管持久化，见下一节。

## 它怎么工作

- `client.js` 往 `settings.general.item` 插槽注册一块面板（id `ui-tune`），并维护一个自己拥有的 `<style id="dsh-ui-tune-style">` 标签。
- 样式根据 Host 的实时配置生成；字号通过 `!important` 覆盖同级规则，入口显隐按面板的 `aria-label` 精准命中。顶部原始「新会话」按钮由本插件用 `html body [class*="newSessionRow"]{display:flex|none !important}` 显式接管——优先级高于 better-sidebar 那条隐藏规则，所以能盖过它，而 better-sidebar 的 `customCss` 本身一字未改。也 **不会改写** `app.asar`。
- 五项设置（`titleSize` / `panelSize` / `hidden` / `showNewSession` / `names`）写在 DSH 自己的用户设置文档里（entry id `dsh-ui-tune` 的 volatile 字段），重启 / 刷新后仍然生效。
- 改名做法：`ui-sidebar` 是从 `entriesOfSlot('sidebar.panellist')` 的 `options.label` 取名字的，本插件直接把每个入口的 `options.label` 换成返回「自定义名 / 原名」的函数，再调用 `ctx.locale.publish(active, false)` 让订阅 locale 的侧栏重读一次。入口显隐的 CSS 同时匹配新名字（当前 aria-label）和原名做兜底。卸载或清空名字时把 label 还原为原名。
- 「取消固定」持久化做法：`dsh-client-ui-sidebar` 的 pin 状态只在组件内存里（`createPanelPins()` 每次启动都是空数组），没有写入用户配置。本插件把 `hidden` 当作唯一真实来源，双向同步：
  - 用户在侧栏里点内置的「取消固定」按钮，或点「更多」菜单里的固定按钮时，插件在 `document` 捕获阶段监听并立即把结果写回 `hidden`（先乐观更新面板与样式，再经 `ctrl.mutate` 串行落盘；连续快速拨动以最后一次为准）。
  - 启动、配置变化、侧栏重绘后，插件把 `hidden` 对齐到内置侧栏：配置里隐藏但内置还固定着的，替用户触发内置的「取消固定」；配置里显示但内置没固定的，通过「更多」菜单里内置的固定按钮点回去。看到内置的 DOM 结构变化才点，改不到或点不中时按退避策略重试，不会疯狂写配置。
  - 对内置侧栏做的是模拟用户点击它自己的按钮，不改它的源码、不改 `app.asar`；卸载插件后内置侧栏回到原样（重启即全部显示）。
  - 对齐过程中如果焦点是被这次点击带到侧栏或菜单里的，会还原回原来的输入框，避免打断打字。
- 只注册了设置页这一块；卸载插件，面板和它注入的样式一起消失，侧栏恢复原样。

## 文件

| 文件 | 作用 |
| --- | --- |
| `package.json` | bundle patch + client 声明；依赖 `@deepseek-ai/schemastery`（随 DSH 内置） |
| `index.js` | Host 半边：声明 `titleSize` / `panelSize` / `hidden` / `showNewSession` / `names` 五个 volatile 配置字段，关闭自动表单 |
| `client.js` | Client 半边：设置页面板、侧栏样式生成、订阅配置 / 入口 / 语言变化 |
| `cordis.patch.yml` | 把插件的 Host 行插进 profile |
| `locale/zh.json`、`locale/en.json` | 插件详情页的标题与简介 |
| `icon.svg` | 插件图标（三条带圆点的调节滑轨） |

## 安装状态

已装进 `desktop` profile：`package.json` 的 `dependencies`（`link:` 指向本目录）与 `dsh.profile.bundles` 里有 `dsh-ui-tune`，`pnpm-lock.yaml` 的 importers 里有对应的 `link:` 记录，`node_modules\dsh-ui-tune` 是指向本目录的联接。插件行由本包的 `cordis.patch.yml` bundle 补丁在启动时插入（和 `dsh-openmotion` 等同类插件一样），profile 的 `cordis.patch.yml` 保持原样未加手工行，避免出现重复 entry id。

Host 插件在 DSH 启动时加载，所以：**安装或更新后要退出桌面端 DSH 再重开**，然后进 设置 → 通用 才能看到面板。

### 卸载（可逆）

1. 退出 DSH 桌面端。
2. 编辑 `C:\Users\小容儿\.dsh\profiles\desktop\package.json`：删掉 `dependencies` 里的 `"dsh-ui-tune"` 和 `dsh.profile.bundles` 里的 `"dsh-ui-tune"`。
3. 编辑 `C:\Users\小容儿\.dsh\profiles\desktop\pnpm-lock.yaml`：删掉 `importers` 下 `dsh-ui-tune` 的三行（`dsh-ui-tune:` / `specifier:` / `version:`）。
4. 删掉 `C:\Users\小容儿\.dsh\profiles\desktop\node_modules\dsh-ui-tune` 这个联接。
5. 重新打开 DSH。

设置文档里残留的 `dsh-ui-tune` 配置不会再被读取，留着无害。插件目录本身也可以留着以后重装。

## 验证记录

- `node --check client.js`、`node --check index.js`：通过。
- 无浏览器依赖的冒烟测试（假 ModuleLoader + 假 React + 假 ctx 直接执行 `client.js`）：
  - 模块以 id `dsh-ui-tune` 注册，`inject` 为 `["slots","locale","configForms"]`；
  - 往 `settings.general.item` 注册 id `ui-tune`、order 12 的面板；
  - 样式标签成功挂到 `document.head`，包含字号覆盖规则、隐藏「插件」「免费搜索」规则、显示 OpenMotion 规则；
  - 面板渲染出两项字号步进器（13→12、13→14）、标准 / 简洁预设、四个入口开关、恢复默认按钮；
  - 点击步进器发出 `set titleSize 12` / `set panelSize 14`；拨动「插件」开关发出 `set hidden "[\"dsh-free-search\"]"`；套用预设与恢复默认发出对应的 `set` / `unset` 序列。
- 已核对 `ui-sidebar` / `ui-workspace` 真实 bundle：`data-sidebar-workspace-header`、`data-sidebar-list-area`、`_sectionLabel`、`_title`、`_renameInput`、`panelList`、`panelRow`、`panelEntry` 等选择器都对得上；用到的 CSS 变量（`--dsw-alias-*`、`--dsw-radius-*`、`--dsw-focus-ring-*`、`--ds-transition-*`）在 DSH 前端里都有定义。
- 「取消固定」持久化冒烟测试（`smoke-pin-sync.mjs`：假 DOM 模拟内置侧栏的 `panelRow` / `panelUnpin` /「更多」菜单 `sidebarEntry` / `pinButton`，直接执行真实的 `client.js`）：覆盖启动时把内置全固定的状态对齐到已保存的 `hidden`（只点掉该隐藏的、不写配置、打字焦点还原）、点内置「取消固定」后写回 `hidden`、从「更多」菜单固定后从 `hidden` 移除、面板开关隐藏/显示时驱动内置取消固定/重新固定、快速连拨两次以最终状态为准、空闲 1 秒无多余写入或重复行、卸载后移除点击监听。全部通过。
- 真机界面验证：待重启桌面端后在 设置 → 通用 里确认。
