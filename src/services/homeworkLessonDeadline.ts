import type { BellPeriod, Homework, ScheduleException, ScheduleLesson, SchoolCalendarDay, SchoolEvent, Subject } from '../types/index.ts'
import { localDateKey, resolveLessonsForDate } from './schedule.ts'

export interface HomeworkScheduleContext {
  lessons: ScheduleLesson[]; periods: BellPeriod[]; subjects: Subject[]; exceptions: ScheduleException[];
  calendar: SchoolCalendarDay[]; events: SchoolEvent[]; activeTemplateId?: string;
}
export function findHomeworkLesson(subjectId: string, after: string, context: HomeworkScheduleContext): Homework['dueRule'] | undefined {
  const anchor = new Date(after)
  if (!subjectId || !Number.isFinite(anchor.getTime())) return undefined
  for (let offset = 0; offset < 370; offset++) {
    const day = new Date(anchor); day.setDate(day.getDate() + offset); day.setHours(12, 0, 0, 0)
    const date = localDateKey(day)
    for (const lesson of resolveLessonsForDate(day, context.lessons, context.periods, context.subjects, context.exceptions, context.calendar, context.events, context.activeTemplateId)) {
      if (lesson.subjectId !== subjectId) continue
      const at = new Date(date + 'T' + lesson.startTime)
      if (at.getTime() > anchor.getTime()) return { kind: 'next-lesson', after, lessonId: lesson.id, date, time: lesson.startTime }
    }
  }
  return undefined
}
export function sameHomeworkLesson(a?: Homework['dueRule'], b?: Homework['dueRule']) {
  return Boolean(a && b && a.after === b.after && a.lessonId === b.lessonId && a.date === b.date && a.time === b.time)
}
