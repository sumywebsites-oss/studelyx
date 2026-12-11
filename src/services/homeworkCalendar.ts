import type { Homework } from '../types/index.ts'
import { homeworkCompleted, homeworkDeadline, homeworkRemaining } from './homeworkOverview.ts'
import { localDateKey } from './schedule.ts'

export function homeworkCalendarDate(item: Homework) {
  const deadline = homeworkDeadline(item)
  return Number.isFinite(deadline) ? localDateKey(new Date(deadline)) : undefined
}
export function homeworkCalendarTime(item: Homework) {
  if (!item.dueTime && !item.externalDueDateTime) return undefined
  const value = new Date(homeworkDeadline(item))
  return Number.isFinite(value.getTime()) ? `${String(value.getHours()).padStart(2,'0')}:${String(value.getMinutes()).padStart(2,'0')}` : undefined
}
export const homeworkOnCalendar = (item: Homework) => homeworkRemaining(item) || homeworkCompleted(item)
