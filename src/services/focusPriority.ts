import { db } from '../database/db'
import { resolveLessonsForDate } from './schedule'

/** Use the same calendar/replacements/bells resolver as the schedule itself. */
export async function nextFocusLessons(userId: string, now = new Date()) {
  const [lessons, periods, subjects, exceptions, calendar, events, settings] = await Promise.all([
    db.scheduleLessons.where('userId').equals(userId).toArray(),
    db.bellPeriods.where('userId').equals(userId).toArray(), db.subjects.toArray(),
    db.scheduleExceptions.where('userId').equals(userId).toArray(),
    db.schoolCalendar.where('userId').equals(userId).toArray(),
    db.schoolEvents.where('userId').equals(userId).toArray(),
    db.settings.where('userId').equals(userId).first(),
  ])
  const result: Record<string, number> = {}
  for (let offset = 0; offset < 14; offset++) {
    const date = new Date(now); date.setDate(date.getDate() + offset)
    for (const lesson of resolveLessonsForDate(date, lessons, periods, subjects, exceptions, calendar, events, settings?.activeBellScheduleId)) {
      const [hour, minute] = lesson.startTime.split(':').map(Number)
      const start = new Date(date); start.setHours(hour, minute, 0, 0)
      if (start.getTime() > now.getTime() && !(lesson.subjectId in result)) result[lesson.subjectId] = start.getTime()
    }
  }
  return result
}
