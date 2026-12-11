import type { DashboardWidgetSize, Homework } from '../types/index.ts'
import { filterHomework, homeworkCounts, homeworkDeadline } from './homeworkOverview.ts'

export function dashboardHomeworkSummary(items: Homework[], now: Date) {
  const counts=homeworkCounts(items,now),active=filterHomework(items,'active',now),debts=filterHomework(items,'overdue',now)
  const subjectIds=[...new Set(active.map(item=>item.subjectId))]
  return {
    counts, nearest:active[0], subjects:subjectIds.map(id=>({id,count:active.filter(item=>item.subjectId===id).length})),
    oldestDebt:debts[0], debtDays:debts.length?Math.floor((now.getTime()-homeworkDeadline(debts[0]))/86400000):0,
    progress:counts.active+counts.done?Math.round(counts.done/(counts.active+counts.done)*100):0,
  }
}
/** Read geometry only. Never resize or rewrite a saved user layout to fit content. */
export function dashboardHomeworkSize(width: number, height: number, bounded: boolean, preferred?: DashboardWidgetSize): DashboardWidgetSize {
  if(!bounded)return preferred??'normal'
  const room=width<260||height<205?'small':width>=380&&height>=355?'large':'normal'
  // In a saved canvas these labels were historically derived from width alone.
  // A tall 6-column card must not be capped by that old "normal" label.
  return room
}
