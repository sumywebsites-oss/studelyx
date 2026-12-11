import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../database/db'
import { useTranslation } from '../i18n'
import { useNow } from '../hooks/useNow'
import { focusStatistics } from '../services/focusStatistics'
import { focusDuration } from '../services/focusModel'
import { localDateKey } from '../services/schedule'
import './FocusWorkspace.css'

export function FocusStatistics({userId}:{userId:string}) {
  const {language}=useTranslation(),ru=language==='ru',now=useNow()
  const [period,setPeriod]=useState(7),[selected,setSelected]=useState<string>()
  const chartScroll=useRef<HTMLDivElement>(null)
  const records=useLiveQuery(()=>db.focusSessions.where('userId').equals(userId).toArray(),[userId])
  const sessions=records??[]
  const loaded=records!==undefined
  useEffect(()=>{if(chartScroll.current)chartScroll.current.scrollLeft=chartScroll.current.scrollWidth},[period,loaded])
  const days=focusStatistics(sessions,now,period),total=days.reduce((s,d)=>({workMs:s.workMs+d.workMs,breakMs:s.breakMs+d.breakMs,completed:s.completed+d.completed,sessions:s.sessions+d.sessions}),{workMs:0,breakMs:0,completed:0,sessions:0})
  const day=days.find(d=>d.date===selected)??days.at(-1)!,max=Math.max(60000,...days.map(d=>d.workMs+d.breakMs))
  const recent=sessions.filter(s=>s.phase==='finished'&&Number.isFinite(s.endedAt)&&days.some(d=>d.date===localDateKey(new Date(s.endedAt!)))).sort((a,b)=>(b.endedAt??0)-(a.endedAt??0))
  if(!records)return <section className="focus-statistics card" aria-busy="true"><p role="status">{ru?'Загружаем результаты сессий…':'Завантажуємо результати сесій…'}</p></section>
  return <section className="focus-statistics card">
    <header><div><h2>{ru?'Выполнение ДЗ · Focus Mode':'Виконання ДЗ · Focus Mode'}</h2><p>{ru?'Только завершённые сессии. Вся сессия учитывается в день её завершения.':'Лише завершені сесії. Усю сесію враховано в день її завершення.'}</p></div><label>{ru?'Период':'Період'}<select aria-label="Період Focus" value={period} onChange={e=>{setPeriod(Number(e.target.value));setSelected(undefined)}}><option value={7}>{ru?'7 дней':'7 днів'}</option><option value={30}>{ru?'30 дней':'30 днів'}</option></select></label></header>
    <div className="focus-metrics"><div><small>{ru?'Работа':'Робота'}</small><strong>{focusDuration(total.workMs)}</strong></div><div><small>{ru?'Перерывы':'Перерви'}</small><strong>{focusDuration(total.breakMs)}</strong></div><div><small>{ru?'Выполнено заданий':'Виконано завдань'}</small><strong>{total.completed}</strong></div><div><small>{ru?'Сессий':'Сесій'}</small><strong>{total.sessions}</strong></div></div>
    <div className="focus-chart-scroll" ref={chartScroll}><div className="focus-chart" style={{gridTemplateColumns:`repeat(${days.length},minmax(24px,1fr))`}} aria-label={ru?'Работа и перерывы по дням':'Робота та перерви за днями'}>{days.map(d=><button key={d.date} onMouseEnter={()=>setSelected(d.date)} onFocus={()=>setSelected(d.date)} onClick={()=>setSelected(d.date)} aria-pressed={day.date===d.date} aria-label={`${d.date}: ${ru?'работа':'робота'} ${focusDuration(d.workMs)}, ${ru?'перерывы':'перерви'} ${focusDuration(d.breakMs)}, ${d.completed} ДЗ`}><span className="focus-chart-track"><i className="focus-chart-break" style={{height:d.breakMs/max*120}}/><i className="focus-chart-work" style={{height:d.workMs/max*120}}/></span><small>{Number(d.date.slice(-2))}</small></button>)}</div></div>
    <p className="focus-chart-caption" role="status">{new Date(day.date+'T12:00:00').toLocaleDateString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'long'})} · {ru?'Работа':'Робота'}: {focusDuration(day.workMs)} · {ru?'Перерывы':'Перерви'}: {focusDuration(day.breakMs)} · ДЗ: {day.completed}</p>
    {!total.sessions&&<p>{ru?'Завершите первую сессию — здесь появится её результат.':'Завершіть першу сесію — тут з’явиться її результат.'}</p>}
    <div className="focus-stat-history">{recent.map(s=><Link to={'/homework/focus?session='+s.id} key={s.id}><span>{new Date(s.endedAt!).toLocaleString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span><strong>{focusDuration(s.workMs)}</strong><span>{s.queue.filter(t=>t.result==='done').length} ДЗ</span></Link>)}</div>
  </section>
}
