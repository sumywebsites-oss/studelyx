import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import { MoodDayEditor } from './MoodDayEditor'
import { moodEmoji } from '../services/moods'
import { homeworkCalendarDate, homeworkCalendarTime, homeworkOnCalendar } from '../services/homeworkCalendar'
import { homeworkTitle, homeworkStatusText, homeworkTimeLabel } from '../services/homeworkModel'
import { useEffect, useState, type CSSProperties } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Columns3, List, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { getDayOfWeek, localDateKey, resolveLessonsForDate } from '../services/schedule'
import { arrangeCalendarEntries } from '../services/calendarLayout'
import { clock, minute } from '../services/scheduleModel'
import { useNow } from '../hooks/useNow'
import { ScheduleViewPicker } from './ScheduleViewPicker'
import { ScheduleActionsMenu } from './ScheduleActionsMenu'
import { Modal } from './Modal'
import type { BellPeriod, Homework, ResolvedLesson, ScheduleException, ScheduleLesson, SchedulePreferences, SchoolCalendarDay, SchoolEvent, Subject } from '../types'
import './ScheduleCalendarPanel.css'

interface Props {
  lessons: ScheduleLesson[]; periods: BellPeriod[]; subjects: Subject[]; exceptions: ScheduleException[];
  calendar: SchoolCalendarDay[]; events: SchoolEvent[]; homework: Homework[]; preferences: SchedulePreferences;
  activeTemplateId: string; onDetails: (l: ResolvedLesson) => void; onChange: (date: string) => void;
  onCalendar: (date: string) => void; onManageEvents: () => void; onPlanner: () => void; onHistory: () => void;
}
type Entry = { id: string; title: string; subtitle?: string; color: string; start: number; end: number; lesson?: ResolvedLesson; event?: SchoolEvent; homework?: Homework }
const specialLabels: Record<SchoolCalendarDay['type'], string> = {holiday:'Свято',vacation:'Канікули',weekend:'Вихідний',remote:'Дистанційне навчання',shortened:'Скорочений день','no-lessons':'Без уроків'}
const eventLabels: Record<SchoolEvent['type'],string> = {holiday:'Свято',vacation:'Канікули',exam:'Іспит',school:'Шкільна подія',personal:'Особиста подія'}
const safeColor = (color?: string) => /^#[0-9a-f]{6}$/i.test(color ?? '') ? color! : '#5698df'
const allDay = (e: SchoolEvent) => (!e.startTime || e.startTime === '00:00') && (!e.endTime || e.endTime === '23:59')
const dateLabel = (key: string) => new Date(key+'T12:00:00').toLocaleDateString('uk-UA',{day:'numeric',month:'long',year:'numeric'})
export function ScheduleCalendarPanel(p: Props) {
  const now=useNow(), today=localDateKey(now)
  const [params]=useSearchParams(), requestedDate=params.get('date')
  const validRequestedDate=requestedDate&&/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)&&Number.isFinite(Date.parse(requestedDate+'T12:00:00'))&&localDateKey(new Date(requestedDate+'T12:00:00'))===requestedDate?requestedDate:undefined
  const userId=useAppStore(s=>s.userId)!
  const moods=useLiveQuery(()=>db.moods.where('userId').equals(userId).toArray(),[userId],[])
  const mark=(key:string)=>moodEmoji(moods.find(m=>m.date===key)?.mood)
  const [cursor,setCursor]=useState(validRequestedDate||localDateKey()), [view,setView]=useState<'day'|'week'|'month'>(()=>validRequestedDate||window.innerWidth<700?'day':'week')
  useEffect(()=>{if(validRequestedDate){setCursor(validRequestedDate);setView('day')}},[validRequestedDate])
  const [detail,setDetail]=useState<{event?:SchoolEvent;homework?:Homework;meal?:Entry}>()
  const selected=new Date(cursor+'T12:00:00'), first=new Date(selected)
  if(view==='month') first.setDate(1)
  if(view!=='day') first.setDate(first.getDate()-(getDayOfWeek(first)-p.preferences.firstDay+7)%7)
  const dates=Array.from({length:view==='day'?1:view==='week'?7:42},(_,i)=>{const d=new Date(first);d.setDate(d.getDate()+i);return d})
  const days=dates.map(date=>{
    const key=localDateKey(date), lessons=resolveLessonsForDate(key===today?now:new Date(key+'T00:00:00'),p.lessons,p.periods,p.subjects,p.exceptions,p.calendar,p.events,p.activeTemplateId)
    const events=p.events.filter(e=>e.startDate<=key&&e.endDate>=key), special=p.calendar.find(c=>c.date===key)
    const homework=p.homework.filter(h=>homeworkCalendarDate(h)===key&&homeworkOnCalendar(h))
    const entries: Entry[]=lessons.map(l=>({id:l.id,title:l.subject?.nameUk??'Урок',subtitle:[p.preferences.showTeacher&&l.teacher,p.preferences.showRoom&&l.classroom&&'Каб. '+l.classroom].filter(Boolean).join(' · '),color:safeColor(p.preferences.showColor?l.color:undefined),start:minute(l.startTime),end:minute(l.endTime),lesson:l}))
    for(const event of events.filter(e=>!allDay(e))) entries.push({id:event.id,title:event.title,subtitle:eventLabels[event.type],color:safeColor(event.color),start:event.startDate===key?minute(event.startTime??'00:00'):0,end:event.endDate===key?minute(event.endTime??'23:59'):1440,event})
    for(const task of homework) {
      const time=homeworkCalendarTime(task)
      // A deadline is a point in time. The display reserves a short label band,
      // not an estimated duration; only the exact due time is shown to the user.
      if(time)entries.push({id:'homework-'+task.id,title:homeworkTitle(task),subtitle:'ДЗ · '+(p.subjects.find(s=>s.id===task.subjectId)?.nameUk??'Завдання'),color:'#b499e1',start:minute(time),end:Math.min(1440,minute(time)+30),homework:task})
    }
    if(p.preferences.showMeals && lessons.length) for(const meal of p.preferences.meals.filter(m=>m.days.includes(getDayOfWeek(date)))) entries.push({id:'meal-'+meal.id,title:meal.title,subtitle:'Харчування',color:'#57b99e',start:minute(meal.startTime),end:minute(meal.endTime)})
    return {date,key,lessons,events,special,homework,entries}
  })
  const intervals=days.flatMap(d=>d.entries), start=Math.max(0,Math.floor(Math.min(7*60,...intervals.map(e=>e.start))/60)*60), end=Math.min(1440,Math.ceil(Math.max(17*60,...intervals.map(e=>e.end))/60)*60)
  const scale=p.preferences.density==='small'?1.8:2.4, height=(end-start)*scale, nowMinutes=now.getHours()*60+now.getMinutes()+now.getSeconds()/60
  const openDay=(key:string)=>{setCursor(key);setView('day')}
  const shift=(direction:number)=>{const next=new Date(selected);if(view==='month'){next.setDate(1);next.setMonth(next.getMonth()+direction)}else next.setDate(next.getDate()+direction*(view==='week'?7:1));setCursor(localDateKey(next))}
  const openEntry=(entry:Entry)=>entry.lesson?p.onDetails(entry.lesson):setDetail(entry.homework?{homework:entry.homework}:entry.event?{event:entry.event}:{meal:entry})
  const columns={gridTemplateColumns:`56px repeat(${dates.length},minmax(${view==='day'?200:152}px,1fr))`} as CSSProperties
  const eventChip=(event:SchoolEvent)=><button type="button" key={event.id} className="calendar-chip event-chip" style={{'--event-color':safeColor(event.color)} as CSSProperties} onClick={()=>setDetail({event})} title={event.title}>{event.title}</button>
  const homeworkChip=(h:Homework)=><button type="button" key={h.id} className={'calendar-chip homework-chip'+((h.status==='done'||h.debtDisposition==='submitted')?' is-done':'')} onClick={()=>setDetail({homework:h})} data-homework-id={h.id} title={homeworkTitle(h)}>{(h.status==='done'||h.debtDisposition==='submitted')?'✓':'ДЗ'}{homeworkCalendarTime(h)?' · '+homeworkCalendarTime(h):''} · {homeworkTitle(h)}</button>
  return <section className="schedule-calendar-v2 card">
    <header className="calendar-toolbar">
      <div className="calendar-period"><button className="icon-button" aria-label="Попередній період" onClick={()=>shift(-1)}><ChevronLeft size={17}/></button><button className="icon-button" aria-label="Наступний період" onClick={()=>shift(1)}><ChevronRight size={17}/></button><h2>{view==='day'?dateLabel(cursor):selected.toLocaleDateString('uk-UA',{month:'long',year:'numeric'})}</h2></div>
      <div className="calendar-tools"><button className="secondary-button" onClick={()=>setCursor(today)}>Сьогодні</button><ScheduleViewPicker value={view} onChange={setView} label="Вигляд календаря" options={[{value:'day',label:'День',icon:<List size={16}/>},{value:'week',label:'Тиждень',icon:<Columns3 size={16}/>},{value:'month',label:'Місяць',icon:<CalendarDays size={16}/>}]} />
      <ScheduleActionsMenu label={<><Plus size={16}/>Створити / керувати</>}><div className="schedule-actions-popover"><small>{dateLabel(cursor)}</small><button onClick={()=>p.onChange(cursor)}>Заміна або скасування уроку</button><button onClick={()=>p.onCalendar(cursor)}>Особливий навчальний день</button><button onClick={p.onManageEvents}>Події та канікули</button><button onClick={p.onPlanner}>Навчальний планер</button><button onClick={p.onHistory}>Зміни й особливі дні</button></div></ScheduleActionsMenu></div>
    </header>
    <details className="calendar-mood-control" key={cursor}><summary>{mark(cursor)||'○'} Настрій дня · {dateLabel(cursor)}</summary><MoodDayEditor key={userId+cursor} userId={userId} date={cursor}/></details>
    <p className="calendar-caption">Натисни урок, ДЗ або подію, щоб відкрити деталі. ДЗ із точним терміном показано на часовій сітці; без часу — у рядку «Весь день».</p>
    {view==='month'?<div className="calendar-month-scroll"><div className="calendar-month-grid" role="grid" aria-label="Календар на місяць">
      {dates.slice(0,7).map(d=><div role="columnheader" className="calendar-weekday" key={getDayOfWeek(d)}>{d.toLocaleDateString('uk-UA',{weekday:'short'})}</div>)}
      {days.map(d=>{const count=d.entries.filter(e=>!e.homework).length+d.events.filter(allDay).length+d.homework.length+(d.special?1:0);return <div role="gridcell" key={d.key} className={'calendar-month-day'+(d.date.getMonth()!==selected.getMonth()?' outside-month':'')+(d.key===today?' is-today':'')} data-calendar-date={d.key}>
        <button className="calendar-date-button" aria-label={dateLabel(d.key)} aria-current={d.key===today?'date':undefined} onClick={()=>openDay(d.key)}>{d.date.getDate()} <i className="calendar-mood-mark">{mark(d.key)}</i>{d.key===today&&<small>Сьогодні</small>}</button>
        {d.special&&<button className="calendar-chip special-chip" onClick={()=>p.onCalendar(d.key)}>{d.special.title||specialLabels[d.special.type]}</button>}
        {d.events.filter(allDay).slice(0,1).map(eventChip)}
        {d.entries.filter(e=>!e.homework).slice(0,2).map(entry=><button type="button" className="calendar-chip lesson-chip" key={entry.id} style={{'--event-color':entry.color} as CSSProperties} onClick={()=>openEntry(entry)} title={entry.title}>{clock(entry.start)} {entry.title}</button>)}
        {d.homework.slice(0,1).map(homeworkChip)}
        {count>(d.special?1:0)+Math.min(1,d.events.filter(allDay).length)+Math.min(2,d.entries.filter(e=>!e.homework).length)+Math.min(1,d.homework.length)&&<button className="calendar-more" onClick={()=>openDay(d.key)}>Усі події · {count}</button>}
      </div>})}
    </div></div>:<div className="calendar-time-scroll" key={view} tabIndex={0} aria-label="Часова сітка календаря">
      <div className="calendar-time-inner" style={{minWidth:view==='day'?0:56+dates.length*152}}>
        <div className="calendar-time-header" style={columns}><div className="calendar-time-zone">Час</div>{days.map(d=><button key={d.key} className={'calendar-column-date'+(d.key===today?' is-today':'')} aria-label={dateLabel(d.key)} onClick={()=>openDay(d.key)}><span>{d.date.toLocaleDateString('uk-UA',{weekday:'short'})}</span><strong>{d.date.getDate()} <i className="calendar-mood-mark">{mark(d.key)}</i></strong>{d.key===today&&<small>Сьогодні</small>}</button>)}</div>
        <div className="calendar-all-day" style={columns}><small>Весь<br/>день</small>{days.map(d=><div className="calendar-all-day-cell" key={d.key} data-calendar-date={d.key}>
          {d.special&&<button className="calendar-chip special-chip" onClick={()=>p.onCalendar(d.key)}>{d.special.title||specialLabels[d.special.type]}</button>}
          {d.events.filter(allDay).map(eventChip)}{d.homework.filter(h=>!homeworkCalendarTime(h)).map(homeworkChip)}
        </div>)}</div>
        <div className="calendar-time-body" style={columns}>
          <div className="calendar-time-axis" style={{height}}>{Array.from({length:(end-start)/60},(_,i)=><span key={i} style={{top:i*60*scale}}>{clock(start+i*60)}</span>)}</div>
          {days.map(d=><div className={'calendar-time-column'+(d.key===today?' is-today':'')} style={{height,backgroundSize:`100% ${30*scale}px`}} key={d.key} data-calendar-date={d.key}>
            {!d.entries.length&&<p className="calendar-empty-day">Немає уроків<br/>або подій</p>}
            {arrangeCalendarEntries(d.entries).map(entry=><button type="button" key={entry.id} className={'calendar-time-entry'+(entry.homework?' is-homework'+((entry.homework.status==='done'||entry.homework.debtDisposition==='submitted')?' is-done':''):entry.lesson?' is-lesson':entry.event?' is-event':' is-meal')} onClick={()=>openEntry(entry)} data-homework-id={entry.homework?.id} aria-label={entry.homework?`ДЗ до ${clock(entry.start)} · ${entry.title}`:`${clock(entry.start)}–${entry.end===1440?'24:00':clock(entry.end)} · ${entry.title}`} title={`${entry.title} · ${entry.subtitle??''}`} style={{top:(entry.start-start)*scale,height:Math.max(2,(entry.end-entry.start)*scale-2),left:`calc(${entry.column/entry.columns*100}% + 3px)`,width:`calc(${100/entry.columns}% - 6px)`,'--event-color':entry.color} as CSSProperties}>
              <small>{entry.homework?'ДЗ до '+clock(entry.start):clock(entry.start)+'–'+(entry.end===1440?'24:00':clock(entry.end))}</small><strong>{entry.title}</strong>{entry.subtitle&&<span>{entry.subtitle}</span>}
            </button>)}
            {d.key===today&&nowMinutes>=start&&nowMinutes<end&&<div className="calendar-now" style={{top:(nowMinutes-start)*scale}} aria-label="Поточний час"><span/></div>}
          </div>)}
        </div>
      </div>
    </div>}
    <Modal open={!!detail} title={detail?.event?.title??(detail?.homework?'Домашнє завдання':detail?.meal?.title??'Подія')} onClose={()=>setDetail(undefined)} className="schedule-dialog">
      <div className="calendar-event-detail">
        {detail?.event&&<><span className="calendar-detail-kind">{eventLabels[detail.event.type]}</span><p>{dateLabel(detail.event.startDate)} · {detail.event.startTime??'00:00'}<br/>— {dateLabel(detail.event.endDate)} · {detail.event.endTime??'23:59'}</p><button className="secondary-button" onClick={()=>{setDetail(undefined);p.onManageEvents()}}>Керувати подіями та канікулами</button></>}
        {detail?.homework&&<><span className="calendar-detail-kind">{p.subjects.find(s=>s.id===detail.homework?.subjectId)?.nameUk} · До {homeworkCalendarDate(detail.homework)?dateLabel(homeworkCalendarDate(detail.homework)!):'—'} {homeworkCalendarTime(detail.homework)||''}</span><h3>{homeworkTitle(detail.homework)}</h3><p className="calendar-homework-text">{detail.homework.description}</p><span>{homeworkStatusText(detail.homework,'uk')} · {homeworkTimeLabel(detail.homework,now)}</span><Link className="primary-button" to={'/homework?task='+encodeURIComponent(detail.homework.id)}>Відкрити завдання</Link></>}
        {detail?.meal&&<><span className="calendar-detail-kind">Харчування</span><p>{clock(detail.meal.start)}–{clock(detail.meal.end)}</p><p>Час і дні харчування можна змінити в налаштуваннях розкладу.</p></>}
      </div>
    </Modal>
  </section>
}
