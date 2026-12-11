import type {DashboardCollection,DashboardItemId,DashboardSlotTarget,DashboardContextRule,DayStateType} from '../types/index.ts'
const targets=['date','time','weather','streak','lesson','continue','today','academic','homework','stats','focus']
export const DEFAULT_CONTEXT_RULES:DashboardContextRule[]=[{when:'lesson',target:'lesson'},{when:'evening',target:'focus',from:1200},{when:'before',target:'today'},{when:'break',target:'today'},{when:'finished',target:'homework'},{when:'empty',target:'homework'}]
export function normalizeContextRules(value:unknown):DashboardContextRule[]{
 if(!Array.isArray(value))return DEFAULT_CONTEXT_RULES.map(r=>({...r}))
 const minute=(v:unknown,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.round(Math.max(0,Math.min(1439,v))):fallback
 return value.slice(0,12).flatMap(r=>r&&['before','lesson','break','finished','empty','evening','time'].includes(r.when)&&targets.includes(r.target)?[{when:r.when,target:r.target,...(r.when==='time'?{from:minute(r.from,0),to:minute(r.to,1439)}:r.when==='evening'?{from:minute(r.from,1200)}:{})}]:[])
}
export function normalizeStackOptions(value:unknown):NonNullable<DashboardCollection['stack']>{
 const v=value&&typeof value==='object'?value as Partial<NonNullable<DashboardCollection['stack']>>:{}
 return {mode:v.mode==='cycle'||v.mode==='smart'?v.mode:'manual',interval:typeof v.interval==='number'&&Number.isFinite(v.interval)?Math.round(Math.max(5,Math.min(300,v.interval))):15,direction:v.direction==='vertical'?'vertical':'horizontal',indicators:v.indicators!==false,animation:v.animation==='fade'||v.animation==='slide'?v.animation:'none',focus:v.focus===true,rules:normalizeContextRules(v.rules)}
}
/** Ordered local rules; no persistence or timer/session side effects. Hidden targets are skipped. */
export function contextualStackItem(items:DashboardSlotTarget[],day:DayStateType,hasHomework:boolean,now:Date,options:DashboardCollection['stack'],fallback?:DashboardSlotTarget):DashboardSlotTarget|undefined{
 const minute=now.getHours()*60+now.getMinutes()
 for(const r of normalizeContextRules(options?.rules)){
  if(!items.includes(r.target))continue
  const from=r.from??0,to=r.to??1439
  const inInterval=from===to|| (from<to ? minute>=from&&minute<to : minute>=from||minute<to)
  const matches=r.when==='time'?inInterval:r.when==='evening'?minute>=from:day===r.when
  if(matches)return r.target
 }
 return relevantStackItem(items.filter((id):id is DashboardItemId=>id!=='focus'),day,hasHomework,fallback==='focus'?undefined:fallback)??items[0]
}
/** Only selects a card already included by the user; never creates a new slot. */
export function relevantStackItem(items:DashboardItemId[],day:DayStateType,hasHomework:boolean,fallback?:DashboardItemId){
 const priorities:DashboardItemId[]=day==='lesson'?['lesson','today']:day==='before'||day==='break'?['today','lesson']:hasHomework?['homework','continue']:['continue','date']
 return [...priorities,fallback,...items].find((id):id is DashboardItemId=>!!id&&items.includes(id))
}
