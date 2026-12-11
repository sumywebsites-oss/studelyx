import type {DashboardCardAppearance} from '../types/index.ts'
import type {ScrollEffect, PageTransition} from '../types/index.ts'
export const scrollEffects = ['reveal', 'progress', 'parallax', 'sticky', 'snap', 'horizontal'] as const satisfies readonly ScrollEffect[]
export const pageTransitions = ['fade', 'slide', 'lift', 'zoom', 'none'] as const satisfies readonly PageTransition[]
/** Only known styles cross profile/template boundaries; old profiles retain their appearance. */
export function normalizeCardAppearance(value:unknown):DashboardCardAppearance {
 const v=value&&typeof value==='object'?value as Partial<DashboardCardAppearance>:{}
 return {countdown:v.countdown==='ring'||v.countdown==='minimal'?v.countdown:'classic',books:v.books==='3d'?'3d':'flat',
  ...(v.pageTransition && pageTransitions.includes(v.pageTransition) ? {pageTransition:v.pageTransition} : {}),
  ...(v.scrollEffect && scrollEffects.includes(v.scrollEffect) ? {scrollEffect:v.scrollEffect} : {}),
  ...(v.clock&&typeof v.clock==='object'?{clock:{clockStyle:v.clock.clockStyle==='analog'||v.clock.clockStyle==='tiles'?v.clock.clockStyle:'digital',timeFormat:v.clock.timeFormat==='12h'?'12h':'24h',showSeconds:v.clock.showSeconds===true}}:{})}
}
export function lessonProgressValue(value:number|undefined){return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(100,value)):undefined}
