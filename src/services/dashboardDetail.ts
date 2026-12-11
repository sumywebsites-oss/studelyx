import type {DashboardDetail,DashboardItemId,DashboardWidgetSize,DashboardPlacement,DashboardItemStyle} from '../types/index.ts'
const levels:DashboardWidgetSize[]=['small','normal','large']
/** Capacity uses untransformed CSS pixels so editor zoom never changes content. */
export function dashboardCapacity(id:DashboardItemId,width:number,height:number,bounded=true):DashboardWidgetSize {
 if(!bounded)return width<280?'small':'normal'
 if(!Number.isFinite(width)||!Number.isFinite(height))return 'small'
 const large=id==='date'?[350,430]:id==='time'?[310,245]:id==='weather'?[340,340]:id==='continue'?[390,300]:id==='homework'?[380,355]:[390,340]
 const normal=id==='date'?[280,190]:id==='time'?[210,140]:id==='weather'?[210,115]:id==='homework'?[260,205]:[240,205]
 return width>=large[0]&&height>=large[1]?'large':width>=normal[0]&&height>=normal[1]?'normal':'small'
}
export function resolveDashboardDetail(request:DashboardDetail|undefined,capacity:DashboardWidgetSize):DashboardWidgetSize {
 const wanted=request==='minimal'?'small':request==='normal'?'normal':request==='detailed'?'large':capacity
 return levels[Math.min(levels.indexOf(wanted),levels.indexOf(capacity))]
}
/** A fallback for narrow viewports, not for deliberately narrow desktop cards.
 * Individual desktop cards already reduce their detail to fit their capacity. */
export function needsReadableDashboardFlow(width:number,font:number,items:DashboardItemId[],placements:Partial<Record<DashboardItemId,DashboardPlacement>>,styles:Partial<Record<DashboardItemId,DashboardItemStyle>>){
 if(!width||!Number.isFinite(width)||!font||!Number.isFinite(font))return false
 if(width/font>=720)return false
 return items.some(id=>{
  const scale=Math.min(1.5,Math.max(.75,(styles[id]?.contentScale??100)/100))
  const usable=(width*(placements[id]?.w??3)/12-8)/font/scale
  return usable<(['date','time','weather','streak'].includes(id)?160:220)
 })
}
