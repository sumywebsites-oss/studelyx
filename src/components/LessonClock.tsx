import type { Language, ResolvedLesson, UserSettings, LessonCountdownStyle } from '../types'
import { lessonTiming } from '../services/lessonTimingModel'
import { LessonCountdown } from './LessonCountdown'
import { LessonTimerFrame } from './LessonTimerFrame'
export function LessonClock({lesson,now,language,mode='remaining',style='classic'}:{lesson:ResolvedLesson;now:Date;language:Language;mode?:UserSettings['lessonTimerMode'];style?:LessonCountdownStyle}){
 const timing=lessonTiming(lesson,now),ru=language==='ru',en=language==='en'
 const overtime=timing.overtime>0&&(lesson.actualRecord?.actualRunning||timing.remaining>0)
 return <LessonTimerFrame style={style} progress={timing.progress} label={en?'Lesson progress':ru?'Прогресс урока':'Перебіг уроку'} tone={overtime?'is-overtime':timing.remaining<=5?'is-ending':''}>
   {mode!=='remaining'&&<LessonCountdown minutes={timing.elapsed} language={language} caption={en?'elapsed':ru?'прошло':'минуло'}/>}
   {(mode!=='elapsed'||overtime)&&<LessonCountdown minutes={overtime?timing.overtime:timing.remaining} language={language} caption={overtime?(en?'overtime':ru?'сверх расписания':'понад розклад'):(en?'until lesson ends':ru?'до конца урока':'до кінця уроку')}/>}
 </LessonTimerFrame>
}
