import type {DashboardCollection,DashboardItemId} from '../types/index.ts'
const ids:DashboardItemId[]=['date','time','weather','streak','lesson','continue','today','academic','homework','stats']
const bound=(v:unknown,d:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.round(Math.min(max,Math.max(min,v))):d
/** One container level; children are widget IDs, never containers or arbitrary HTML. */
export function normalizeContainerOptions(value:unknown):NonNullable<DashboardCollection['container']>{
 const v=value&&typeof value==='object'?value as NonNullable<DashboardCollection['container']>:{} as NonNullable<DashboardCollection['container']>
 return {columns:bound(v.columns,2,1,3),gap:bound(v.gap,12,4,32),padding:bound(v.padding,16,8,32),heights:Object.fromEntries(ids.filter(id=>v.heights?.[id]!==undefined).map(id=>[id,bound(v.heights?.[id],240,120,600)])),spans:Object.fromEntries(ids.filter(id=>v.spans?.[id]!==undefined).map(id=>[id,bound(v.spans?.[id],1,1,3)]))}
}
