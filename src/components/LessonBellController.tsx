import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'
import { db } from '../database/db'
import { useNow } from '../hooks/useNow'
import { resolveLessonsForDate } from '../services/schedule'
import { lessonBoundary } from '../services/lessonTransitions'
import { subjectName, useTranslation } from '../i18n'
import {normalizeLessonSounds,lessonSignalsQuiet} from '../services/lessonSoundModel'
import {playLessonSound,watchLessonAudioUnlock} from '../services/lessonAudio'
import {desktopNotificationsPaused} from '../services/desktopBackground'

const signalled = new Set<string>()

/** One controller in the app shell, never in each card or editor preview. */
export function LessonBellController({userId}:{userId:string}) {
  const now=useNow(), {language}=useTranslation()
  const data=useLiveQuery(async()=>({
    settings:await db.settings.where('userId').equals(userId).first(),
    lessons:await db.scheduleLessons.where('userId').equals(userId).toArray(),
    periods:await db.bellPeriods.where('userId').equals(userId).toArray(),
    subjects:await db.subjects.toArray(),
    exceptions:await db.scheduleExceptions.where('userId').equals(userId).toArray(),
    calendar:await db.schoolCalendar.where('userId').equals(userId).toArray(),
    events:await db.schoolEvents.where('userId').equals(userId).toArray(),
  }),[userId])
  useEffect(()=>{if(data?.settings?.lessonBellSound)return watchLessonAudioUnlock()},[userId,data?.settings?.lessonBellSound])
  const previous=useRef<{at:Date;data:typeof data;userId:string} | undefined>(undefined)
  useEffect(()=>{
    const last=previous.current;previous.current={at:now,data,userId}
    if(!data?.settings||!last||last.userId!==userId||last.data!==data)return
    const resolved=resolveLessonsForDate(now,data.lessons,data.periods,data.subjects,data.exceptions,data.calendar,data.events,data.settings.activeBellScheduleId).filter(l=>!l.actualRecord?.asynchronous&&!l.exception?.asynchronous)
    const boundary=lessonBoundary(last.at,now,resolved)
    if(!boundary)return
    const key=userId+':'+boundary.key
    if(signalled.has(key))return
    if(signalled.size>500)signalled.clear()
    signalled.add(key)
    if(document.visibilityState!=='visible')return
    if(lessonSignalsQuiet(data.settings.lessonSounds,now)||desktopNotificationsPaused())return
    const next=resolved[resolved.findIndex(l=>l.id===boundary.lesson.id)+1]
    const isBreak=boundary.kind==='end'&&next&&boundary.lesson.endTime<next.startTime
    const prefs=normalizeLessonSounds(data.settings.lessonSounds),kind=boundary.kind==='start'?'start':isBreak?'break':'end'
    if(data.settings.lessonBellSound)void playLessonSound(prefs[kind],prefs)
    if(data.settings.lessonBellAnimation!==false)window.dispatchEvent(new CustomEvent('studelyx:lesson-bell',{detail:{
      reducedMotion:data.settings.reducedMotion,
      text:isBreak?(language==='ru'?'Перемена до ':language==='uk'?'Перерва до ':'Break until ')+next.startTime:(boundary.kind==='start'?(language==='ru'?'Урок начался':language==='uk'?'Урок почався':'Lesson started'):(language==='ru'?'Урок закончился':language==='uk'?'Урок завершено':'Lesson ended'))+' · '+subjectName(boundary.lesson.subject,language)
    }}))
  },[data,now,userId,language])
  return null
}
