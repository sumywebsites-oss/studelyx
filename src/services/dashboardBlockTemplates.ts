import type {DashboardBlockTemplate,DashboardCanvasSettings,DashboardItemId,DashboardPlacement} from '../types/index.ts'
import {DASHBOARD_ACTIVE_ITEMS,safeDashboardPlacement} from './dashboardLayout.ts'
import {dashboardCollectionFor,dashboardBounds,normalizeDashboardCollections} from './dashboardCollections.ts'
import {normalizeDashboardItemStyle} from './dashboardItemStyle.ts'
import {normalizeCustomWidgets} from './dashboardCustomWidgets.ts'
type Placements=Partial<Record<DashboardItemId,DashboardPlacement>>
export function normalizeBlockTemplates(value:unknown):DashboardBlockTemplate[]{
 if(!Array.isArray(value))return []
 const seen=new Set<string>()
 return value.slice(0,24).flatMap(raw=>{
  if(!raw||typeof raw!=='object'||typeof raw.id!=='string'||!/^[-\w]{1,80}$/.test(raw.id)||seen.has(raw.id)||typeof raw.name!=='string'||!raw.name.trim()||!Array.isArray(raw.items))return []
  const items=[...new Set<DashboardItemId>(raw.items.filter((id:DashboardItemId)=>DASHBOARD_ACTIVE_ITEMS.includes(id)))];if(!items.length)return []
  const name=[...raw.name.trim()].filter(char=>char.charCodeAt(0)>=32).join('').trim().slice(0,60);if(!name)return []
  const collection=normalizeDashboardCollections(raw.collection?[{...raw.collection,items}]:[])[0]
  seen.add(raw.id)
  return [{id:raw.id,name,items,customWidgets:normalizeCustomWidgets(raw.customWidgets).filter(w=>items.includes(w.id)),placements:Object.fromEntries(items.map(id=>[id,safeDashboardPlacement(id,raw.placements?.[id])])),styles:Object.fromEntries(items.map(id=>[id,normalizeDashboardItemStyle(raw.styles?.[id])])),...(collection?{collection}:{})}]
 })
}
export function captureBlockTemplate(canvas:DashboardCanvasSettings,placements:Placements,selected:DashboardItemId,id:string,name:string){
 const collection=dashboardCollectionFor(canvas,selected),items=collection?.items??[selected]
 const template=normalizeBlockTemplates([{id,name,items,placements,styles:canvas.styles,customWidgets:canvas.customWidgets,collection}])[0]
 if(!template)throw Error('Укажи название / Вкажи назву')
 return template
}
/** Reuses typed card IDs, never duplicates a live widget or alters study data. */
export function applyBlockTemplate(canvas:DashboardCanvasSettings,placements:Placements,value:DashboardBlockTemplate,collectionId:string){
 const template=normalizeBlockTemplates([value])[0];if(!template)throw Error('Неверный шаблон / Неправильний шаблон')
 const items=template.items
 const affected=(canvas.collections??[]).filter(c=>c.items.some(id=>items.includes(id)))
 if(items.some(id=>canvas.styles[id]?.locked)||affected.some(c=>c.items.some(id=>canvas.styles[id]?.locked)))throw Error('Сначала разблокируй карточки / Спочатку розблокуй картки')
 if(affected.some(c=>c.items.some(id=>!items.includes(id))))throw Error('Сначала разгруппируй эти карточки / Спочатку розгрупуй ці картки')
 const old=dashboardBounds(items,placements),saved=dashboardBounds(items,template.placements),x=Math.min(old.x,12-saved.w),y=old.y
 const next={...placements};for(const id of items){const p=template.placements[id]!;next[id]=safeDashboardPlacement(id,{...p,x:x+p.x-saved.x,y:y+p.y-saved.y})}
 const collections=(canvas.collections??[]).filter(c=>!affected.includes(c))
 if(template.collection){const c=structuredClone(template.collection),origins:Placements={},origin=c.originAnchor??saved;for(const id of items){const p=c.origins?.[id];if(p)origins[id]=safeDashboardPlacement(id,{...p,x:x+p.x-origin.x,y:y+p.y-origin.y})}collections.push({...c,id:collectionId,origins,originAnchor:next[items[0]]})}
 return {canvas:{...canvas,customWidgets:[...(canvas.customWidgets??[]).filter(w=>!items.includes(w.id)),...(template.customWidgets??[])],styles:{...canvas.styles,...template.styles},collections:normalizeDashboardCollections(collections),headerWidgets:canvas.headerWidgets?.filter(id=>!items.includes(id))},placements:next,items}
}
export function blockTemplateFile(template:DashboardBlockTemplate){return {format:'studelyx-block-template',version:1,template:normalizeBlockTemplates([template])[0]}}
export function parseBlockTemplateFile(text:string){
 if(text.length>100000)throw Error('Файл слишком большой / Файл завеликий')
 const file=JSON.parse(text);if(file?.format!=='studelyx-block-template'||file.version!==1)throw Error('Это не шаблон блока / Це не шаблон блоку')
 const template=normalizeBlockTemplates([file.template])[0];if(!template)throw Error('Шаблон повреждён / Шаблон пошкоджено');return template
}
