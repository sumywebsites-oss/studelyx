import type {ResolvedLesson,ScheduleException} from '../types/index.ts'
import {minute} from './scheduleModel.ts'
export function lessonTiming(lesson:ResolvedLesson,now:Date){
 const current=now.getHours()*60+now.getMinutes()+now.getSeconds()/60
 const start=minute(lesson.startTime),end=minute(lesson.endTime),plannedEnd=minute(lesson.plannedEndTime??lesson.endTime)
 return {elapsed:Math.max(0,current-start),remaining:Math.max(0,end-current),overtime:Math.max(0,current-plannedEnd),progress:Math.min(100,Math.max(0,(current-start)/Math.max(1,plannedEnd-start)*100))}
}
export function validateActualTiming(value:ScheduleException,now:Date){
 if(!['changed','cancelled'].includes(value.type))throw Error('Непідтримувана зміна фактичного часу.')
 if(value.type==='cancelled')return
 if(value.asynchronous){if(value.actualRunning||value.actualEndConfirmed)throw Error('Асинхронний урок не має фактичного часу завершення.');return}
 const start=minute(value.startTime??value.plannedStartTime??''),end=minute(value.endTime??value.plannedEndTime??'')
 if(start>=end)throw Error('Кінець має бути після початку.')
 const current=now.getHours()*60+now.getMinutes()
 if(value.actualRunning&&current<start)throw Error('Урок ще не почався.')
 if(value.actualEndConfirmed&&end>current)throw Error('Підтверджене завершення не може бути в майбутньому.')
}
export function lessonDelayStatistics(records:ScheduleException[]){
 const groups=new Map<string,{subjectId:string;count:number;late:number;early:number;delayMinutes:number;earlyMinutes:number;startDelayMinutes:number}>()
 for(const record of records){
  if(!record.actual||record.asynchronous||record.actualRunning||!record.actualEndConfirmed||record.type==='cancelled'||!record.endTime||!record.plannedEndTime)continue
  const subjectId=record.originalSubjectId??'',row=groups.get(subjectId)??{subjectId,count:0,late:0,early:0,delayMinutes:0,earlyMinutes:0,startDelayMinutes:0}
  try{const delta=minute(record.endTime)-minute(record.plannedEndTime),startDelay=record.startTime&&record.plannedStartTime?Math.max(0,minute(record.startTime)-minute(record.plannedStartTime)):0;row.count++;if(delta>0){row.late++;row.delayMinutes+=delta}if(delta<0){row.early++;row.earlyMinutes-=delta}row.startDelayMinutes+=startDelay}catch{continue}
  groups.set(subjectId,row)
 }
 return [...groups.values()].map(row=>({...row,averageDelay:row.late?row.delayMinutes/row.late:0})).sort((a,b)=>b.delayMinutes-a.delayMinutes)
}
