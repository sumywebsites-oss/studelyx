import { Switch } from './Switch'
import { useEffect, useState, type ReactNode } from 'react'
import {SettingsCanvas} from './SettingsCanvas'
import { Bell, CalendarDays, Check, LayoutGrid, Plus, Trash2, Utensils } from 'lucide-react'
import { Modal } from './Modal'
import { defaultSchedulePreferences, minute } from '../services/scheduleModel'
import type { SchedulePreferences, UserSettings } from '../types'
import './ScheduleDialogs.css'
import { LessonSoundSettings } from './LessonSoundSettings'
import { normalizeLessonSounds } from '../services/lessonSoundModel'
import {refreshNotificationSchedule} from '../services/notifications'
import {LessonEndReminderSettings} from './LessonEndReminderSettings'
import {normalizeLessonEndMinutes} from '../services/lessonEndReminders'

const names=['Пн','Вт','Ср','Чт','Пт','Сб','Нд']
function SectionBlocks({settings,section,embedded,children}:{settings:UserSettings;section:string;embedded:boolean;children:ReactNode}){
 return embedded?<SettingsCanvas userId={settings.userId} scope={'schedule-'+section} language={settings.language}>{children}</SettingsCanvas>:<>{children}</>
}
function SettingSwitch({label,description,checked,onChange}:{label:string;description?:string;checked:boolean;onChange:(value:boolean)=>void}) {
  return <label className="schedule-setting-switch"><span><strong>{label}</strong>{description&&<small>{description}</small>}</span><Switch checked={checked} onChange={e=>onChange(e.target.checked)}/></label>
}
export function ScheduleSettingsDialog({ settings, onClose, onSave, initialSection, navigationKey, embedded = false }: { settings: UserSettings; onClose: () => void; initialSection?: string; navigationKey?: string; embedded?: boolean; onSave: (p: SchedulePreferences, notifications: Pick<UserSettings,'lessonNotifications'|'lessonEndReminderMinutes'|'breakNotifications'|'notificationMinutes'|'showCountdown'|'lessonBellSound'|'lessonBellAnimation'|'lessonTimerMode'|'lessonSounds'>) => Promise<void> }) {
  const [value,setValue]=useState<SchedulePreferences>({...defaultSchedulePreferences,days:settings.showSaturday?[1,2,3,4,5,6]:[1,2,3,4,5],...settings.schedulePreferences})
  const [notifications,setNotifications]=useState({lessonNotifications:!!settings.lessonNotifications,lessonEndReminderMinutes:normalizeLessonEndMinutes(settings.lessonEndReminderMinutes),breakNotifications:!!settings.breakNotifications,notificationMinutes:settings.notificationMinutes??5,showCountdown:settings.showCountdown!==false,lessonBellSound:!!settings.lessonBellSound,lessonBellAnimation:settings.lessonBellAnimation!==false,lessonTimerMode:settings.lessonTimerMode??'remaining',lessonSounds:normalizeLessonSounds(settings.lessonSounds)})
  const [audioBusy,setAudioBusy]=useState(false)
  const [section,setSection]=useState(initialSection === 'notifications' ? 'notifications' : 'general'),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{if(initialSection&&['general','appearance','notifications','meals'].includes(initialSection))setSection(initialSection)},[initialSection,navigationKey])
  const flags={showNumber:['Номер уроку','Порядок уроку перед часом'],showTeacher:['Учитель','Ім’я під назвою предмета'],showRoom:['Кабінет','Місце проведення уроку'],showMaterials:['Матеріали','Книжки всередині картки поточного уроку'],showHomework:['Кількість ДЗ','Позначка невиконаних завдань'],showOnline:['Онлайн-посилання','Кнопка приєднання до уроку'],showColor:['Колір предмета','Кольоровий акцент картки'],showEmpty:['Порожні місця','Вільні слоти у табличному вигляді'],showMeals:['Харчування','Окремий час у розкладі й календарі']} as const
  const sections=[{id:'general',label:'Основне',icon:CalendarDays},{id:'appearance',label:'Вигляд',icon:LayoutGrid},{id:'notifications',label:'Нагадування',icon:Bell},{id:'meals',label:'Харчування',icon:Utensils}]
  const changeMeal=(id:string,patch:Partial<SchedulePreferences['meals'][number]>)=>setValue(v=>({...v,meals:v.meals.map(m=>m.id===id?{...m,...patch}:m)}))
  const form = <form onSubmit={e=>{e.preventDefault();if(busy||audioBusy)return;setBusy(true);setError('');void(async()=>{
      const remindersOnly = embedded && initialSection === 'notifications';
      if(!remindersOnly && !value.days.length)throw new Error('Обери хоча б один навчальний день.')
      for(const [key,min,max] of [['maxLessons',1,30],['lessonMinutes',1,240],['breakMinutes',0,180]] as const) if(!remindersOnly && (!Number.isInteger(value[key])||value[key]<min||value[key]>max)){setSection('general');throw new Error('Перевір кількість і тривалість уроків та перерв.')}
      if((!embedded || remindersOnly) && (!Number.isInteger(notifications.notificationMinutes)||notifications.notificationMinutes<1||notifications.notificationMinutes>180)){setSection('notifications');throw new Error('Нагадування: від 1 до 180 хвилин.')}
      for(const m of value.meals)if(!remindersOnly && (!m.title.trim()||!m.days.length||minute(m.endTime)<=minute(m.startTime))){setSection('meals');throw new Error('Перевір назву, дні та час харчування.')}
      await onSave(value,notifications);void refreshNotificationSchedule(settings.userId,settings.language).catch(()=>undefined);onClose()
    })().catch(e=>setError(e.message)).finally(()=>setBusy(false))}}>
      <div className="schedule-settings-layout"><nav className="schedule-settings-nav" aria-label="Розділи налаштувань">{sections.map(({id,label,icon:Icon})=><button type="button" key={id} disabled={audioBusy} aria-current={section===id?'page':undefined} onClick={()=>setSection(id)}><Icon size={17}/>{label}</button>)}</nav>
      <div className="schedule-settings-content">
        {section==='general'&&<><header><h3>Навчальний тиждень</h3><p>Обери дні та значення для нових уроків. Наявні дзвінки не зміняться.</p></header>
          <SectionBlocks settings={settings} section="general" embedded={embedded}>
          <fieldset className="schedule-fieldset" data-settings-block="days" data-settings-title="Навчальні дні"><legend>Навчальні дні</legend><div className="schedule-day-toggles">{names.map((n,i)=><button type="button" key={n} aria-pressed={value.days.includes(i+1)} onClick={()=>setValue(v=>({...v,days:v.days.includes(i+1)?v.days.filter(d=>d!==i+1):[...v.days,i+1].sort()}))}>{n}</button>)}</div></fieldset>
          <div className="schedule-settings-fields" data-settings-block="duration" data-settings-title="Тривалість і порядок"><label>Починати тиждень з<select value={value.firstDay} onChange={e=>setValue(v=>({...v,firstDay:Number(e.target.value)}))}>{names.map((n,i)=><option key={n} value={i+1}>{n}</option>)}</select></label>
          {([['maxLessons','Максимум уроків',1,30],['lessonMinutes','Тривалість уроку, хв',1,240],['breakMinutes','Типова перерва, хв',0,180]] as const).map(([key,label,min,max])=><label key={key}>{label}<input type="number" min={min} max={max} required value={value[key]} onChange={e=>setValue(v=>({...v,[key]:Number(e.target.value)}))}/></label>)}</div>
          </SectionBlocks>
        </>}
        {section==='appearance'&&<><header><h3>Що показувати в розкладі</h3><p>Залиши потрібну інформацію. Вигляд зберігається окремо для комп’ютера, планшета та телефона.</p></header>
          <SectionBlocks settings={settings} section="appearance" embedded={embedded}>
          <label className="schedule-density-field" data-settings-block="timer" data-settings-title="Таймер уроку">Таймер уроку<select value={notifications.lessonTimerMode} onChange={e=>setNotifications(v=>({...v,lessonTimerMode:e.target.value as 'remaining'|'elapsed'|'both'}))}><option value="remaining">Залишилось</option><option value="elapsed">Минуло</option><option value="both">Минуло та залишилось</option></select></label>
          <label className="schedule-density-field" data-settings-block="density" data-settings-title="Щільність карток">Щільність карток<select value={value.density} onChange={e=>setValue(v=>({...v,density:e.target.value as SchedulePreferences['density']}))}><option value="normal">Звичайна</option><option value="small">Компактна</option></select></label>
          <div className="schedule-switch-list" data-settings-block="fields" data-settings-title="Поля картки"><SettingSwitch label="Відлік до уроку й завершення" description="Години, хвилини та секунди в картці уроку" checked={notifications.showCountdown} onChange={checked=>setNotifications(v=>({...v,showCountdown:checked}))}/>{Object.entries(flags).map(([key,[label,description]])=><SettingSwitch key={key} label={label} description={description} checked={value[key as keyof typeof flags]} onChange={checked=>setValue(v=>({...v,[key]:checked}))}/>)}</div>
          </SectionBlocks>
        </>}
        {section==='notifications'&&<><header><h3>Нагадування без зайвого шуму</h3><p>Обери, коли застосунок має нагадати про заняття.</p></header><SectionBlocks settings={settings} section="notifications" embedded={embedded}><div className="schedule-switch-list" data-settings-block="events" data-settings-title="Події та сигнали">
          <SettingSwitch label="Звук шкільного дзвінка" description="Власні сигнали, поки вікно активне; у фоні — системні сповіщення, якщо дозволені" checked={notifications.lessonBellSound} onChange={checked=>setNotifications(v=>({...v,lessonBellSound:checked}))}/>
          <SettingSwitch label="Анімація дзвоника" description="Візуальний сигнал про початок або завершення уроку; враховує зменшення руху" checked={notifications.lessonBellAnimation} onChange={checked=>setNotifications(v=>({...v,lessonBellAnimation:checked}))}/>
          <SettingSwitch label="Перед початком уроку" description="Нагадати про наступне заняття" checked={notifications.lessonNotifications} onChange={checked=>setNotifications(v=>({...v,lessonNotifications:checked}))}/>
          <SettingSwitch label="Початок перерви" description="Сповістити після завершення уроку" checked={notifications.breakNotifications} onChange={checked=>setNotifications(v=>({...v,breakNotifications:checked}))}/></div>
          <div data-settings-block="end-reminders" data-settings-title="До завершення уроку"><LessonEndReminderSettings language={settings.language} value={notifications.lessonEndReminderMinutes} onChange={lessonEndReminderMinutes=>setNotifications(v=>({...v,lessonEndReminderMinutes}))}/></div>
          <div data-settings-block="sounds" data-settings-title="Звуки дзвінків"><LessonSoundSettings onLoadingChange={setAudioBusy} disabled={!notifications.lessonBellSound} value={notifications.lessonSounds} onChange={lessonSounds=>setNotifications(v=>({...v,lessonSounds}))}/></div>
          <label className="schedule-density-field" data-settings-block="before-lesson" data-settings-title="До початку уроку">За скільки хвилин до уроку<input type="number" min={1} max={180} required disabled={!notifications.lessonNotifications} value={notifications.notificationMinutes} onChange={e=>setNotifications(v=>({...v,notificationMinutes:Number(e.target.value)}))}/></label>
          <p className="schedule-inline-note" data-settings-block="help" data-settings-title="Дозволи сповіщень"><Bell size={18}/>Потрібен дозвіл браузера або Windows на сповіщення. У закритому браузері таймери не гарантуються. Браузер не повідомляє стан системного «Не турбувати»: для власних звуків увімкни тишу тут.</p>
          </SectionBlocks>
        </>}
        {section==='meals'&&<><header><h3>Час для перерви на їжу</h3><p>Харчування має власний час і не займає номер уроку.</p></header>
          <SectionBlocks settings={settings} section="meals" embedded={embedded}><div data-settings-block="meals" data-settings-title="Час і дні харчування">
          {!value.meals.length&&<div className="schedule-dialog-empty"><Utensils size={28}/><strong>Харчування ще не налаштовано</strong><p>Додай сніданок або обід і вибери дні.</p></div>}
          {value.meals.map(m=><section className="schedule-meal-editor" key={m.id}><div className="schedule-meal-heading"><label>Назва<input aria-label="Назва харчування" required maxLength={100} value={m.title} onChange={e=>changeMeal(m.id,{title:e.target.value})}/></label><button type="button" className="icon-button" aria-label="Прибрати харчування" onClick={()=>setValue(v=>({...v,meals:v.meals.filter(x=>x.id!==m.id)}))}><Trash2 size={16}/></button></div>
            <div className="schedule-settings-fields"><label>Початок<input aria-label="Початок харчування" type="time" required value={m.startTime} onChange={e=>changeMeal(m.id,{startTime:e.target.value})}/></label><label>Завершення<input aria-label="Кінець харчування" type="time" required value={m.endTime} onChange={e=>changeMeal(m.id,{endTime:e.target.value})}/></label></div>
            <div className="schedule-day-toggles" aria-label="Дні харчування">{names.map((n,i)=><button type="button" aria-pressed={m.days.includes(i+1)} key={n} onClick={()=>changeMeal(m.id,{days:m.days.includes(i+1)?m.days.filter(d=>d!==i+1):[...m.days,i+1]})}>{n}</button>)}</div>
          </section>)}
          <button type="button" className="secondary-button" onClick={()=>setValue(v=>({...v,meals:[...v.meals,{id:crypto.randomUUID(),title:'Обід',days:[...v.days],startTime:'12:00',endTime:'12:20'}]}))}><Plus size={16}/>Додати харчування</button>
          </div></SectionBlocks>
        </>}
      </div></div>
      <footer className="schedule-settings-footer">{error&&<p className="schedule-error" role="alert">{error}</p>}<span>Зміни застосуються після збереження</span>{!embedded&&<button type="button" className="secondary-button" disabled={busy||audioBusy} onClick={onClose}>Скасувати</button>}<button className="primary-button" disabled={busy||audioBusy}><Check size={16}/>{busy?'Збереження…':'Зберегти'}</button></footer>
    </form>
  return embedded ? <div className="schedule-settings-dialog schedule-settings-embedded">{form}</div> : <Modal open title="Налаштування розкладу" onClose={()=>!busy&&!audioBusy&&onClose()} wide className="schedule-settings-dialog">{form}</Modal>
}
