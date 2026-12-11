import type { FocusSession } from './focusModel.ts'
import { localDateKey } from './schedule.ts'

/** Whole-session totals belong to their completion day. Existing sessions do
 * not contain a minute-by-minute timeline, so don't invent a midnight split. */
export function focusStatistics(sessions: FocusSession[], now: Date, days: number) {
  const count = Math.min(90, Math.max(1, Math.floor(days) || 7))
  const result = Array.from({length:count},(_,index)=>{
    const date=new Date(now);date.setHours(0,0,0,0);date.setDate(date.getDate()-count+1+index)
    return {date:localDateKey(date),workMs:0,breakMs:0,completed:0,sessions:0}
  })
  for (const session of sessions) {
    if(session.phase!=='finished'||!Number.isFinite(session.endedAt))continue
    const day=result.find(d=>d.date===localDateKey(new Date(session.endedAt!)))
    if(!day)continue
    day.workMs+=Math.max(0,session.workMs);day.breakMs+=Math.max(0,session.breakMs)
    day.completed+=session.queue.filter(t=>t.result==='done').length;day.sessions++
  }
  return result
}
