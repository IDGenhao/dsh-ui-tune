/**
 * dsh-ui-tune —— Host 半边。
 *
 * 只声明一份可持久化的 volatile 配置（保存在 DSH 自己的用户设置文档里，
 * 不会去改写插件目录或 better-sidebar 的 customCss）。真正的样式由 client 半边
 * 根据这些值生成。
 */
import z from '@deepseek-ai/schemastery'

export const name = 'dsh-ui-tune'

/** 与 client 半边保持一致：0 覆盖时的初始外观（沿用用户原本的 13px 与隐藏项）。 */
export const DEFAULTS = Object.freeze({
  titleSize: 13,
  panelSize: 13,
  hidden: '["plugins","dsh-free-search"]',
  showNewSession: false,
  names: '{}',
})

export const Config = z.object({
  titleSize: z.number().step(1).min(10).max(20).default(DEFAULTS.titleSize).volatile(),
  panelSize: z.number().step(1).min(10).max(20).default(DEFAULTS.panelSize).volatile(),
  hidden: z.string().default(DEFAULTS.hidden).volatile(),
  showNewSession: z.boolean().default(DEFAULTS.showNewSession).volatile(),
  names: z.string().default(DEFAULTS.names).volatile(),
})

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 */
export function apply(ctx) {
  // 设置页由本插件自己的可视面板接管，关闭按 schema 自动生成的表单。
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
}
