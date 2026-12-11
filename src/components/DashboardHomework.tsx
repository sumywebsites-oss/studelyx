import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Clock3, Play, TriangleAlert } from 'lucide-react'
import { db } from '../database/db'
import { subjectName } from '../i18n'
import { dashboardHomeworkSize, dashboardHomeworkSummary } from '../services/dashboardHomework'
import { homeworkDeadline } from '../services/homeworkOverview'
import { homeworkPages, homeworkStatusText, homeworkTimeLabel, homeworkTitle } from '../services/homeworkModel'
import { startFocusSession } from '../services/focusSessions'
import type { DashboardWidgetSize, Homework, Language, Subject } from '../types'
import './DashboardHomework.css'

export function DashboardHomework({userId,items,subjects,now,language,className,preferredSize,detailLimit,preview=false}:{
  userId:string;items:Homework[];subjects:Subject[];now:Date;language:Language;className:string;preferredSize?:DashboardWidgetSize;detailLimit?:DashboardWidgetSize;preview?:boolean
}) {
  const ru=language==='ru',navigate=useNavigate(),root=useRef<HTMLElement>(null),pending=useRef(false)
  const [capacity,setSize]=useState<DashboardWidgetSize>(preferredSize??'normal'),[bounded,setBounded]=useState(false)
  const levels:DashboardWidgetSize[]=['small','normal','large']
  const size=detailLimit?levels[Math.min(levels.indexOf(capacity),levels.indexOf(detailLimit))]:capacity
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const summary=useMemo(()=>dashboardHomeworkSummary(items,now),[items,now]),{counts,nearest}=summary
  const active=useLiveQuery(()=>db.focusSessions.where('activeUserId').equals(userId).first(),[userId])
  useLayoutEffect(()=>{
    const tile=root.current?.parentElement
    if(!tile)return
    const measure=()=>{
      const fixed=tile.classList.contains('dashboard-freeform-item')&&getComputedStyle(tile).position==='absolute'
      // Use untransformed geometry, so scaling/rotating the editor preview doesn't change its content.
      const fontScale=(parseFloat(getComputedStyle(document.documentElement).fontSize)||16)/16
      setBounded(fixed);setSize(dashboardHomeworkSize(tile.clientWidth/fontScale,tile.clientHeight/fontScale,fixed,preferredSize))
    }
    measure();const observer=new ResizeObserver(measure);observer.observe(tile)
    const probe=root.current?.querySelector('.dh-font-probe');if(probe)observer.observe(probe)
    window.addEventListener('resize',measure)
    return()=>{observer.disconnect();window.removeEventListener('resize',measure)}
  },[preferredSize])
  const start=async()=>{
    if(pending.current||preview||!nearest)return
    pending.current=true;setBusy(true);setError('')
    try{const session=await startFocusSession(userId,[nearest.id]);navigate('/homework/focus?session='+encodeURIComponent(session.id))}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason))}
    finally{pending.current=false;setBusy(false)}
  }
  const locale=ru?'ru-RU':'uk-UA'
  return <section ref={root} className={`${className} card dashboard-homework homework-preview`} data-homework-size={size} data-bounded={bounded} onClickCapture={preview?e=>e.preventDefault():undefined}>
    <span className="dh-font-probe" aria-hidden="true"/>
    <header className="dh-heading"><h2><CheckCircle2 size={16}/>{size==='small'?'ДЗ':ru?'Домашние задания':'Домашні завдання'}</h2><Link to="/homework" aria-label={ru?'Открыть домашние задания':'Відкрити домашні завдання'}><ArrowRight size={16}/></Link></header>
    {size==='small'?<Link className="dh-total" to="/homework?filter=active"><strong>{counts.active}</strong><span>{counts.active?(ru?'осталось':'залишилося'):(ru?'всё готово':'усе готово')}</span></Link>:<>
      {counts.active>0&&<div className="dh-status-counts"><Link to="/homework?filter=pending" data-homework-count="pending"><b>{counts.pending}</b>{ru?'не начато':'не розпочато'}</Link><Link to="/homework?filter=progress" data-homework-count="progress"><b>{counts.progress}</b>{ru?'в процессе':'у процесі'}</Link></div>}
      <div className="dh-content">
        {!nearest?<p className="dh-empty">{ru?'Невыполненных заданий нет.':'Невиконаних завдань немає.'}<Link to="/homework?filter=done">{ru?'Выполненные':'Виконані'} · {counts.done}</Link></p>:size==='normal'?<div className="dh-subjects">{summary.subjects.slice(0,3).map(entry=>{
          const subject=subjects.find(s=>s.id===entry.id)
          return <Link to={'/homework?filter=active&subject='+encodeURIComponent(entry.id)} key={entry.id}><i style={{background:subject?.color??'var(--accent)'}}/><span>{subjectName(subject,language)||entry.id}</span><b>{entry.count}</b></Link>
        })}{summary.subjects.length>3&&<Link className="dh-more" to="/homework">{ru?'Ещё предметов: ':'Ще предметів: '}{summary.subjects.length-3}<ArrowRight size={13}/></Link>}</div>:<>
          <div className="dh-progress"><span>{ru?'Выполнено':'Виконано'} {counts.done} / {counts.done+counts.active} <small>{ru?'актуальных':'актуальних'}</small></span><b>{summary.progress}%</b><progress value={counts.done} max={Math.max(1,counts.done+counts.active)} aria-label={ru?'Выполнение актуальных заданий':'Виконання актуальних завдань'}/></div>
          <Link className="dh-task" to={'/homework?task='+encodeURIComponent(nearest.id)} data-dashboard-homework-id={nearest.id}>
            <small>{subjectName(subjects.find(s=>s.id===nearest.subjectId),language)} · {homeworkStatusText(nearest,language)}</small>
            <strong>{homeworkTitle(nearest,language)}</strong>
            <span><Clock3 size={13}/>{Number.isFinite(homeworkDeadline(nearest))?new Date(homeworkDeadline(nearest)).toLocaleString(locale,{day:'numeric',month:'short',...(nearest.dueTime||nearest.externalDueDateTime?{hour:'2-digit',minute:'2-digit'}:{})}):'—'} · {homeworkTimeLabel(nearest,now,language)}</span>
            {(nearest.paragraphs||homeworkPages(nearest)||nearest.exercise)&&<span>{[nearest.paragraphs&&'§ '+nearest.paragraphs,homeworkPages(nearest)&&(ru?'Стр. ':'Стор. ')+homeworkPages(nearest),nearest.exercise&&(ru?'Упр. ':'Впр. ')+nearest.exercise].filter(Boolean).join(' · ')}</span>}
          </Link>
        </>}
      </div>
    </>}
    <footer className="dh-footer">
      {counts.overdue>0?<Link className="dh-debts" to="/homework?filter=overdue"><TriangleAlert size={14}/><span>{ru?'Долги':'Борги'} · <b>{counts.overdue}</b>{size!=='small'&&<small>{ru?'Самый старый: ':'Найстаріший: '}{summary.debtDays?summary.debtDays+(ru?' дн.':' дн.'):(ru?'меньше суток':'менше доби')}</small>}</span><ArrowRight size={13}/></Link>:size!=='small'&&nearest&&<Link className="dh-upcoming" to="/homework?filter=tomorrow">{ru?'На завтра':'На завтра'} · {counts.tomorrow}<ArrowRight size={13}/></Link>}
      {size==='large'&&nearest&&(active?<Link className="primary-button dh-start" to={'/homework/focus?session='+encodeURIComponent(active.id)}><Play size={14}/>{ru?'Вернуться к сессии':'Повернутися до сесії'}</Link>:<button className="primary-button dh-start" disabled={busy||preview} onClick={()=>void start()}><Play size={14}/>{busy?(ru?'Открываем…':'Відкриваємо…'):(ru?'Начать выполнение':'Почати виконання')}</button>)}
      {error&&<p className="dh-error" role="alert">{error}</p>}
    </footer>
  </section>
}
