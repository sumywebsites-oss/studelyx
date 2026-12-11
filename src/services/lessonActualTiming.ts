import {db} from '../database/db'
import {commitSchedule,scheduleDiff,scheduleTables} from './scheduleHistory'
import {localDateKey,resolveLessonsForDate} from './schedule'
import {validateActualTiming} from './lessonTimingModel'
import type {ResolvedLesson,ScheduleException} from '../types'
export type ActualTimingPatch=Pick<ScheduleException,'actualRunning'|'actualEndConfirmed'|'startTime'|'endTime'|'type'|'asynchronous'|'note'>
const canonical=(value:unknown):string=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b))):v)
/** Atomic, profile-scoped, undoable change to one occurrence, never the plan. */
export async function saveLessonActualTiming(lesson:ResolvedLesson,patch:Partial<ActualTimingPatch>|null,now=new Date()){
 const userId=lesson.userId,date=localDateKey(now)
 if(lesson.occurrenceDate&&lesson.occurrenceDate!==date)throw Error('Ця дія доступна лише для сьогоднішнього уроку.')
 await db.transaction('rw',[...scheduleTables.map(t=>db.table(t)),db.table('scheduleEdits')],async()=>{
  const [settings,lessons,periods,subjects,exceptions,calendar,events]=await Promise.all([db.settings.where('userId').equals(userId).first(),db.scheduleLessons.where('userId').equals(userId).toArray(),db.bellPeriods.where('userId').equals(userId).toArray(),db.subjects.toArray(),db.scheduleExceptions.where('userId').equals(userId).toArray(),db.schoolCalendar.where('userId').equals(userId).toArray(),db.schoolEvents.where('userId').equals(userId).toArray()])
  const current=resolveLessonsForDate(now,lessons,periods,subjects,exceptions,calendar,events,settings?.activeBellScheduleId).find(item=>item.id===lesson.id)
  if(!current||current.subjectId!==lesson.subjectId||(current.plannedStartTime??current.startTime)!==(lesson.plannedStartTime??lesson.startTime)||(current.plannedEndTime??current.endTime)!==(lesson.plannedEndTime??lesson.endTime))throw Error('Урок або розклад уже змінився. Онови картку.')
  const before=current.actualRecord
  if(canonical(before)!==canonical(lesson.actualRecord))throw Error('Фактичний час уже змінився в іншому вікні. Онови картку.')
  if(patch===null){if(before)await commitSchedule(userId,'Повернути плановий час',scheduleDiff('scheduleExceptions',[before],[]));return}
  if(patch.actualRunning&&exceptions.some(e=>e.date===date&&e.actual&&e.actualRunning&&e.id!==before?.id))throw Error('Спочатку заверши попередній урок, який ще триває.')
  const value:ScheduleException={id:before?.id??`actual:${userId}:${date}:${lesson.id}`,userId,date,lessonNumber:lesson.lessonNumber,type:'changed',note:'Фактичний час',...before,...patch,actual:true,actualLessonId:lesson.id,originalSubjectId:lesson.subjectId,teacher:lesson.teacher,plannedStartTime:lesson.plannedStartTime??lesson.startTime,plannedEndTime:lesson.plannedEndTime??lesson.endTime,actualUpdatedAt:now.toISOString()}
  if(value.actualRunning)value.actualEndConfirmed=false
  validateActualTiming(value,now)
  await commitSchedule(userId,'Фактичний час уроку',scheduleDiff('scheduleExceptions',before?[before]:[],[value]))
 })
}
