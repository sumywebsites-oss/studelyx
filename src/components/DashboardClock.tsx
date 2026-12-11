import {Clock3} from 'lucide-react'
import {useNow} from '../hooks/useNow'
import type {DashboardWidgetSize,UserSettings,Language,ResolvedLesson} from '../types'
import {subjectName} from '../i18n'
import './DashboardClock.css'
export type ClockPreferences=Pick<UserSettings,'clockStyle'|'showSeconds'|'timeFormat'>
export function DashboardClock({now,settings,size='normal',expanded=false,language='uk',nextLesson}:{now:Date;settings?:ClockPreferences;size?:DashboardWidgetSize;expanded?:boolean;language?:Language;nextLesson?:ResolvedLesson}){
 const style=settings?.clockStyle??'digital',seconds=settings?.showSeconds??false
 const formatted=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:seconds?'2-digit':undefined,hour12:settings?.timeFormat==='12h'}).format(now)
 const h=(now.getHours()%12)*30+now.getMinutes()/2,m=now.getMinutes()*6+now.getSeconds()/10,s=now.getSeconds()*6
 const clock=<time dateTime={now.toISOString()} aria-label={formatted} className={`dashboard-clock clock-style-${style} dashboard-widget-size-${size}`}>
  {style==='analog'?<><svg className="analog-clock-face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" className="clock-face-rim"/>{Array.from({length:12},(_,i)=><line key={i} x1="50" y1="8" x2="50" y2={i%3===0?'16':'12'} transform={`rotate(${i*30} 50 50)`} className="clock-tick"/>)}<line x1="50" y1="53" x2="50" y2="28" transform={`rotate(${h} 50 50)`} className="clock-hand-hour"/><line x1="50" y1="56" x2="50" y2="18" transform={`rotate(${m} 50 50)`} className="clock-hand-minute"/>{seconds&&<line data-clock-seconds x1="50" y1="59" x2="50" y2="12" transform={`rotate(${s} 50 50)`} className="clock-hand-second"/>}<circle cx="50" cy="50" r="3" className="clock-pin"/></svg><strong>{formatted}</strong></>:style==='tiles'?<span className="clock-tiles" aria-hidden="true">{new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:seconds?'2-digit':undefined,hour12:settings?.timeFormat==='12h'}).formatToParts(now).filter(p=>['hour','minute','second','dayPeriod'].includes(p.type)).map(p=><span key={p.type} className={p.type==='dayPeriod'?'clock-period':'clock-tile'}>{p.value}</span>)}</span>:<><Clock3 size={18}/><strong>{formatted}</strong></>}
 </time>
 if(!expanded)return clock
 return <section className={`dashboard-clock-expanded card dashboard-widget-size-${size}`} data-clock-detail={size}>{clock}{size!=='small'&&<p>{now.toLocaleDateString(language,{weekday:'long',day:'numeric',month:'long'})}</p>}{size==='large'&&<div className="dashboard-clock-next"><small>{language==='ru'?'Следующий урок':language==='uk'?'Наступний урок':'Next lesson'}</small><strong>{nextLesson?subjectName(nextLesson.subject,language):language==='ru'?'Сегодня больше уроков нет':language==='uk'?'Сьогодні більше уроків немає':'No more lessons today'}</strong>{nextLesson&&<span>{nextLesson.startTime}–{nextLesson.endTime}</span>}</div>}</section>
}
export function ClockPreview({settings}:{settings:ClockPreferences}){const now=useNow();return <div className="clock-preview"><DashboardClock now={now} settings={settings}/></div>}
