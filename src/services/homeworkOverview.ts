import type { Homework } from '../types/index.ts'
import { localDateKey } from './schedule.ts'

export const HOMEWORK_FILTERS = ['active','pending','progress','overdue','today','tomorrow','week','done','archived','all'] as const
export type HomeworkFilter = typeof HOMEWORK_FILTERS[number]
export const parseHomeworkFilter = (value: string | null): HomeworkFilter => HOMEWORK_FILTERS.includes(value as HomeworkFilter) ? value as HomeworkFilter : 'active'
export type HomeworkSort = 'deadline' | 'deadline-desc'
export const homeworkRemaining = (item: Homework) => !['done','none','archived'].includes(item.status) && !['cancelled','not-required','submitted'].includes(item.debtDisposition ?? '')
export const homeworkCompleted = (item: Homework) => item.status !== 'archived' && !['cancelled','not-required'].includes(item.debtDisposition ?? '') && (item.status === 'done' || item.debtDisposition === 'submitted')
/** Old active statuses (for example "todo") belong to pending, not a third unseen bucket. */
export const homeworkPending = (item: Homework) => homeworkRemaining(item) && item.status !== 'progress'
export function homeworkDeadline(item: Homework) {
  const external = item.externalDueDateTime ? Date.parse(item.externalDueDateTime) : NaN
  if (Number.isFinite(external)) return external
  // A date-only assignment remains on time throughout its due date.
  const value = new Date(item.dueDate+'T'+(item.dueTime || '23:59:59.999')).getTime()
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY
}
export const homeworkOverdue = (item: Homework, now: Date) => homeworkRemaining(item) && item.debtDisposition !== 'hidden' && homeworkDeadline(item) < now.getTime()
export function homeworkWeek(now: Date) {
  const start=new Date(now); start.setHours(0,0,0,0); start.setDate(start.getDate()-(start.getDay()+6)%7)
  const end=new Date(start);end.setDate(end.getDate()+6)
  return {start:localDateKey(start),end:localDateKey(end)}
}
function homeworkPeriod(item: Homework, now: Date) {
  const deadline=homeworkDeadline(item),date=Number.isFinite(deadline)?localDateKey(new Date(deadline)):''
  const tomorrow=new Date(now);tomorrow.setDate(tomorrow.getDate()+1)
  const week=homeworkWeek(now)
  return {today:date===localDateKey(now),tomorrow:date===localDateKey(tomorrow),week:!!date&&date>=week.start&&date<=week.end}
}
export function homeworkCounts(items: Homework[], now: Date) {
  const counts={all:items.length,active:0,pending:0,progress:0,overdue:0,today:0,tomorrow:0,week:0,done:0,archived:0}
  for(const item of items) {
    if(homeworkCompleted(item)) counts.done++
    if(item.status==='archived') counts.archived++
    if(!homeworkRemaining(item))continue
    counts.active++
    if(item.status==='progress')counts.progress++;else counts.pending++
    if(homeworkOverdue(item,now))counts.overdue++
    const period=homeworkPeriod(item,now)
    if(period.today)counts.today++
    if(period.tomorrow)counts.tomorrow++
    if(period.week)counts.week++
  }
  return counts
}
export function filterHomework(items: Homework[], filter: HomeworkFilter, now: Date, sort: HomeworkSort = 'deadline') {
  return items.filter(item=>{
    if(filter==='all')return true
    if(filter==='done')return homeworkCompleted(item)
    if(filter==='archived')return item.status==='archived'
    if(!homeworkRemaining(item))return false
    if(filter==='active')return true
    if(filter==='pending')return homeworkPending(item)
    if(filter==='progress')return item.status==='progress'
    if(filter==='overdue')return homeworkOverdue(item,now)
    return homeworkPeriod(item,now)[filter]
  })
    .sort((a,b)=>{
      const left=homeworkDeadline(a),right=homeworkDeadline(b)
      // Missing deadlines always stay last, even in descending order.
      if(!Number.isFinite(left)||!Number.isFinite(right))return Number.isFinite(left)?-1:Number.isFinite(right)?1:a.id.localeCompare(b.id)
      return (sort==='deadline-desc'?-1:1)*(left-right)||a.id.localeCompare(b.id)
    })
}
