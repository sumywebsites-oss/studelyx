import { Capacitor, registerPlugin } from '@capacitor/core'
import { db } from '../database/db'
import { localDateKey, resolveLessonsForDate } from './schedule'
import type { Language } from '../types'
import {lessonSignalsQuiet} from './lessonSoundModel'

interface LessonCountdownEntry {
  id: string
  title: string
  body: string
  startAt: number
}

interface LessonCountdownPlugin {
  sync(options: { entries: LessonCountdownEntry[]; channelName: string; countdownLabel: string }): Promise<void>
  cancel(): Promise<void>
}

const LessonCountdown = registerPlugin<LessonCountdownPlugin>('LessonCountdown')

export async function syncLessonCountdownNotification(userId: string, language: Language, enabled: boolean) {
  if (!Capacitor.isNativePlatform()) return
  if (!enabled) { await LessonCountdown.cancel(); return }
  const settings = await db.settings.where('userId').equals(userId).first()
  if (!settings) return
  const [lessons, periods, subjects, exceptions, calendar, events] = await Promise.all([
    db.scheduleLessons.where('userId').equals(userId).toArray(),
    db.bellPeriods.where('userId').equals(userId).toArray(),
    db.subjects.toArray(),
    db.scheduleExceptions.where('userId').equals(userId).toArray(),
    db.schoolCalendar.where('userId').equals(userId).toArray(),
    db.schoolEvents.where('userId').equals(userId).toArray(),
  ])
  const now = new Date()
  const entries: LessonCountdownEntry[] = []
  for (let offset = 0; offset < 3; offset += 1) {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() + offset)
    for (const lesson of resolveLessonsForDate(date, lessons, periods, subjects, exceptions, calendar, events, settings.activeBellScheduleId)) {
      if(lesson.actualRecord?.asynchronous||lesson.exception?.asynchronous)continue
      const [hours, minutes] = lesson.startTime.split(':').map(Number)
      const start = new Date(date)
      start.setHours(hours, minutes, 0, 0)
      if(lessonSignalsQuiet(settings.lessonSounds,start))continue
      if (start.getTime() <= now.getTime() + 5_000) continue
      const name = language === 'ru' ? lesson.subject?.nameRu : lesson.subject?.nameUk
      entries.push({
        id: `${localDateKey(date)}-${lesson.id}`,
        title: name || (language === 'ru' ? 'Следующий урок' : 'Наступний урок'),
        body: `${lesson.startTime}–${lesson.endTime}${lesson.classroom ? ` · ${language === 'ru' ? 'каб.' : 'каб.'} ${lesson.classroom}` : ''}`,
        startAt: start.getTime(),
      })
    }
  }
  await LessonCountdown.sync({
    entries: entries.sort((left, right) => left.startAt - right.startAt),
    channelName: language === 'ru' ? 'До следующего урока' : 'До наступного уроку',
    countdownLabel: language === 'ru' ? 'До начала' : 'До початку',
  })
}
