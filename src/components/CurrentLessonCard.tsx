import { ArrowRight, Bell, BookOpen, UserRound, MapPin, Radio, Utensils } from 'lucide-react'
import type { DashboardWidgetSize, DayState, Language, ScheduleLesson, UserSettings } from '../types'
import { toMinutes } from '../services/schedule'
import { LessonCountdown } from './LessonCountdown'
import { LessonClock } from './LessonClock'
import { LessonTimerFrame } from './LessonTimerFrame'
import { normalizeCardAppearance } from '../services/dashboardCardAppearance'
import { subjectName, useTranslation } from '../i18n'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { LessonDetailsContent } from './LessonDetailsDialog'
import { LessonActualTiming } from './LessonActualTiming'
import { ScheduleMaterialsToday } from './ScheduleMaterialsToday'
import { lessonMeal } from '../services/lessonMeal'
import './CurrentLessonMeal.css'
import {WeekendRest} from './WeekendRest'
import {LessonDeviceCheck} from './LessonDeviceCheck'
import { Modal } from './Modal'
import {markManualScheduleLessonOpen} from '../services/lessonAutoOpen'
import './CurrentLessonClock.css'

function safeLessonUrl(value: string | undefined) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return !url.username && !url.password && (url.protocol === 'http:' || url.protocol === 'https:') ? url.href : undefined
  } catch {
    return undefined
  }
}

export function CurrentLessonCard({ state, language, compact = false, bounded = false, showCountdown = true, showMaterials = true, dayMaterials, detail, summary }: { state: DayState; language: Language; detail?:DashboardWidgetSize; summary?:ReactNode; compact?: boolean; bounded?: boolean; showCountdown?: boolean; showMaterials?: boolean; dayMaterials?: {lessons:ScheduleLesson[];settings:UserSettings} }) {
  const { t } = useTranslation()
  const [detailsId, setDetailsId] = useState<string>()
  const [materialsScope,setMaterialsScope]=useState<'lesson'|'day'>('lesson')
  const panelId = useId()
  const timingPanelId = useId()
  const [timingOpen,setTimingOpen] = useState(false)
  const [deviceLesson,setDeviceLesson] = useState<string>()
  const [bellMessage, setBellMessage] = useState('')
  const [bellReduced,setBellReduced]=useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const signal = (e: Event) => { clearTimeout(timer); const detail=(e as CustomEvent<{text:string;reducedMotion?:boolean}>).detail;setBellMessage(detail.text);setBellReduced(!!detail.reducedMotion);timer=setTimeout(()=>setBellMessage(''),3500) }
    window.addEventListener('studelyx:lesson-bell',signal)
    return () => { clearTimeout(timer); window.removeEventListener('studelyx:lesson-bell',signal) }
  },[])
  const heading = t(`state.${state.type}`)
  useEffect(()=>{setBellMessage('')},[state.current?.actualRecord?.actualUpdatedAt])
  const focus = state.type === 'lesson' ? state.current : state.next
  const details = detailsId === (focus?.id??'day')
  const toggleDetails = () => { setDetailsId(details ? undefined : focus?.id??'day'); setTimingOpen(false) }
  const clockNow = new Date(state.at??Date.now())
  const timerStyle=normalizeCardAppearance(dayMaterials?.settings.dashboardCanvas?.cards).countdown
  const breakTotal=state.type==='break'&&state.current&&state.next?toMinutes(state.next.startTime)-toMinutes(state.current.endTime):0
  const breakProgress=breakTotal>0&&state.minutesLeft!==undefined?(1-state.minutesLeft/breakTotal)*100:undefined
  const joinUrl = safeLessonUrl(focus?.onlineUrl)
  const timerFocus = Boolean(focus && !joinUrl && showCountdown)
  const timingLesson = state.current ?? focus
  const timingLabel = language==='ru'?'Изменить время урока':language==='uk'?'Змінити час уроку':'Edit lesson time'
  const bellMotion = dayMaterials?.settings.lessonBellAnimation !== false && !dayMaterials?.settings.reducedMotion && (!bellMessage || !bellReduced)
  const mealLesson = state.type === 'break' && state.current?.meal ? state.current : focus?.meal ? focus : undefined
  const meal = lessonMeal(clockNow, dayMaterials?.settings.schedulePreferences, !!dayMaterials?.lessons.length)
  const showLegacyMeal = !meal && dayMaterials?.settings.schedulePreferences?.showMeals !== false
  const countdownCaption = state.type === 'lesson'
    ? language === 'ru' ? 'до конца урока' : language === 'uk' ? 'до кінця уроку' : 'until lesson ends'
    : language === 'ru' ? 'до начала' : language === 'uk' ? 'до початку' : 'until start'
  const joinLabel = language === 'ru' ? 'Присоединиться' : language === 'uk' ? 'Приєднатися' : 'Join lesson'
  const materialsLabel = language==='ru'?'Материалы и задания к уроку':language==='uk'?'Матеріали та завдання до уроку':'Lesson materials and tasks'
  const endLabel = language==='ru'?'Урок закончился?':language==='uk'?'Урок завершився?':'Has the lesson ended?'
  const statusLabel = bounded ? bellMessage || (state.pendingEnd ? endLabel : heading) : heading
  const metadata = focus && <div className="current-lesson-meta">
    {focus.teacher && <span className="inline-meta"><UserRound size={14}/>{focus.teacher}</span>}
    {focus.classroom && <span className="inline-meta"><MapPin size={14}/> {t('schedule.classroom').toLowerCase()} {focus.classroom}</span>}
    {showLegacyMeal && mealLesson && <span className="inline-meta meal-meta"><Utensils size={14}/>{mealLesson.mealNote || (state.type === 'break' ? (language==='ru'?'Питание сейчас':language==='uk'?'Харчування зараз':'Meal now') : (language==='ru'?'Питание после урока':language==='uk'?'Харчування після уроку':'Meal after lesson'))}</span>}
  </div>
  const mealContent = meal && <div className={`current-meal${meal.active?' is-active':''}`} role="note">
    <Utensils size={17}/><div><span>{meal.active?(language==='ru'?'Питание сейчас':language==='uk'?'Харчування зараз':'Meal now'):(language==='ru'?'Ближайшее питание':language==='uk'?'Найближче харчування':'Next meal')}</span><strong>{meal.title || (language==='ru'?'Питание':language==='uk'?'Харчування':'Meal')}</strong></div><time>{meal.startTime}–{meal.endTime}</time>
  </div>
  const materialsContent = <div id={panelId} className="current-inline-details">
    {bounded && focus && <div className="current-dialog-overview"><h3>{subjectName(focus.subject,language)}</h3><p>{focus.lessonNumber} · {focus.startTime}–{focus.endTime}</p>{metadata}{mealContent}</div>}
    {dayMaterials&&<div className="current-material-scope" role="group" aria-label={language==='ru'?'Материалы':language==='uk'?'Матеріали':'Materials'}><button type="button" disabled={!focus} aria-pressed={materialsScope==='lesson'&&!!focus} onClick={()=>setMaterialsScope('lesson')}>{language==='ru'?'К этому уроку':language==='uk'?'До цього уроку':'For this lesson'}</button><button type="button" aria-pressed={materialsScope==='day'||!focus} onClick={()=>setMaterialsScope('day')}>{language==='ru'?'Ко всем урокам сегодня':language==='uk'?'До всіх уроків сьогодні':'All lessons today'}</button></div>}
    {dayMaterials&&(materialsScope==='day'||!focus)?<ScheduleMaterialsToday {...dayMaterials}/>:<LessonDetailsContent lesson={focus} inline />}
  </div>
  const timingContent = <div id={timingPanelId}><LessonActualTiming key={timingLesson?.id} lesson={timingLesson} next={state.current?state.next:undefined} expanded={timingOpen} confirmEnd={state.pendingEnd} onChanged={()=>setTimingOpen(false)}/></div>
  return <section data-detail={detail} data-timer-style={timerStyle} className={`current-card state-${state.type} ${compact ? 'compact' : ''}${timerFocus?' current-card--timer-focus':''}${bounded?' current-card--bounded':''}`}>
    <div className="current-topline"><span className="live-dot" /><span className="current-status-text" title={statusLabel}>{statusLabel}</span><div className="current-card-controls">
      {(focus || dayMaterials) && showMaterials && <button type="button" className="secondary-button" aria-label={materialsLabel} title={materialsLabel} aria-haspopup={bounded?'dialog':undefined} aria-expanded={details} aria-controls={panelId} onClick={toggleDetails}><BookOpen size={15}/><span>{language==='ru'?'К уроку':language==='uk'?'До уроку':'For this lesson'}</span></button>}
      {timingLesson && <button type="button" className={`icon-button current-lesson-bell${bellMessage||state.pendingEnd?' is-signalling':''}`} data-bell-motion={bellMotion} aria-label={timingLabel} title={state.pendingEnd?endLabel:timingLabel} aria-haspopup={bounded?'dialog':undefined} aria-expanded={timingOpen} aria-controls={timingPanelId} onClick={()=>{setTimingOpen(!timingOpen);setDetailsId(undefined)}}><Bell key={bellMessage||'idle'} className={bellMessage&&bellMotion?'lesson-bell-ringing':undefined} size={19} aria-hidden="true"/></button>}
    </div></div>
    {bellMessage && <p className="lesson-bell-message" role="status">{bellMessage}</p>}
    {focus ? <div className="current-body">
      <div>
        <h2><button type="button" className="current-lesson-title-button" title={state.type === 'break' ? t('state.break') : subjectName(focus.subject,language)} style={{ font: 'inherit', color: 'inherit', background: 'transparent', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }} aria-haspopup={bounded?'dialog':undefined} aria-expanded={details} aria-controls={panelId} onClick={toggleDetails}>{state.type === 'break' ? t('state.break') : subjectName(focus.subject, language)}</button></h2>
        <p>{focus.lessonNumber} · {focus.startTime}–{focus.endTime}</p>
        {metadata}
        {joinUrl && <div className="current-join-actions"><button className="current-lesson-join primary-button" type="button" aria-label={joinLabel} title={joinLabel} onClick={()=>setDeviceLesson(focus?.id)}><Radio size={15} /><span>{joinLabel}</span></button></div>}
      </div>
      {showCountdown && state.type==='lesson' && <LessonClock lesson={focus} now={clockNow} language={language} mode={dayMaterials?.settings.lessonTimerMode} style={timerStyle}/>}
      {showCountdown && state.type!=='lesson' && state.minutesLeft !== undefined && (timerStyle==='classic'?<LessonCountdown minutes={state.minutesLeft} language={language} caption={countdownCaption}/>:<LessonTimerFrame style={timerStyle} progress={breakProgress} label={language==='ru'?'Прогресс перемены':language==='uk'?'Перебіг перерви':'Break progress'}><LessonCountdown minutes={state.minutesLeft} language={language} caption={countdownCaption}/></LessonTimerFrame>)}
    </div> : state.type==='empty'&&[0,6].includes(clockNow.getDay())&&dayMaterials?.settings.userId ? <WeekendRest userId={dayMaterials.settings.userId} language={language}/> : <p className="current-empty">{heading}</p>}
    {detail==='large'&&summary}
    {mealContent}
    {state.next && state.type !== 'before' && <div className="next-lesson"><span>{t('common.next')}</span><ArrowRight size={15} /><strong>{subjectName(state.next.subject, language)}</strong><small>{state.next.startTime}</small>{state.next.online && <Radio size={13} />}</div>}
    {bounded ? <Modal open={details} title={materialsLabel} onClose={()=>setDetailsId(undefined)} className="current-lesson-dialog">{materialsContent}</Modal> : details && materialsContent}
    {state.type==='lesson'&&state.current?.actualRecord&&state.next&&clockNow.getHours()*60+clockNow.getMinutes()>=toMinutes(state.next.startTime)&&<p className="lesson-overtime">{language==='ru'?'Перерыв исчерпан; следующий урок уже по расписанию.':language==='en'?'Break consumed; the next lesson is due.':'Перерву вичерпано; наступний урок уже за розкладом.'}</p>}
    {bounded ? <Modal open={timingOpen} title={timingLabel} onClose={()=>setTimingOpen(false)} className="current-lesson-dialog"><div className="current-timing-dialog-body">{timingContent}</div></Modal> : (timingOpen||state.pendingEnd) && timingContent}
    {joinUrl&&focus&&deviceLesson===focus.id&&<LessonDeviceCheck key={focus.id+joinUrl} language={language} subject={subjectName(focus.subject,language)} joinUrl={joinUrl} onJoin={()=>markManualScheduleLessonOpen(focus)} onClose={()=>setDeviceLesson(undefined)}/>}
  </section>
}
