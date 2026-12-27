/**
 * dsh-ui-tune —— Client 半边。
 *
 * 在「设置 → 通用」里挂一行可视面板：
 *   - 左侧栏标题字号 / 左侧栏入口字号（步进器，实时预览）
 *   - 标准 / 简洁 快捷样式
 *   - 左侧栏每个面板入口的显示开关
 *   - 左侧栏第一行的「新建会话」入口（顶部按钮的下放版）
 *   - 恢复默认
 *
 * 所有数值都保存在 Host 的 volatile 配置里（DSH 自己的设置文档），
 * 本插件只在自己的 <style> 标签里按配置生成覆盖样式，不修改
 * better-sidebar 的 customCss，也不改写 app.asar。卸载即还原。
 */
window.__ModuleLoader__.load({
  id: 'dsh-ui-tune',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    let PrimitiveSwitch = null
    try {
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives/client')
      if (primitives && typeof primitives.Switch === 'function') PrimitiveSwitch = primitives.Switch
    } catch (_error) {
      PrimitiveSwitch = null
    }

    /* ---------- 常量（与 Host 半边 index.js 保持一致） ---------- */

    const NS = 'dsh-ui-tune'
    const NEW_SESSION_ID = 'dsh-ui-tune-new-session'
    const MIN_SIZE = 10
    const MAX_SIZE = 20
    const MAX_NAME_LEN = 16
    const DEFAULTS = Object.freeze({
      titleSize: 13,
      panelSize: 13,
      hidden: '["plugins","dsh-free-search"]',
      // 侧栏最上面那个原始「新会话」按钮（div.newSessionRow）。默认关闭，沿用此前用 CSS 隐藏后的外观。
      showNewSession: false,
      // 自定义的左侧栏显示名称：JSON 对象 { entryId: '新名字' }。空对象表示都用原名。
      names: '{}',
    })

    const PRESETS = [
      { id: 'standard', titleSize: 14, panelSize: 14, hidden: [], labelKey: 'presetStandard', actionKey: 'presetStandardAction' },
      { id: 'simple', titleSize: 13, panelSize: 13, hidden: ['plugins', 'dsh-free-search'], labelKey: 'presetSimple', actionKey: 'presetSimpleAction' },
    ]

    const zh = {
      titleFont: '左侧栏标题字号',
      titleFontDesc: '侧栏顶部分组标题与会话列表标题的文字大小。',
      panelFont: '左侧栏入口字号',
      panelFontDesc: '左侧栏里各个面板入口文字的大小。',
      decrease: '缩小',
      increase: '放大',
      presets: '快捷样式',
      presetsDesc: '点一下套用一组常用搭配，之后还能继续单独微调。',
      presetStandard: '标准',
      presetSimple: '简洁',
      presetStandardAction: '套用标准样式',
      presetSimpleAction: '套用简洁样式',
      entries: '左侧栏入口',
      entriesDesc: '关掉的入口不会显示在左侧栏，功能都还在；「改名」只改主界面显示名，留空保存恢复原名。',
      newSession: '顶部「新会话」按钮',
      newSessionDesc: '左侧栏最上面那个带加号的原始新建会话按钮；关掉后快捷键新建会话仍可用。',
      toggleNewSession: '在左侧栏显示顶部「新会话」按钮',
      toggleEntry: '在左侧栏显示「{name}」',
      renameAction: '改名',
      renameEntry: '给「{name}」改名',
      renameInput: '「{name}」在主界面的显示名称',
      renamedFrom: '原名：{name}',
      save: '保存',
      cancel: '取消',
      reset: '恢复默认',
      resetDesc: '把字号、入口显隐、顶部「新会话」按钮和自定义显示名称还原为默认值，只影响这一页调节的内容。',
      resetAction: '恢复默认',
      hint: '改动会立即生效并自动保存。',
      loading: '正在读取设置…',
      unavailable: '暂时读不到界面设置，稍后会自动重试。',
      readOnly: '当前无法保存修改。',
      saveFailed: '保存失败，请再试一次。',
    }

    const en = {
      titleFont: 'Sidebar heading size',
      titleFontDesc: 'Text size for sidebar group headings and session list titles.',
      panelFont: 'Sidebar entry size',
      panelFontDesc: 'Text size for the panel entries in the sidebar.',
      decrease: 'Decrease',
      increase: 'Increase',
      presets: 'Quick styles',
      presetsDesc: 'Apply a common combination in one click, then fine-tune it below.',
      presetStandard: 'Standard',
      presetSimple: 'Compact',
      presetStandardAction: 'Apply the Standard style',
      presetSimpleAction: 'Apply the Compact style',
      entries: 'Sidebar entries',
      entriesDesc: 'Entries you turn off will not appear in the sidebar. Their features stay available. Rename only changes the name shown in the main UI; save an empty name to restore the original.',
      newSession: 'Top New session button',
      newSessionDesc: 'The original plus button at the top of the sidebar. Keyboard shortcut for a new session still works when hidden.',
      toggleNewSession: 'Show the top New session button in the sidebar',
      toggleEntry: 'Show “{name}” in the sidebar',
      renameAction: 'Rename',
      renameEntry: 'Rename “{name}”',
      renameInput: 'Display name for “{name}” in the main UI',
      renamedFrom: 'Original name: {name}',
      save: 'Save',
      cancel: 'Cancel',
      reset: 'Restore defaults',
      resetDesc: 'Restore sizes, entry visibility, the top button and custom display names to their defaults. Only what this page controls is affected.',
      resetAction: 'Restore defaults',
      hint: 'Changes apply instantly and are saved automatically.',
      loading: 'Reading settings…',
      unavailable: 'Interface settings are not available right now. Retrying automatically.',
      readOnly: 'Changes cannot be saved right now.',
      saveFailed: 'Could not save. Please try again.',
    }

    /* ---------- 工具函数 ---------- */

    function plain(value) {
      if (value && typeof value === 'object' && typeof value.get === 'function') {
        try { return value.get() } catch (_error) { return undefined }
      }
      return value
    }

    function clampSize(value, fallback) {
      const n = Number(plain(value))
      if (!Number.isFinite(n)) return fallback
      return Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(n)))
    }

    function parseHidden(value) {
      if (value === undefined || value === null || value === '') return ['plugins', 'dsh-free-search']
      return parseList(value, ['plugins', 'dsh-free-search'])
    }

    function parseList(value, fallback) {
      try {
        const candidate = plain(value)
        const list = Array.isArray(candidate) ? candidate : JSON.parse(String(candidate == null ? '[]' : candidate))
        if (Array.isArray(list)) {
          return Array.from(new Set(list.filter((item) => typeof item === 'string' && item.length > 0)))
        }
      } catch (_error) { /* fall through */ }
      return fallback ? fallback.slice() : []
    }

    function parseNames(value) {
      try {
        const candidate = plain(value)
        const source = typeof candidate === 'string' ? JSON.parse(candidate || '{}') : candidate
        const out = {}
        if (source && typeof source === 'object' && !Array.isArray(source)) {
          for (const [key, raw] of Object.entries(source)) {
            if (typeof raw === 'string' && raw.trim()) out[key] = raw.trim().slice(0, MAX_NAME_LEN)
          }
        }
        return out
      } catch (_error) { return {} }
    }

    function isPlainObject(value) {
      return value !== null && typeof value === 'object'
    }

    function attrValue(value) {
      return '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'
    }

    function lineHeight(px) {
      return Math.round(px * 1.54)
    }

    function resolveLabel(label, id) {
      let value
      try { value = typeof label === 'function' ? label() : label } catch (_error) { value = undefined }
      if (isPlainObject(value) && typeof value.label === 'string') value = value.label
      return typeof value === 'string' && value.trim() ? value : id
    }

    function getService(ctx, name) {
      try {
        const svc = typeof ctx.get === 'function' ? ctx.get(name) : undefined
        if (svc) return svc
      } catch (_error) { /* fall through */ }
      try { return ctx[name] || null } catch (_error) { return null }
    }

    /** 「新建会话」入口图标：圆角方框加号，和内置侧栏同一描边风格。 */
    function NewSessionIcon({ size = 20 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.75,
        strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
      },
        h('rect', { key: 'frame', x: 3, y: 3, width: 18, height: 18, rx: 4.5 }),
        h('path', { key: 'v', d: 'M12 8v8' }),
        h('path', { key: 'h2', d: 'M8 12h8' }),
      )
    }

    /**
     * 「新建会话」入口挂到 main 槽的过渡页：点侧栏那一行 → layout 把主面板切到
     * 这个 key → 本组件挂载后立刻调用 DSH 自己的 uiWorkspace.startSession()（和
     * 顶部新会话按钮 / 快捷键同一个能力）。新会话建好后主面板自己回到会话视图，
     * 本组件随之卸载；失败时兜底回到会话视图，不留白屏。
     */
    function createNewSessionLaunch(ctx) {
      return function NewSessionLaunch() {
        let zhActive = true
        try {
          const active = String(ctx?.locale?.getSnapshot?.()?.active || 'zh')
          zhActive = active.toLowerCase().startsWith('zh')
        } catch (_error) { zhActive = true }
        const started = React.useRef(false)
        React.useEffect(() => {
          if (started.current) return
          started.current = true
          const workspace = getService(ctx, 'uiWorkspace')
          const layout = getService(ctx, 'layout')
          const backToConversation = () => {
            try { layout?.selectPanel?.(null) } catch (_error) { /* ignore */ }
          }
          try {
            if (!workspace || typeof workspace.startSession !== 'function') {
              backToConversation()
              return
            }
            workspace.startSession()
          } catch (error) {
            console.warn('[dsh-ui-tune] new session failed:', error)
            backToConversation()
            return
          }
          // startSession 内部会吞掉创建失败（没有工作区 / 服务端报错），这里兜底：
          // 几秒后还停在这个过渡面板上，就退回会话视图，别留一张空白页。
          const timer = setTimeout(() => {
            try {
              const info = layout?.panelInfo?.getSnapshot?.()
              if (info && info.activePanelId === NEW_SESSION_ID) layout.selectPanel(null)
            } catch (_error) { /* ignore */ }
          }, 4000)
          return () => clearTimeout(timer)
        }, [])
        return h('div', { className: 'dshUiTune-launch', role: 'status', 'aria-live': 'polite' },
          zhActive ? '正在新建会话…' : 'Starting a new session…')
      }
    }

    /* ---------- 静态面板样式（只引用 DSH 语义变量，跟随明暗主题） ---------- */

    const PANEL_CSS = `
.dshUiTune-root{display:flex;flex-direction:column;min-width:0;color:var(--dsw-alias-label-primary);}
.dshUiTune-row{display:flex;align-items:center;gap:8px;padding:16px 0;border-bottom:.5px solid var(--dsw-alias-border-l2);}
.dshUiTune-root > :last-child{border-bottom:0;}
.dshUiTune-rowText{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:24px;}
.dshUiTune-rowTitle{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary);}
.dshUiTune-rowDesc{font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary);}
.dshUiTune-control{display:inline-flex;align-items:center;gap:8px;flex:none;}
.dshUiTune-stepper{display:inline-flex;align-items:center;gap:2px;height:36px;padding:0 4px;box-sizing:border-box;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);}
.dshUiTune-step{display:inline-flex;align-items:center;justify-content:center;width:26px;height:28px;padding:0;border:none;border-radius:var(--dsw-radius-xs);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:16px;line-height:1;cursor:pointer;}
.dshUiTune-step:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);}
.dshUiTune-step:disabled{color:var(--dsw-alias-label-caption);cursor:default;}
.dshUiTune-stepperValue{min-width:24px;text-align:center;font-size:14px;line-height:22px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);}
.dshUiTune-unit{font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary);}
.dshUiTune-presets{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;}
.dshUiTune-chip,.dshUiTune-btn{height:32px;padding:0 12px;box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;white-space:nowrap;cursor:pointer;}
.dshUiTune-chip:hover:not(:disabled),.dshUiTune-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}
.dshUiTune-chip[aria-pressed="true"]{border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary);}
.dshUiTune-btn{padding:0 14px;color:var(--dsw-alias-label-secondary);}
.dshUiTune-chip:disabled,.dshUiTune-btn:disabled{opacity:.5;cursor:default;}
.dshUiTune-root button:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dshUiTune-status{min-height:18px;padding:10px 0 14px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}
.dshUiTune-switchFallback{position:relative;display:inline-flex;align-items:center;width:36px;height:20px;padding:0;border:none;border-radius:10px;background:var(--dsw-alias-border-l2);cursor:pointer;}
.dshUiTune-switchFallback[aria-checked="true"]{background:var(--dsw-alias-state-business-primary);}
.dshUiTune-switchFallback:disabled{opacity:.5;cursor:default;}
.dshUiTune-switchThumb{position:absolute;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-bg-base);transition:transform var(--ds-transition-duration-fast) var(--ds-ease-in-out);}
.dshUiTune-switchFallback[aria-checked="true"] .dshUiTune-switchThumb{transform:translateX(16px);}
.dshUiTune-entryControl{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;}
.dshUiTune-rename{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;}
.dshUiTune-input{height:32px;width:140px;padding:0 10px;box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;}
.dshUiTune-input::placeholder{color:var(--dsw-alias-label-tertiary);}
.dshUiTune-input:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dshUiTune-input:disabled{opacity:.5;}
.dshUiTune-renameBtn{height:28px;padding:0 10px;box-sizing:border-box;border:.5px solid transparent;border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;white-space:nowrap;cursor:pointer;}
.dshUiTune-renameBtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}
.dshUiTune-renameBtn:disabled{opacity:.5;cursor:default;}
.dshUiTune-launch{display:flex;align-items:center;justify-content:center;height:100%;min-height:0;padding:40px 24px;box-sizing:border-box;font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary);}
@media (max-width:560px){
  .dshUiTune-row{flex-wrap:wrap;}
  .dshUiTune-rowText{flex-basis:100%;padding-right:0;}
  .dshUiTune-control{padding-top:2px;}
}
`

    /* ---------- React 小组件 ---------- */

    function Toggle(props) {
      if (PrimitiveSwitch) {
        return h(PrimitiveSwitch, {
          checked: props.checked,
          onChange: props.onChange,
          label: props.label,
          disabled: props.disabled,
        })
      }
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': props.checked,
        'aria-label': props.label,
        disabled: props.disabled,
        className: 'dshUiTune-switchFallback',
        onClick: () => props.onChange(!props.checked),
      }, h('span', { className: 'dshUiTune-switchThumb', 'aria-hidden': 'true' }))
    }

    function Row(props) {
      return h('div', { className: 'dshUiTune-row' },
        h('div', { className: 'dshUiTune-rowText' },
          h('div', { className: 'dshUiTune-rowTitle' }, props.title),
          props.desc ? h('div', { className: 'dshUiTune-rowDesc' }, props.desc) : null),
        props.children ? h('div', { className: 'dshUiTune-control' }, props.children) : null)
    }

    function Stepper(props) {
      return h('div', { className: 'dshUiTune-control' },
        h('div', { className: 'dshUiTune-stepper', role: 'group', 'aria-label': props.label },
          h('button', {
            type: 'button', className: 'dshUiTune-step', 'aria-label': props.decreaseLabel,
            disabled: props.disabled || props.value <= props.min,
            onClick: () => props.onChange(props.value - 1),
          }, '\u2212'),
          h('span', { className: 'dshUiTune-stepperValue', 'aria-live': 'polite' }, String(props.value)),
          h('button', {
            type: 'button', className: 'dshUiTune-step', 'aria-label': props.increaseLabel,
            disabled: props.disabled || props.value >= props.max,
            onClick: () => props.onChange(props.value + 1),
          }, '+')),
        h('span', { className: 'dshUiTune-unit' }, 'px'))
    }

    /** 面板里每个入口那一行：平时是「改名 + 显示开关」，点改名后换成输入框 + 保存 / 取消。 */
    function EntryControl(props) {
      const entry = props.entry
      const t = props.t
      const editingState = React.useState(false)
      const editing = editingState[0]
      const setEditing = editingState[1]
      const draftState = React.useState('')
      const draft = draftState[0]
      const setDraft = draftState[1]
      const begin = () => { setDraft(entry.custom || ''); setEditing(true) }
      const save = () => { props.onRename(entry.id, draft); setEditing(false) }
      const cancel = () => { setEditing(false) }
      if (editing) {
        return h('div', { className: 'dshUiTune-entryControl' },
          h('div', { className: 'dshUiTune-rename' },
            h('input', {
              className: 'dshUiTune-input', type: 'text', value: draft, maxLength: MAX_NAME_LEN,
              placeholder: entry.original, disabled: props.locked, autoFocus: true,
              'aria-label': t.renameInput.replace('{name}', entry.original),
              onChange: (event) => setDraft(event && event.target ? event.target.value : ''),
              onKeyDown: (event) => {
                if (!event) return
                if (event.key === 'Enter') { if (event.preventDefault) event.preventDefault(); save() }
                else if (event.key === 'Escape') { cancel() }
              },
            }),
            h('button', { type: 'button', className: 'dshUiTune-btn', disabled: props.locked, onClick: save }, t.save),
            h('button', { type: 'button', className: 'dshUiTune-btn', disabled: props.locked, onClick: cancel }, t.cancel)))
      }
      return h('div', { className: 'dshUiTune-entryControl' },
        h('button', {
          type: 'button', className: 'dshUiTune-renameBtn', disabled: props.locked,
          'aria-label': t.renameEntry.replace('{name}', entry.label),
          title: t.renameEntry.replace('{name}', entry.label),
          onClick: begin,
        }, t.renameAction),
        h(Toggle, {
          checked: props.checked,
          label: t.toggleEntry.replace('{name}', entry.label),
          disabled: props.locked,
          onChange: props.onToggle,
        }))
    }

    /* ---------- apply ---------- */

    function apply(ctx) {
      const ctrl = ctx.configForms.get(NS)
      let disposed = false
      let entriesCache = []
      let sourceEntries = []
      let appliedNames = {}
      let appliedNamesKey = ''
      let appliedNameStamp = new WeakMap()
      // 「取消固定」持久化：内置侧栏的 pin 状态只在内存里，这里把它和本插件的 hidden 配置对齐。
      let pendingHidden = null
      let hiddenRevision = 0
      let savingHidden = false
      let internalClick = false
      let reconcileTimer = 0
      let reconcileRunning = false
      let reconcileAgain = false
      const syncStrikes = new Map()

      function nextFrame() {
        return new Promise((resolve) => {
          try { requestAnimationFrame(() => resolve()) } catch (_error) { setTimeout(resolve, 30) }
        })
      }

      function sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms))
      }

      function effectiveHidden(cfg) {
        if (pendingHidden) return Array.from(pendingHidden)
        return cfg.hidden
      }

      function currentHidden() {
        return new Set(pendingHidden || readConfig().hidden)
      }

      function findEntryByLabel(rawLabel) {
        const label = String(rawLabel == null ? '' : rawLabel).trim()
        if (!label) return null
        let list = entriesCache
        if (!list || !list.length) list = listEntries()
        let fallback = null
        for (const entry of list) {
          if (entry.label === label) return entry
          if (!fallback && entry.original === label) fallback = entry
        }
        return fallback
      }

      function findNavRow(nav, entry) {
        if (!nav) return null
        const labels = new Set([entry.label, entry.original].filter(Boolean))
        const rows = nav.querySelectorAll('button[class*="panelRow"]')
        for (const row of rows) {
          if (row.getAttribute('aria-haspopup') === 'menu') continue
          if (labels.has(row.getAttribute('aria-label'))) return row
        }
        return null
      }

      function findPinButton(entry) {
        const labels = new Set([entry.label, entry.original].filter(Boolean))
        const buttons = document.querySelectorAll('button[class*="pinButton"]')
        for (const button of buttons) {
          const holder = button.closest('[class*="sidebarEntry"]')
          const title = holder ? holder.querySelector('[class*="entryTitle"]') : null
          const text = title && title.textContent ? title.textContent.trim() : ''
          if (labels.has(text)) return button
        }
        return null
      }

      function strike(key) {
        const next = (syncStrikes.get(key) || 0) + 1
        syncStrikes.set(key, next)
        return next
      }

      function activeLocale() {
        try {
          const active = String(ctx.locale.getSnapshot?.()?.active || 'zh')
          return active.toLowerCase().startsWith('zh') ? 'zh' : 'en'
        } catch (_error) { return 'zh' }
      }

      function readConfig() {
        let snapshot = {}
        try { snapshot = ctrl.getSnapshot() || {} } catch (_error) { snapshot = {} }
        const raw = snapshot.status === 'ready' && isPlainObject(snapshot.value) ? snapshot.value : {}
        return {
          status: snapshot.status || 'loading',
          writable: snapshot.writable === true,
          titleSize: clampSize(raw.titleSize, DEFAULTS.titleSize),
          panelSize: clampSize(raw.panelSize, DEFAULTS.panelSize),
          hidden: parseHidden(raw.hidden),
          showNewSession: raw.showNewSession === true,
          names: parseNames(raw.names),
        }
      }

      function listEntries() {
        const names = parseNames(readConfig().names)
        let list = sourceEntries
        if (!list.length) {
          try { list = ctx.slots.entriesOfSlot('sidebar.panellist') || [] } catch (_error) { list = [] }
        }
        const seen = new Set()
        const out = []
        for (const entry of list) {
          const options = (entry && entry.options) || {}
          const id = typeof options.id === 'string' ? options.id : ''
          if (!id || seen.has(id)) continue
          seen.add(id)
          const stamp = appliedNameStamp.get(entry)
          const raw = options.label
          const original = stamp ? stamp.original
            : (typeof raw === 'function' && raw.__dshUiTuneOriginal) ? raw.__dshUiTuneOriginal
              : resolveLabel(raw, id)
          const custom = names[id] || ''
          out.push({ id, order: Number(options.order) || 0, original, custom, label: custom || original })
        }
        out.sort((a, b) => (a.order - b.order) || a.id.localeCompare(b.id))
        return out
      }

      /* ---------- 左侧栏显示名称：直接替换侧栏入口的 label 函数 ----------
       * ui-sidebar 每次画侧栏都从 entriesOfSlot('sidebar.panellist') 读 options.label，
       * 所以我们把每个入口的 options.label 换成返回「自定义名 / 原名」的函数，并让
       * 侧栏重画一次；插件自己的注册对象、插件详情页都不动。卸载或清空名字即还原。 */

      function originalLabelFor(entry) {
        const opts = (entry && entry.options) || {}
        const stored = appliedNameStamp.get(entry)
        if (stored) return stored.original
        const raw = opts.label
        if (typeof raw === 'function' && raw.__dshUiTuneOriginal) return raw.__dshUiTuneOriginal
        return resolveLabel(raw, opts.id || '')
      }

      function captureSourceEntries() {
        let list = []
        try { list = ctx.slots.entriesOfSlot('sidebar.panellist') || [] } catch (_error) { list = [] }
        sourceEntries = Array.from(list)
      }

      function applyNames(names) {
        const nextNames = names || {}
        const key = JSON.stringify(nextNames)
        if (key === appliedNamesKey) return false
        captureSourceEntries()
        let changed = false
        for (const entry of sourceEntries) {
          const opts = (entry && entry.options) || {}
          const id = typeof opts.id === 'string' ? opts.id : ''
          if (!id) continue
          const original = originalLabelFor(entry)
          const custom = nextNames[id] || ''
          const previous = appliedNames[id] || ''
          if (previous === custom) continue
          const label = custom || original
          const fn = () => label
          fn.__dshUiTuneOriginal = original
          opts.label = fn
          appliedNameStamp.set(entry, { original })
          changed = true
        }
        appliedNames = { ...nextNames }
        appliedNamesKey = key
        if (changed) {
          // ui-sidebar 订阅了 locale：内部调用 publish 会触发 sidebar 的 syncPanels 重新读取 label 并重画侧栏。
          try {
            const snap = ctx.locale.getSnapshot?.()
            if (snap && typeof snap.active === 'string' && typeof ctx.locale.publish === 'function') ctx.locale.publish(snap.active, false)
          } catch (_error) { /* ignore */ }
        }
        return changed
      }

      function buildSidebarCss(cfg, entries) {
        const title = cfg.titleSize
        const panel = cfg.panelSize
        const hidden = new Set(cfg.hidden)
        const lines = []
        lines.push(`html body [data-sidebar-workspace-header] [class*="_sectionLabel"]{font-size:${title}px !important;}`)
        lines.push(`html body [data-sidebar-list-area] [class*="_title"]{font-size:${title}px !important;line-height:${lineHeight(title)}px !important;}`)
        lines.push(`html body [data-sidebar-list-area] [class*="_renameInput"]{font-size:${title}px !important;}`)
        lines.push(`html body [class*="panelRow"]{font-size:${panel}px !important;line-height:${lineHeight(panel)}px !important;}`)
        // 原始「新会话」按钮自带 .newSessionRow 包裹层，不归 sidebar.panellist 管；这里显式接管它的显隐，
        // 优先级高于 better-sidebar customCss 里按名字隐藏的同名规则（不修改那条规则）。
        lines.push(`html body [class*="newSessionRow"]{display:${cfg.showNewSession ? 'flex' : 'none'} !important;}`)
        for (const entry of entries) {
          if (hidden.has(entry.id)) {
            const names = Array.from(new Set([entry.label, entry.original].filter(Boolean)))
            for (const name of names) {
              const attr = attrValue(name)
              lines.push(`html body nav[class*="panelList"] button[class*="panelRow"][aria-label=${attr}]{display:none !important;}`)
              lines.push(`html body nav[class*="panelList"] [class*="panelEntry"]:has(button[class*="panelRow"][aria-label=${attr}]){display:none !important;}`)
            }
          } else {
            const attr = attrValue(entry.label)
            lines.push(`html body nav[class*="panelList"] button[class*="panelRow"][aria-label=${attr}]{display:flex !important;}`)
          }
        }
        return lines.join('\n')
      }

      /* 样式标签：晚于用户样式插入，且选择器优先级更高，所以无需改动 customCss 也能覆盖。 */
      const styleEl = document.createElement('style')
      styleEl.id = 'dsh-ui-tune-style'
      styleEl.setAttribute('data-dsh-plugin', 'dsh-ui-tune')

      function paintStyle() {
        if (disposed) return
        let css = PANEL_CSS
        try {
          const cfg = readConfig()
          cfg.hidden = effectiveHidden(cfg)
          entriesCache = listEntries()
          css += '\n' + buildSidebarCss(cfg, entriesCache)
        } catch (_error) { /* keep panel css */ }
        if (styleEl.textContent !== css) styleEl.textContent = css
      }

      /* ---------- 「取消固定」跨重启保持 ----------
       * 内置侧栏（dsh-client-ui-sidebar）的 unpinned 只存在内存里，重启即清空。
       * 本插件持久化的 hidden 才是真实来源：
       *   1. 用户点内置的「从左侧栏取消固定」或「更多」里的固定按钮时，把结果写回 hidden；
       *   2. 启动或 hidden 变化后，把内置状态对齐过来（缺的补点取消固定 / 重新固定）；
       *   3. 本插件面板的开关直接走同一份 hidden，并立即触发对齐。 */

      function queueHidden(nextSet) {
        const target = Array.from(new Set(nextSet)).sort()
        pendingHidden = new Set(target)
        hiddenRevision++
        syncStrikes.clear()
        refresh()
        if (!savingHidden) void flushHidden()
      }

      async function flushHidden() {
        if (savingHidden || disposed) return
        savingHidden = true
        try {
          while (pendingHidden && !disposed) {
            const revision = hiddenRevision
            const target = JSON.stringify(Array.from(pendingHidden).sort())
            let ok = false
            try {
              ok = typeof ctrl.mutate === 'function'
                ? await ctrl.mutate([{ op: 'set', path: ['hidden'], value: target }])
                : await ctrl.set('hidden', target)
            } catch (_error) { ok = false }
            if (!ok) {
              if (revision === hiddenRevision) pendingHidden = null
              break
            }
            if (revision === hiddenRevision) {
              pendingHidden = null
              break
            }
          }
        } finally {
          savingHidden = false
          refresh()
          if (pendingHidden && !disposed) void flushHidden()
        }
      }

      function setEntryHidden(id, hidden) {
        if (!id) return
        const next = currentHidden()
        if (hidden) {
          if (next.has(id)) return
          next.add(id)
        } else {
          if (!next.has(id)) return
          next.delete(id)
        }
        queueHidden(next)
      }

      function setEntryVisible(id, visible) {
        setEntryHidden(id, !visible)
      }

      function onDocumentClick(event) {
        if (disposed || internalClick) return
        const target = event && event.target
        if (!target || typeof target.closest !== 'function') return
        const unpin = target.closest('button[class*="panelUnpin"]')
        if (unpin) {
          const holder = unpin.closest('[class*="panelEntry"]') || unpin.parentElement
          const row = holder ? holder.querySelector('button[class*="panelRow"]') : null
          const entry = findEntryByLabel(row ? row.getAttribute('aria-label') : '')
          if (entry) setEntryHidden(entry.id, true)
          return
        }
        const pin = target.closest('button[class*="pinButton"]')
        if (pin) {
          const holder = pin.closest('[class*="sidebarEntry"]') || (pin.parentElement && pin.parentElement.parentElement)
          const title = holder ? holder.querySelector('[class*="entryTitle"]') : null
          const entry = findEntryByLabel(title && title.textContent ? title.textContent : '')
          if (entry) setEntryHidden(entry.id, false)
        }
      }

      function scheduleReconcile(delay) {
        if (disposed) return
        if (reconcileRunning) { reconcileAgain = true; return }
        if (reconcileTimer) clearTimeout(reconcileTimer)
        reconcileTimer = setTimeout(() => {
          reconcileTimer = 0
          void reconcileBuiltin()
        }, typeof delay === 'number' ? delay : 140)
      }

      async function reconcileBuiltin() {
        if (disposed || reconcileRunning) return
        let snapshot = {}
        try { snapshot = ctrl.getSnapshot() || {} } catch (_error) { snapshot = {} }
        if (snapshot.status !== 'ready') {
          scheduleReconcile(300)
          return
        }
        const nav = document.querySelector('nav[class*="panelList"]')
        const entries = listEntries()
        if (!nav || !entries.length) {
          scheduleReconcile(350)
          return
        }
        reconcileRunning = true
        const prevFocus = document.activeElement
        let changed = false
        try {
          const hidden = currentHidden()
          // ① 配置里隐藏、但内置侧栏仍处于固定显示：替用户点一下内置的「从左侧栏取消固定」
          for (const entry of entries) {
            if (disposed || !hidden.has(entry.id)) continue
            const row = findNavRow(nav, entry)
            if (!row) continue
            const holder = row.closest('[class*="panelEntry"]') || row.parentElement
            const unpinButton = holder ? holder.querySelector('button[class*="panelUnpin"]') : null
            if (!unpinButton) continue
            if (strike('hide:' + entry.id) > 3) continue
            internalClick = true
            try { unpinButton.click() } finally { internalClick = false }
            changed = true
            await nextFrame()
          }
          // ② 配置里显示、但内置侧栏还没固定：打开「更多」，点内置的固定按钮
          const revisited = currentHidden()
          const missing = entries.filter((entry) => !revisited.has(entry.id) && !findNavRow(nav, entry))
          const trigger = nav.querySelector('button[aria-haspopup="menu"]')
          if (trigger && missing.length) {
            for (const entry of missing) {
              if (disposed || currentHidden().has(entry.id)) break
              if (findNavRow(nav, entry)) continue
              if (strike('pin:' + entry.id) > 3) continue
              internalClick = true
              try { trigger.click() } finally { internalClick = false }
              let pinButton = null
              const deadline = Date.now() + 900
              while (Date.now() < deadline && !disposed) {
                await sleep(40)
                pinButton = findPinButton(entry)
                if (pinButton) break
              }
              if (pinButton) {
                internalClick = true
                try { pinButton.click() } finally { internalClick = false }
                changed = true
                await nextFrame()
                await sleep(40)
              } else {
                // 没找到就收起菜单，稍后再试；避免菜单一直开着
                internalClick = true
                try { trigger.click() } finally { internalClick = false }
                break
              }
            }
          }
          if (changed && !disposed) {
            await sleep(90)
            scheduleReconcile(180)
          }
        } catch (_error) {
          scheduleReconcile(450)
        } finally {
          reconcileRunning = false
          const restore = () => {
            if (disposed || !prevFocus || prevFocus === document.body || prevFocus.isConnected === false) return
            if (document.activeElement === prevFocus) return
            const active = document.activeElement
            const inMenu = active && typeof active.closest === 'function' && active.closest('[role="menu"], [data-radix-popper-content-wrapper]')
            const inNav = active && nav && typeof nav.contains === 'function' && nav.contains(active)
            if (active === document.body || inMenu || inNav) {
              try { prevFocus.focus({ preventScroll: true }) } catch (_error) { /* ignore */ }
            }
          }
          setTimeout(restore, 0)
          if (reconcileAgain) {
            reconcileAgain = false
            scheduleReconcile(180)
          }
        }
      }

      function computeState() {
        const cfg = readConfig()
        cfg.hidden = effectiveHidden(cfg)
        return Object.assign(cfg, {
          entries: entriesCache.slice ? entriesCache.slice() : listEntries(),
          lang: activeLocale(),
        })
      }

      let state = computeState()
      const listeners = new Set()
      const store = {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
      function refresh() {
        if (disposed) return
        try { applyNames(readConfig().names) } catch (_error) { /* ignore */ }
        paintStyle()
        state = computeState()
        for (const listener of Array.from(listeners)) {
          try { listener() } catch (_error) { /* ignore subscriber errors */ }
        }
        scheduleReconcile(140)
      }

      function UiTunePanel() {
        const snap = React.useSyncExternalStore(store.subscribe, store.getSnapshot)
        const t = snap.lang === 'zh' ? zh : en
        const disabled = snap.status !== 'ready' || !snap.writable
        const busyState = React.useState(false)
        const busy = busyState[0]
        const setBusy = busyState[1]
        const noticeState = React.useState('')
        const notice = noticeState[0]
        const setNotice = noticeState[1]

        const run = React.useCallback(async (ops) => {
          if (busy) return
          setBusy(true)
          setNotice('')
          try {
            let ok = false
            if (typeof ctrl.mutate === 'function') {
              ok = await ctrl.mutate(ops)
            } else {
              ok = true
              for (const op of ops) {
                if (op.op === 'set') ok = await ctrl.set(op.path[0], op.value)
                else ok = await ctrl.unset(op.path[0])
                if (!ok) break
              }
            }
            if (!ok) setNotice(t.saveFailed)
          } catch (_error) {
            setNotice(t.saveFailed)
          } finally {
            setBusy(false)
          }
        }, [busy, t])

        const locked = disabled || busy

        const setSize = (field, value) => {
          if (locked) return
          const next = clampSize(value, DEFAULTS[field])
          if (next === snap[field]) return
          run([{ op: 'set', path: [field], value: next }])
        }

        const toggleNewSession = (visible) => {
          if (locked) return
          run([{ op: 'set', path: ['showNewSession'], value: visible }])
        }

        const toggleEntry = (id, visible) => {
          if (locked) return
          setEntryVisible(id, visible)
        }

        const renameEntry = (id, rawName) => {
          if (locked) return
          const trimmed = String(rawName == null ? '' : rawName).trim().slice(0, MAX_NAME_LEN)
          const next = { ...snap.names }
          if (!trimmed) delete next[id]
          else next[id] = trimmed
          run([{ op: 'set', path: ['names'], value: JSON.stringify(next) }])
        }

        const applyPreset = (preset) => {
          if (locked) return
          run([
            { op: 'set', path: ['titleSize'], value: preset.titleSize },
            { op: 'set', path: ['panelSize'], value: preset.panelSize },
            { op: 'set', path: ['hidden'], value: JSON.stringify(preset.hidden) },
          ])
        }

        const reset = () => {
          if (locked) return
          run([
            { op: 'unset', path: ['titleSize'] },
            { op: 'unset', path: ['panelSize'] },
            { op: 'unset', path: ['hidden'] },
            { op: 'unset', path: ['showNewSession'] },
            { op: 'unset', path: ['names'] },
          ])
        }

        const sameHidden = (a, b) => a.length === b.length && a.every((item) => b.includes(item))
        const isPresetActive = (preset) => snap.titleSize === preset.titleSize && snap.panelSize === preset.panelSize && sameHidden(snap.hidden, preset.hidden)

        const statusText = notice || (snap.status === 'loading'
          ? t.loading
          : disabled
            ? (snap.status === 'unavailable' ? t.unavailable : t.readOnly)
            : t.hint)

        return h('div', { className: 'dshUiTune-root', 'data-dsh-ui-tune': 'panel' },
          h(Row, { title: t.titleFont, desc: t.titleFontDesc },
            h(Stepper, {
              label: t.titleFont, value: snap.titleSize, min: MIN_SIZE, max: MAX_SIZE,
              decreaseLabel: t.decrease + ' ' + t.titleFont, increaseLabel: t.increase + ' ' + t.titleFont,
              disabled: locked, onChange: (value) => setSize('titleSize', value),
            })),
          h(Row, { title: t.panelFont, desc: t.panelFontDesc },
            h(Stepper, {
              label: t.panelFont, value: snap.panelSize, min: MIN_SIZE, max: MAX_SIZE,
              decreaseLabel: t.decrease + ' ' + t.panelFont, increaseLabel: t.increase + ' ' + t.panelFont,
              disabled: locked, onChange: (value) => setSize('panelSize', value),
            })),
          h(Row, { title: t.presets, desc: t.presetsDesc },
            h('div', { className: 'dshUiTune-presets' },
              PRESETS.map((preset) => h('button', {
                key: preset.id, type: 'button', className: 'dshUiTune-chip',
                'aria-pressed': isPresetActive(preset), 'aria-label': t[preset.actionKey],
                title: t[preset.actionKey], disabled: locked,
                onClick: () => applyPreset(preset),
              }, t[preset.labelKey])))),
          h(Row, { title: t.entries, desc: t.entriesDesc }),
          h(Row, { title: t.newSession, desc: t.newSessionDesc },
            h(Toggle, {
              checked: snap.showNewSession,
              label: t.toggleNewSession,
              disabled: locked,
              onChange: toggleNewSession,
            })),
          snap.entries.map((entry) => h(Row, { key: entry.id, title: entry.label },
            h(EntryControl, {
              entry,
              t,
              checked: !snap.hidden.includes(entry.id),
              locked,
              onToggle: (next) => toggleEntry(entry.id, next),
              onRename: (id, name) => renameEntry(id, name),
            }))),
          h(Row, { title: t.reset, desc: t.resetDesc },
            h('button', { type: 'button', className: 'dshUiTune-btn', disabled: locked, onClick: reset }, t.resetAction)),
          h('div', { className: 'dshUiTune-status', role: 'status', 'aria-live': 'polite' }, statusText))
      }

      ctx.effect(() => {
        if (!styleEl.isConnected && document.head) document.head.appendChild(styleEl)
        const disposers = []
        const startupTimers = []
        const onResize = () => scheduleReconcile(260)
        try {
          disposers.push(ctrl.subscribe(() => {
            syncStrikes.clear()
            refresh()
          }))
        } catch (_error) { /* ignore */ }
        try { disposers.push(ctx.slots.subscribe('sidebar.panellist', refresh)) } catch (_error) { /* ignore */ }
        try { disposers.push(ctx.locale.subscribe(refresh)) } catch (_error) { /* ignore */ }
        try { document.addEventListener('click', onDocumentClick, true) } catch (_error) { /* ignore */ }
        try { window.addEventListener('resize', onResize) } catch (_error) { /* ignore */ }
        refresh()
        scheduleReconcile(180)
        startupTimers.push(setTimeout(() => scheduleReconcile(160), 1200))
        startupTimers.push(setTimeout(() => scheduleReconcile(160), 3200))
        return () => {
          disposed = true
          if (reconcileTimer) clearTimeout(reconcileTimer)
          reconcileTimer = 0
          for (const timer of startupTimers) clearTimeout(timer)
          try { document.removeEventListener('click', onDocumentClick, true) } catch (_error) { /* ignore */ }
          try { window.removeEventListener('resize', onResize) } catch (_error) { /* ignore */ }
          for (const dispose of disposers) {
            try { if (typeof dispose === 'function') dispose() } catch (_error) { /* ignore */ }
          }
          // 卸载时把 label 恢复为原名，侧栏回到原样
          try { applyNames({}) } catch (_error) { /* ignore */ }
          try { styleEl.remove() } catch (_error) { /* ignore */ }
        }
      })

      ctx.slots.inject('settings.general.item', () => ctx.slots.register({
        name: 'settings.general.item',
        id: 'ui-tune',
        order: 12,
      }, UiTunePanel))

      /* ---------- 左侧栏第一行：「新建会话」入口（顶部按钮的下放版） ---------- */

      ctx.slots.inject('main', () =>
        ctx.slots.register({ name: 'main', key: NEW_SESSION_ID }, createNewSessionLaunch(ctx)))

      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: NEW_SESSION_ID,
            order: -10, // 比内置的 plugins / schedules 都靠前 → 面板列表第一行
            label: () => (activeLocale() === 'zh' ? '新建会话' : 'New session'),
          },
          NewSessionIcon,
        ))
    }

    return { inject: ['slots', 'locale', 'configForms'], apply }
  },
})
