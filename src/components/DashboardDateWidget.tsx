import {useMemo,useState} from 'react'
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-react'
import {Link} from 'react-router-dom'
import {localDateKey,resolveLessonsForDate} from '../services/schedule'
import {homeworkCalendarDate} from '../services/homeworkCalendar'
import {homeworkRemaining} from '../services/homeworkOverview'
import {homeworkTitle} from '../services/homeworkModel'
import {subjectName} from '../i18n'
import type {BellPeriod,DashboardWidgetSize,Homework,Language,ScheduleException,ScheduleLesson,SchoolCalendarDay,SchoolEvent,Subject} from '../types'
import './DashboardDateWidget.css'

interface Props {now:Date;size:DashboardWidgetSize;language:Language;onOpen:()=>void;homework:Homework[];lessons:ScheduleLesson[];periods:BellPeriod[];subjects:Subject[];exceptions:ScheduleException[];calendar:SchoolCalendarDay[];events:SchoolEvent[];templateId?:string}
export function DashboardDateWidget({now,size,language,onOpen,homework,lessons,periods,subjects,exceptions,calendar,events,templateId}:Props){
 const today=localDateKey(now),[selected,setSelected]=useState<string>(),[offset,setOffset]=useState(0),date=selected??today,ru=language==='ru',uk=language==='uk'
 const text=(r:string,u:string,e:string)=>ru?r:uk?u:e
 const days=useMemo(()=>{
  const first=new Date(today+'T12:00:00');if(size==='large'){first.setDate(1);first.setMonth(first.getMonth()+offset)}else first.setDate(first.getDate()+offset*7)
  first.setDate(first.getDate()-(first.getDay()+6)%7)
  return Array.from({length:size==='large'?42:7},(_,i)=>{const day=new Date(first);day.setDate(day.getDate()+i);const key=localDateKey(day),special=calendar.find(c=>c.date===key),bellId=special?.bellScheduleId??templateId
   return {key,day,lessons:resolveLessonsForDate(day,lessons,periods.filter(p=>p.templateId===bellId),subjects,exceptions,calendar,events),homework:homework.filter(h=>homeworkCalendarDate(h)===key&&homeworkRemaining(h)),events:events.filter(e=>e.startDate<=key&&e.endDate>=key),special}
  })
 },[today,size,offset,calendar,templateId,lessons,periods,subjects,exceptions,events,homework])
 const nearest=events.filter(e=>e.endDate>=today).sort((a,b)=>a.startDate.localeCompare(b.startDate))[0]
 const details=days.find(d=>d.key===date),anchor=new Date(today+'T12:00:00');anchor.setDate(1);anchor.setMonth(anchor.getMonth()+offset)
 if(size==='small')return <button type="button" className="dashboard-date-widget dashboard-date-minimal card" data-date-detail="small" onClick={onOpen}><CalendarDays size={20}/><strong>{now.toLocaleDateString(language,{day:'numeric',month:'long',weekday:'short'})}</strong>{nearest&&<span>{nearest.title}</span>}</button>
 const change=(delta:number)=>{setOffset(n=>n+delta);setSelected(undefined)}
 return <section className="dashboard-date-widget card" data-date-detail={size}>
  <header><button type="button" onClick={onOpen} aria-label={text('Открыть календарь','Відкрити календар','Open calendar')}><CalendarDays size={17}/><strong>{size==='large'?anchor.toLocaleDateString(language,{month:'long',year:'numeric'}):text('Неделя','Тиждень','Week')}</strong></button><div><button type="button" onClick={()=>change(-1)} aria-label={text('Предыдущий период','Попередній період','Previous period')}><ChevronLeft size={16}/></button><button type="button" onClick={()=>{setOffset(0);setSelected(undefined)}}>{text('Сегодня','Сьогодні','Today')}</button><button type="button" onClick={()=>change(1)} aria-label={text('Следующий период','Наступний період','Next period')}><ChevronRight size={16}/></button></div></header>
  <div className="dashboard-date-grid" role="group" aria-label={text('Даты','Дати','Dates')}>{days.map(d=><button type="button" key={d.key} data-date={d.key} data-today={d.key===today} data-outside={size==='large'&&d.day.getMonth()!==anchor.getMonth()} aria-pressed={d.key===date} title={`${d.day.toLocaleDateString(language)} · ${text('Уроки','Уроки','Lessons')}: ${d.lessons.length} · ${text('Задания','Завдання','Tasks')}: ${d.homework.length} · ${text('События','Події','Events')}: ${d.events.length}`} onClick={()=>setSelected(d.key)}><small>{d.day.toLocaleDateString(language,{weekday:'short'})}</small><b>{d.day.getDate()}</b><span className="dashboard-date-marks">{d.lessons.length>0&&<i data-kind="lesson"/>}{d.homework.length>0&&<i data-kind="homework"/>}{(d.events.length>0||d.special)&&<i data-kind="event"/>}</span></button>)}</div>
  {size==='large'&&<div className="dashboard-date-agenda"><strong>{new Date(date+'T12:00:00').toLocaleDateString(language,{day:'numeric',month:'long'})}</strong>{details?.special&&<span>{details.special.title}</span>}{details?.events.map(e=><Link to="/schedule" key={e.id}>{e.startTime&&e.startTime+' · '}{e.title}</Link>)}{details?.homework.map(h=><Link to={'/homework?task='+encodeURIComponent(h.id)} key={h.id}>ДЗ · {homeworkTitle(h,language)}</Link>)}{details?.lessons.map(l=><Link to="/schedule" key={l.id}>{l.startTime} · {subjectName(l.subject,language)}</Link>)}{(!details||(!details.events.length&&!details.homework.length&&!details.lessons.length&&!details.special))&&<span>{text('На эту дату ничего не запланировано','На цю дату нічого не заплановано','Nothing scheduled for this date')}</span>}</div>}
  {size==='normal'&&<span className="dashboard-date-summary">{details?`${text('Уроки','Уроки','Lessons')}: ${details.lessons.length} · ДЗ: ${details.homework.length} · ${text('События','Події','Events')}: ${details.events.length}`:text('Выбери дату','Обери дату','Choose a date')}</span>}
 </section>
}
