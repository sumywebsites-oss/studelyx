import {useEffect} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db} from '../database/db'
import {useNow} from '../hooks/useNow'
import {desktopBackground} from '../services/desktopBackground'
import {getCurrentDayState,localDateKey,resolveLessonsForDate} from '../services/schedule'
import {homeworkRemaining,homeworkOverdue} from '../services/homeworkOverview'
import {subjectName} from '../i18n'
import type {Language,ResolvedLesson} from '../types'
export function DesktopLessonStatus({userId,language}:{userId:string;language:Language}){
 const now=useNow(),tick=Math.floor(now.getTime()/20000)
 const data=useLiveQuery(async()=>{
  if(!desktopBackground())return null
  return {settings:await db.settings.where('userId').equals(userId).first(),user:await db.users.get(userId),homework:await db.homework.where('userId').equals(userId).toArray(),notices:await db.notificationHistory.where('userId').equals(userId).reverse().sortBy('createdAt'),subjects:await db.subjects.toArray(),lessons:await db.scheduleLessons.where('userId').equals(userId).toArray(),periods:await db.bellPeriods.where('userId').equals(userId).toArray(),exceptions:await db.scheduleExceptions.where('userId').equals(userId).toArray(),calendar:await db.schoolCalendar.where('userId').equals(userId).toArray(),events:await db.schoolEvents.where('userId').equals(userId).toArray()}
 },[userId])
 useEffect(()=>{
  const api=desktopBackground();if(!api?.setLesson||!data)return
  const now=new Date(),day=(date:Date)=>resolveLessonsForDate(date,data.lessons,data.periods.filter(p=>p.templateId===(data.calendar.find(c=>c.date===localDateKey(date))?.bellScheduleId??data.settings?.activeBellScheduleId)),data.subjects,data.exceptions,data.calendar,data.events)
  const state=getCurrentDayState(now,day(now));let lesson:ResolvedLesson|undefined=state.type==='lesson'?state.current:state.next,date=now
  if(!lesson)for(let n=1;n<=7;n++){const next=new Date(now);next.setDate(next.getDate()+n);next.setHours(0,0,0,0);const found=getCurrentDayState(next,day(next)).next;if(found){lesson=found;date=next;break}}
  const timestamp=(time:string)=>{const [h,m]=time.split(':').map(Number),d=new Date(date);d.setHours(h,m,0,0);return d.getTime()}
  const privateText=data.user?.ghostMode?.enabled&&data.user.ghostMode.hideNotificationText
  if(data.settings?.userId!==userId)return
  const groups=new Map<string,{name:string;count:number;late:number}>()
  for(const task of data.homework){
    if(!homeworkRemaining(task)||task.kind==='classwork'||task.debtDisposition==='hidden')continue
    const group=groups.get(task.subjectId)??{name:privateText?'Studelyx':subjectName(data.subjects.find(s=>s.id===task.subjectId),language),count:0,late:0}
    group.count++;if(homeworkOverdue(task,now))group.late++
    groups.set(task.subjectId,group)
  }
  void api.setOverlayData?.({profileId:userId,style:data.settings.overlayStyle,homework:[...groups.values()],notices:data.notices.slice(0,4).map(n=>privateText?'Studelyx':n.title),joinUrl:lesson?.onlineUrl,lessonStart:lesson?timestamp(lesson.startTime):undefined,breakStart:state.type==='break'&&state.current?timestamp(state.current.endTime):undefined}).catch(()=>{})
  if(!lesson){void api.setLesson(null).catch(()=>{});return}
  void api.setLesson({phase:state.type==='lesson'?'lesson':'next',title:privateText?'Studelyx':subjectName(data.subjects.find(s=>s.id===lesson.subjectId),language),start:timestamp(lesson.startTime),end:timestamp(lesson.endTime)}).catch(()=>{})
 },[data,tick,language])
 return null
}
