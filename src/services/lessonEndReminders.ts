import type { Language } from '../types/index.ts'
import {schoolNotificationDue} from './notificationReceipt.ts'

export const suggestedLessonEndMinutes = [20, 10, 5] as const

export function validLessonEndMinutes(value: unknown): value is number[] {
  return Array.isArray(value) && value.length <= 180 && value.every(n => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 180)
}

/** An absent preference stays off, including profiles created before this feature. */
export function normalizeLessonEndMinutes(value: unknown): number[] {
  return validLessonEndMinutes(value) ? [...new Set(value)].sort((a, b) => b - a) : []
}

interface ReminderLesson {
  id: string
  startTime: string
  endTime: string
  subject?: { nameRu: string; nameUk: string }
  actualRecord?: { actualRunning?: boolean; actualEndConfirmed?: boolean; asynchronous?: boolean }
  exception?: { asynchronous?: boolean }
}

/** Resolve against the effective timetable, never against a moving/unknown actual end. */
export function lessonEndReminderEvents(lesson: ReminderLesson, date: Date, minutes: unknown, language: Language) {
  if (lesson.actualRecord?.actualRunning || lesson.actualRecord?.actualEndConfirmed || lesson.actualRecord?.asynchronous || lesson.exception?.asynchronous) return []
  const atTime = (time: string) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN
    const at = new Date(date); at.setHours(Number(time.slice(0, 2)), Number(time.slice(3)), 0, 0); return at.getTime()
  }
  const start = atTime(lesson.startTime), end = atTime(lesson.endTime)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return []
  const ru = language === 'ru', name = (ru ? lesson.subject?.nameRu : lesson.subject?.nameUk) || 'Урок'
  return normalizeLessonEndMinutes(minutes).flatMap(lead => {
    const at = end - lead * 60_000
    // A 20-minute reminder must not arrive at/before the start of a short lesson.
    if (at <= start) return []
    return [{ lead, at, end, title: ru ? `До конца урока — ${lead} мин` : `До кінця уроку — ${lead} хв`, body: `${name} · до ${lesson.endTime}` }]
  })
}

/** Tolerate short background delays, but never replay notices older than 90 seconds. */
export function lessonEndReminderDue(event: { at: number; end: number }, now: number) {
  return schoolNotificationDue(event.at,now,event.end)
}
