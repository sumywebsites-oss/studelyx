import {useLiveQuery} from 'dexie-react-hooks'
import {Link} from 'react-router-dom'
import {Target,ArrowRight} from 'lucide-react'
import {db} from '../database/db'
import {homeworkRemaining} from '../services/homeworkOverview'
import {homeworkTitle} from '../services/homeworkModel'
import {focusDuration} from '../services/focusModel'
import type {Homework,Language,DashboardWidgetSize} from '../types'

/** A read-only entry point. Merely showing the evening slot never starts a session. */
export function DashboardFocus({userId,homework,language,size}:{userId:string;homework:Homework[];language:Language;size:DashboardWidgetSize}){
 const session=useLiveQuery(()=>db.focusSessions.where('activeUserId').equals(userId).first(),[userId]),ru=language==='ru'
 const remaining=homework.filter(homeworkRemaining),text=(r:string,u:string)=>ru?r:u
 return <section className="dashboard-focus card" data-detail={size}>
  <span className="section-kicker"><Target size={17}/>Focus Mode</span>
  <h2>{session?text('Продолжить сессию','Продовжити сесію'):text('Одно задание за раз','Одне завдання за раз')}</h2>
  {size!=='small'&&<p>{session?`${focusDuration(session.workMs)} · ${text('работа','робота')}`:`${remaining.length} · ${text('осталось заданий','залишилось завдань')}`}</p>}
  {size==='large'&&<><p className="muted">{text('Выбери очередь и начни, когда будешь готов. Время работы и перерывы считаются отдельно.','Обери чергу й почни, коли будеш готовий. Час роботи та перерви рахуються окремо.')}</p><ul>{remaining.slice(0,3).map(h=><li key={h.id}>{homeworkTitle(h,language)}</li>)}</ul></>}
  <Link className="secondary-button" to={session?'/homework/focus?session='+session.id:'/homework'}>{session?text('Открыть Focus','Відкрити Focus'):text('Выбрать задания','Обрати завдання')}<ArrowRight size={15}/></Link>
 </section>
}
