import type {DashboardLayoutDocument,DashboardLayoutTemplate} from '../types/index.ts'
import {dashboardDocumentFromSettings,normalizeDashboardCanvas} from './dashboardCanvas.ts'
import {DASHBOARD_ACTIVE_SECTIONS,DASHBOARD_WIDGET_IDS,completeDashboardPlacements} from './dashboardLayout.ts'
import {MAX_CANVAS_DOCUMENT_LENGTH} from './dashboardBackground.ts'
import {cleanDesignExtras} from './designPresetsModel.ts'

export function cleanTemplateLayout(layout:DashboardLayoutDocument):DashboardLayoutDocument {
 if(!layout||!Array.isArray(layout.widgetOrder)||!Array.isArray(layout.sectionOrder)||!Array.isArray(layout.hiddenWidgets)||!Array.isArray(layout.hiddenSections)||!layout.placements||typeof layout.placements!=='object'||Array.isArray(layout.placements)||JSON.stringify(layout).length>MAX_CANVAS_DOCUMENT_LENGTH)throw Error('Некорректный макет / Некоректний макет')
 const sizes=(value:unknown,ids:readonly string[])=>Object.fromEntries(Object.entries(value&&typeof value==='object'?value:{}).filter(([id,size])=>ids.includes(id)&&['small','normal','large'].includes(String(size))))
 return dashboardDocumentFromSettings({dashboardWidgetOrder:layout.widgetOrder,dashboardSectionOrder:layout.sectionOrder,dashboardHiddenWidgets:layout.hiddenWidgets,dashboardHiddenSections:layout.hiddenSections,dashboardPlacements:layout.placements,dashboardCanvas:layout.canvas,dashboardWidgetSizes:sizes(layout.widgetSizes,DASHBOARD_WIDGET_IDS),dashboardSectionSizes:sizes(layout.sectionSizes,DASHBOARD_ACTIVE_SECTIONS)})
}
export function cleanDashboardTemplates(value:unknown):DashboardLayoutTemplate[]{
 if(!Array.isArray(value)||value.length>50)throw Error('Не более 50 макетов / Не більше 50 макетів')
 if(JSON.stringify(value).length>10_000_000)throw Error('Холсты занимают более 10 МБ. Экспортируй и удали ненужные. / Полотна займають понад 10 МБ. Експортуй і видали непотрібні.')
 const ids=new Set<string>()
 return value.map(item=>{
  if(!item||typeof item.id!=='string'||!item.id||item.id.length>100||ids.has(item.id)||typeof item.name!=='string'||!item.name.trim()||item.name.trim().length>80||typeof item.updatedAt!=='string'||!Number.isFinite(Date.parse(item.updatedAt)))throw Error('Некорректный шаблон / Некоректний шаблон')
  ids.add(item.id);return{id:item.id,name:item.name.trim(),updatedAt:new Date(item.updatedAt).toISOString(),layout:cleanTemplateLayout(item.layout),...cleanDesignExtras(item)}
 })
}
export function validDashboardTemplates(value:unknown){try{cleanDashboardTemplates(value);return true}catch{return false}}
export function dashboardCanvasFile(name:string,layout:DashboardLayoutDocument){
 if(!name.trim()||name.trim().length>80)throw Error('Укажи название холста / Вкажи назву полотна')
 return {kind:'studelyx-dashboard-canvas' as const,version:1 as const,name:name.trim(),layout:cleanTemplateLayout(layout)}
}
export function readDashboardCanvasFile(value:unknown){
 if(!value||typeof value!=='object')throw Error('Некорректный файл холста / Некоректний файл полотна')
 const file=value as ReturnType<typeof dashboardCanvasFile>
 if(file.kind!=='studelyx-dashboard-canvas'||file.version!==1||typeof file.name!=='string')throw Error('Это не файл холста Studelyx / Це не файл полотна Studelyx')
 return dashboardCanvasFile(file.name,file.layout)
}
export function builtinDashboardTemplate(kind:'standard'|'compact'):DashboardLayoutDocument {
 const placements=completeDashboardPlacements(),canvas=normalizeDashboardCanvas()
 canvas.headerWidgets=[...DASHBOARD_WIDGET_IDS]
 if(kind==='compact'){
  canvas.headerWidgets=[...DASHBOARD_WIDGET_IDS]
  Object.assign(placements,{lesson:{x:0,y:0,w:6,h:3},continue:{x:6,y:0,w:6,h:3},today:{x:0,y:3,w:7,h:4},academic:{x:7,y:3,w:5,h:2},homework:{x:7,y:5,w:5,h:2},stats:{x:0,y:7,w:12,h:4}})
 }else Object.assign(placements,{lesson:{x:0,y:0,w:6,h:4},continue:{x:6,y:0,w:6,h:4},today:{x:0,y:4,w:7,h:6},academic:{x:7,y:4,w:5,h:3},homework:{x:7,y:7,w:5,h:3},stats:{x:0,y:10,w:12,h:4}})
 return {widgetOrder:[...DASHBOARD_WIDGET_IDS],hiddenWidgets:[],widgetSizes:{},sectionOrder:[...DASHBOARD_ACTIVE_SECTIONS],hiddenSections:[],sectionSizes:{},placements,canvas}
}
