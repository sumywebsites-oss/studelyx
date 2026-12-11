import type {DashboardItemStyle} from '../types/index.ts'
const bounded=(v:unknown,fallback:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback
export function hasDashboardSurfaceStyle(style?:DashboardItemStyle) {
 return !!style && !!(style.background || (style.backgroundOpacity!==undefined&&style.backgroundOpacity!==100) || (style.borderOpacity!==undefined&&style.borderOpacity!==100) || style.blur || style.shadow || style.glow)
}
export function normalizeDashboardItemStyle(value:DashboardItemStyle={}):DashboardItemStyle{
 return {contentScale:bounded(value.contentScale,100,75,150),detail:['minimal','normal','detailed'].includes(value.detail??'')?value.detail:'auto',rotation:bounded(value.rotation,0,-15,15),locked:value.locked===true,
  background:typeof value.background==='string'&&/^#[\da-f]{6}$/i.test(value.background)?value.background:'',backgroundOpacity:bounded(value.backgroundOpacity,100,0,100),borderOpacity:bounded(value.borderOpacity,100,0,100),contentOpacity:bounded(value.contentOpacity,100,0,100),blur:bounded(value.blur,0,0,24),shadow:bounded(value.shadow,0,0,40),glow:bounded(value.glow,0,0,30)}
}
