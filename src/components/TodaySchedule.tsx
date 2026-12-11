import {markManualScheduleLessonOpen} from '../services/lessonAutoOpen'
import { useId, useState, useRef, useLayoutEffect } from 'react'
import { LessonDetailsContent } from './LessonDetailsDialog'
import './LessonExperience.css'
import { Check, CircleDot, MapPin, Radio, X, ExternalLink, ArrowLeft } from 'lucide-react'
import { safeScheduleUrl } from '../services/scheduleModel'
import type { DashboardWidgetSize, DayState, Language, ResolvedLesson } from '../types'
import { subjectName, useTranslation } from '../i18n'

export function TodaySchedule({ lessons, state, language, focusDetails = false, detail }: { lessons: ResolvedLesson[]; state: DayState; language: Language; focusDetails?: boolean; detail?:DashboardWidgetSize }) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState<string>()
  const regionId = useId()
  const list=useRef<HTMLDivElement>(null)
  const previousExpanded=useRef<string>(undefined)
  useLayoutEffect(()=>{
    const node=list.current
    const previous=previousExpanded.current
    previousExpanded.current=expanded
    if(!node)return
    if(focusDetails){
      if(expanded){node.scrollTop=0;node.querySelector<HTMLButtonElement>('.today-focused-toolbar button')?.focus({preventScroll:true})}
      else if(previous){
        const row=Array.from(node.querySelectorAll<HTMLButtonElement>('.today-row')).find(item=>item.dataset.lessonId===previous)
        if(row){row.focus({preventScroll:true});node.scrollTop+=row.getBoundingClientRect().top-node.getBoundingClientRect().top-3}
      }
      return
    }
    if(!expanded||node.scrollHeight<=node.clientHeight)return
    const selected=node.querySelector<HTMLElement>('[aria-expanded="true"]')
    if(selected)node.scrollTo({top:node.scrollTop+selected.getBoundingClientRect().top-node.getBoundingClientRect().top-3,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reduceMotion==='true'?'instant':'smooth'})
  },[expanded,focusDetails])
  if (!lessons.length) return <div className="today-empty">{t('state.empty')}</div>
  const focused=focusDetails?lessons.find(l=>l.id===expanded):undefined
  if(focused)return <div className="today-list today-focused" ref={list}><div className="today-focused-toolbar"><button type="button" className="text-button" aria-label="Згорнути матеріали уроку" onClick={()=>setExpanded(undefined)}><ArrowLeft size={15}/>{language==='ru'?'Назад к урокам':language==='uk'?'Назад до уроків':'Back to lessons'}</button><span>{focused.startTime}–{focused.endTime}</span></div><div className="today-focused-title"><strong>{subjectName(focused.subject,language)}</strong><small title={focused.teacher}>{focused.teacher}</small></div><div className="today-lesson-details">{safeScheduleUrl(focused.onlineUrl)&&<a className="today-details-join" onClick={()=>markManualScheduleLessonOpen(focused)} href={focused.onlineUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/>Приєднатися</a>}<LessonDetailsContent lesson={focused} inline /></div></div>
  const currentIndex=Math.max(0,lessons.findIndex(l=>l.id===(state.current??state.next)?.id))
  const shown=detail==='small'?lessons.slice(currentIndex,currentIndex+1):detail==='normal'?lessons.slice(currentIndex,currentIndex+3):lessons
  return <div className="today-list" ref={list} data-detail={detail}>{shown.map((lesson) => {
    const asynchronous=!!(lesson.actualRecord?.asynchronous||lesson.exception?.asynchronous)
    const active = state.current?.id === lesson.id && state.type === 'lesson'
    const next = state.next?.id === lesson.id
    const finished = state.type === 'finished' || state.type === 'break' && state.current?.id === lesson.id || !!state.current && lesson.endTime <= state.current.startTime
    return <article className="today-lesson-entry" key={lesson.id}><button type="button" data-lesson-id={lesson.id} aria-expanded={expanded === lesson.id} aria-controls={`${regionId}-${lesson.id}`} onClick={() => setExpanded(expanded === lesson.id ? undefined : lesson.id)} className={`today-row ${active ? 'active' : ''} ${finished ? 'finished' : ''}`}>
      <div className="today-time"><strong>{lesson.startTime}</strong><span>{lesson.endTime}</span></div>
      <span className="subject-line" style={{ background: lesson.color }} />
      <div className="today-info">
        <strong>{subjectName(lesson.subject, language)}</strong>
        <span>{lesson.teacher}{lesson.classroom ? ` · ${t('schedule.classroom')} ${lesson.classroom}` : ''}</span>
      </div>
      <div className="today-status">{asynchronous?<span title={language==='ru'?'Асинхронно — без автозахода':'Асинхронно — без автовходу'}>Асинхронно</span>:active ? <><CircleDot size={15} /> LIVE</> : next ? t('common.next') : finished ? <Check size={16} /> : lesson.online ? <Radio size={16} /> : <MapPin size={16} />}</div>
    </button>{expanded === lesson.id && <div className="today-lesson-details" id={`${regionId}-${lesson.id}`}><div className="today-details-heading"><span>До цього уроку</span><button type="button" className="icon-button" aria-label="Згорнути матеріали уроку" onClick={()=>setExpanded(undefined)}><X size={14}/></button></div>{safeScheduleUrl(lesson.onlineUrl)&&<a className="today-details-join" onClick={()=>markManualScheduleLessonOpen(lesson)} href={lesson.onlineUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/>Приєднатися</a>}<LessonDetailsContent lesson={lesson} inline /></div>}</article>
  })}</div>
}
