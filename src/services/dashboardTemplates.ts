import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import type {DashboardLayoutDocument,DashboardLayoutTemplate} from '../types'
import {cleanDashboardTemplates,cleanTemplateLayout} from './dashboardTemplatesModel'
import {cleanDesignExtras,type DesignExtras} from './designPresetsModel'

export async function writeDashboardTemplate(userId:string,name:string,layout:DashboardLayoutDocument,existing?:DashboardLayoutTemplate,extras?:DesignExtras){
 const next={id:existing?.id??crypto.randomUUID(),name:name.trim(),layout:cleanTemplateLayout(layout),updatedAt:new Date().toISOString(),...cleanDesignExtras(extras??existing??{})}
 cleanDashboardTemplates([next])
 await mutate(userId,templates=>{
  if(existing&&JSON.stringify(templates.find(t=>t.id===existing.id))!==JSON.stringify(existing))throw Error('Макет изменился в другом окне. Открой его заново. / Макет змінився в іншому вікні.')
  if(templates.some(t=>t.id!==next.id&&t.name.toLocaleLowerCase()===next.name.toLocaleLowerCase()))throw Error('Такое имя уже есть / Така назва вже є')
  return existing?templates.map(t=>t.id===next.id?next:t):[...templates,next]
 });return next.id
}
export async function removeDashboardTemplate(userId:string,existing:DashboardLayoutTemplate){
 await mutate(userId,templates=>{
  if(JSON.stringify(templates.find(t=>t.id===existing.id))!==JSON.stringify(existing))throw Error('Макет изменился в другом окне / Макет змінився в іншому вікні')
  return templates.filter(t=>t.id!==existing.id)
 })
}
async function mutate(userId:string,change:(items:DashboardLayoutTemplate[])=>DashboardLayoutTemplate[]){
 await db.transaction('rw',db.settings,async()=>{
  const settings=await db.settings.where('userId').equals(userId).first()
  if(!settings||useAppStore.getState().userId!==userId)throw Error('Профиль изменился / Профіль змінився')
  const next=cleanDashboardTemplates(change(settings.dashboardLayoutTemplates??[]))
  await db.settings.update(settings.id,{dashboardLayoutTemplates:next})
  if(useAppStore.getState().userId!==userId)throw Error('Профиль изменился / Профіль змінився')
 })
}
