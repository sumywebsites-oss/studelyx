import type {UserSettings} from '../types/index.ts'
import {validDebtReminders,debtReminderPreferences} from './debtReminderModel.ts'
import {cleanDashboardTemplates,validDashboardTemplates} from './dashboardTemplatesModel.ts'
import {normalizeLessonEndMinutes,validLessonEndMinutes} from './lessonEndReminders.ts'
import {cleanSettingsLayouts,validSettingsLayouts} from './settingsLayoutModel.ts'
import {normalizeDashboardCanvas} from './dashboardCanvas.ts'
import {MAX_CANVAS_DOCUMENT_LENGTH,stillWallpaper} from './dashboardBackground.ts'
import {DASHBOARD_ITEM_IDS,DASHBOARD_WIDGET_IDS,DASHBOARD_SECTION_IDS,completeDashboardPlacements} from './dashboardLayout.ts'

export const SETTINGS_GROUPS=['general','appearance','schedule','notifications','layout'] as const
export type SettingsGroup=typeof SETTINGS_GROUPS[number]
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const bool=(v:unknown)=>typeof v==='boolean'
const number=(min:number,max:number)=>(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max
const oneOf=(...values:unknown[])=>(v:unknown)=>values.includes(v)
const short=(v:unknown)=>typeof v==='string'&&v.length<=160
const color=(v:unknown)=>typeof v==='string'&&/^#[\da-f]{6}$/i.test(v)
const time=(v:unknown)=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const days=(v:unknown)=>Array.isArray(v)&&v.length<=7&&v.every(d=>Number.isInteger(d)&&d>=1&&d<=7)
const views=['day','cards','table','week','timeline','compact']
const prefs=(v:unknown)=>object(v)&&days(v.days)&&number(1,7)(v.firstDay)&&Number.isInteger(v.firstDay)&&number(1,30)(v.maxLessons)&&number(1,180)(v.lessonMinutes)&&number(0,120)(v.breakMinutes)&&['showTeacher','showRoom','showNumber','showMaterials','showHomework','showOnline','showColor','showEmpty','showMeals'].every(k=>bool(v[k]))&&oneOf('normal','small')(v.density)&&object(v.views)&&Object.entries(v.views).every(([k,val])=>['desktop','tablet','mobile'].includes(k)&&views.includes(String(val)))&&oneOf('table','cards','timeline','compact')(v.bellView)&&(v.bellViews===undefined||(object(v.bellViews)&&Object.entries(v.bellViews).every(([k,val])=>['desktop','tablet','mobile'].includes(k)&&['table','cards','timeline','compact'].includes(String(val)))))&&Array.isArray(v.meals)&&v.meals.length<=50&&v.meals.every(m=>object(m)&&short(m.id)&&short(m.title)&&days(m.days)&&time(m.startTime)&&time(m.endTime)&&String(m.startTime)<String(m.endTime))
const sounds=(v:unknown)=>object(v)&&['start','end','break'].every(k=>['bell','chime','soft','off'].includes(String(v[k])))&&number(0,100)(v.volume)&&bool(v.quiet)&&bool(v.quietHours)&&time(v.quietStart)&&time(v.quietEnd)&&v.custom===undefined
type Rule=[SettingsGroup,(v:unknown)=>boolean]
const ids=(allowed:readonly string[])=>(v:unknown)=>Array.isArray(v)&&v.length<=allowed.length&&v.every(id=>typeof id==='string'&&allowed.includes(id))
const sizes=(allowed:readonly string[])=>(v:unknown)=>object(v)&&Object.entries(v).every(([id,size])=>allowed.includes(id)&&['small','normal','large'].includes(String(size)))
const rules:Partial<Record<keyof UserSettings,Rule>>={
 dashboardCanvas:['layout',v=>object(v)&&JSON.stringify(v).length<=MAX_CANVAS_DOCUMENT_LENGTH],
 dashboardWidgetOrder:['layout',ids(DASHBOARD_WIDGET_IDS)],dashboardHiddenWidgets:['layout',ids(DASHBOARD_WIDGET_IDS)],dashboardWidgetSizes:['layout',sizes(DASHBOARD_WIDGET_IDS)],
 dashboardSectionOrder:['layout',ids(DASHBOARD_SECTION_IDS)],dashboardHiddenSections:['layout',ids(DASHBOARD_SECTION_IDS)],dashboardSectionSizes:['layout',sizes(DASHBOARD_SECTION_IDS)],
 dashboardPlacements:['layout',v=>object(v)&&Object.entries(v).every(([id,p])=>DASHBOARD_ITEM_IDS.includes(id as typeof DASHBOARD_ITEM_IDS[number])&&object(p)&&['x','y','w','h'].every(key=>number(0,10000)(p[key])))],
 settingsLayouts:['layout',validSettingsLayouts],
 lessonEndReminderMinutes:['notifications',validLessonEndMinutes],
 dashboardLayoutTemplates:['layout',validDashboardTemplates],
 clockStyle:['general',oneOf('digital','analog','tiles')],
 sidebarAutoHide:['layout',bool],
 seasonalDecorations:['appearance',bool],
 seasonalEffects:['appearance',bool],
 language:['general',oneOf('ru','uk','en','de','es')],timeFormat:['general',oneOf('12h','24h')],weekStartsOn:['general',oneOf(0,1)],showSeconds:['general',bool],
 theme:['appearance',oneOf('dark','light','system')],fontFamily:['appearance',short],fontVariant:['appearance',oneOf('normal','bold','italic','oblique')],fontRendering:['appearance',oneOf('balanced','legible')],fontSize:['appearance',oneOf('small','normal','large')],uiScale:['appearance',number(80,125)],reducedMotion:['appearance',bool],accentColor:['appearance',color],surfaceColor:['appearance',color],gradientEnabled:['appearance',bool],gradientStart:['appearance',color],gradientEnd:['appearance',color],cornerRadius:['appearance',number(0,40)],
 showSaturday:['schedule',bool],showCountdown:['schedule',bool],schedulePlannerVisible:['schedule',bool],scheduleViewMode:['schedule',oneOf(...views)],lessonTimerMode:['schedule',oneOf('remaining','elapsed','both')],schedulePreferences:['schedule',prefs],
 lessonNotifications:['notifications',bool],breakNotifications:['notifications',bool],homeworkNotifications:['notifications',bool],newsNotifications:['notifications',bool],notificationMinutes:['notifications',number(0,60)],notificationSound:['notifications',bool],interfaceSounds:['notifications',bool],interfaceSoundVolume:['notifications',number(0,100)],lessonBellSound:['notifications',bool],lessonBellAnimation:['notifications',bool],lessonSounds:['notifications',sounds],debtReminders:['notifications',validDebtReminders],
 sidebarPosition:['layout',oneOf('left','right','top','bottom')],dashboardLayoutMode:['layout',oneOf('compact','custom')],homeworkView:['layout',oneOf('cards','list','compact','expanded')],
}
export function transferableSettings(input:unknown) {
 if(!object(input))throw new Error('Некоректні налаштування / Некорректные настройки')
 const groups=Object.fromEntries(SETTINGS_GROUPS.map(key=>[key,{}])) as Record<SettingsGroup,Partial<UserSettings>>
 const skipped:string[]=[]
 for(const [key,rule] of Object.entries(rules)){
  if(!Object.hasOwn(input,key))continue
  const [group,valid]=rule as Rule
  if(valid(input[key])){
   let value=JSON.parse(JSON.stringify(input[key]))
   if(key==='settingsLayouts')value=cleanSettingsLayouts(value)
   if(key==='dashboardCanvas'){value=normalizeDashboardCanvas(value);value.background=stillWallpaper(value.background)}
   if(key==='dashboardPlacements')value=completeDashboardPlacements(value)
   if(key==='dashboardLayoutTemplates')value=cleanDashboardTemplates(value).map(t=>({...t,layout:{...t.layout,canvas:{...t.layout.canvas!,background:stillWallpaper(t.layout.canvas!.background!)}}}))
   if(key==='debtReminders')value=debtReminderPreferences(value)
   if(key==='lessonEndReminderMinutes')value=normalizeLessonEndMinutes(value)
   if(key==='lessonSounds')value=Object.fromEntries(['start','end','break','volume','quiet','quietHours','quietStart','quietEnd'].map(k=>[k,value[k]]))
   if(key==='schedulePreferences'){
    value=Object.fromEntries(['days','firstDay','maxLessons','lessonMinutes','breakMinutes','showTeacher','showRoom','showNumber','showMaterials','showHomework','showOnline','showColor','showEmpty','showMeals','density','views','bellView','bellViews','meals'].filter(k=>value[k]!==undefined).map(k=>[k,value[k]]))
    value.meals=value.meals.map((m:Record<string,unknown>)=>Object.fromEntries(['id','title','days','startTime','endTime'].map(k=>[k,m[k]])))
   }
   Object.assign(groups[group],{[key]:value})
  }
  else skipped.push(key)
 }
 return {groups,skipped}
}
export function settingsTransferPatch(input:unknown,selected:SettingsGroup[]) {
 if(!selected.length||selected.some(k=>!SETTINGS_GROUPS.includes(k)))throw new Error('Оберіть розділи / Выберите разделы')
 const {groups}=transferableSettings(input)
 const patch=Object.assign({},...selected.map(key=>groups[key])) as Partial<UserSettings>
 if(!Object.keys(patch).length)throw new Error('Немає сумісних налаштувань / Нет совместимых настроек')
 return patch
}
export function settingsFile(settings:unknown,selected:SettingsGroup[]) {
 return {format:'studelyx-settings',version:1,exportedAt:new Date().toISOString(),settings:settingsTransferPatch(settings,selected)}
}
export function settingsSources(value:unknown) {
 if(!object(value))throw new Error('Файл не розпізнано / Файл не распознан')
 if(value.format==='studelyx-settings'&&value.version===1&&object(value.settings))return [{id:'settings',name:'Studelyx',settings:value.settings}]
 if(['Studelyx','Study8'].includes(String(value.app))&&Number.isInteger(value.version)&&Number(value.version)>=1&&Number(value.version)<=12&&Array.isArray(value.users)&&Array.isArray(value.settings)) {
  return value.settings.filter(s=>object(s)&&typeof s.userId==='string').map(s=>({id:String(s.id??s.userId),name:String(value.users instanceof Array?value.users.find(u=>object(u)&&u.id===s.userId)?.name??s.userId:s.userId).slice(0,160),settings:s as Record<string,unknown>}))
 }
 throw new Error('Потрібен файл налаштувань або резервна копія Studelyx / Нужен файл настроек или резервная копия Studelyx')
}
