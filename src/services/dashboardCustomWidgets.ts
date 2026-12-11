import type {DashboardCustomId,DashboardCustomWidget,DashboardItemId} from '../types/index.ts'
export const CUSTOM_WIDGET_IDS:DashboardCustomId[]=['custom1','custom2','custom3','custom4','custom5','custom6']
export const isCustomWidget=(id:DashboardItemId):id is DashboardCustomId=>CUSTOM_WIDGET_IDS.includes(id as DashboardCustomId)
export function safeWidgetUrl(value:unknown){
 if(typeof value!=='string'||value.length>2000)return ''
 try{const url=new URL(value.trim());return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:''}catch{return ''}
}
export function normalizeCustomWidgets(value:unknown):DashboardCustomWidget[]{
 if(!Array.isArray(value))return []
 const seen=new Set<string>()
 return value.slice(0,6).flatMap(raw=>{
  if(!raw||!CUSTOM_WIDGET_IDS.includes(raw.id)||seen.has(raw.id))return []
  seen.add(raw.id)
  return [{id:raw.id,title:typeof raw.title==='string'?raw.title.slice(0,80):'',text:typeof raw.text==='string'?raw.text.slice(0,4000):'',url:safeWidgetUrl(raw.url)}]
 })
}
export const customWidgetVisible=(id:DashboardItemId,widgets?:DashboardCustomWidget[])=>!isCustomWidget(id)||!!widgets?.some(w=>w.id===id)
