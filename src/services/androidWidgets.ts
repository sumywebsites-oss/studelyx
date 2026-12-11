import { registerPlugin } from '@capacitor/core'
import { liveQuery } from 'dexie'
import { db } from '../database/db'
import { localDateKey, resolveLessonsForDate } from './schedule'
import { subjectName } from '../i18n'
import type { Language } from '../types'

interface Row { title: string; start: string; end: string; room: string }
interface WidgetSnapshot { language: Language; through: string; days: Record<string, Row[]> }
interface WidgetsBridge { pin(options: {kind: "countdown" | "schedule"}): Promise<{requested:boolean}>; sync(data: {snapshot: WidgetSnapshot | null}): Promise<void>; consumeScheduleTap(): Promise<{open: boolean}> }
export const androidWidgets = registerPlugin<WidgetsBridge>('SchoolWidgets')

async function buildWidgetSnapshot(userId: string, language: Language): Promise<WidgetSnapshot | null> {
  const [user, settings, lessons, periods, templates, subjects, exceptions, calendar, events] = await Promise.all([
    db.users.get(userId), db.settings.where('userId').equals(userId).first(), db.scheduleLessons.where('userId').equals(userId).toArray(),
    db.bellPeriods.where('userId').equals(userId).toArray(), db.bellSchedules.where('userId').equals(userId).toArray(),
    db.subjects.toArray(), db.scheduleExceptions.where('userId').equals(userId).toArray(),
    db.schoolCalendar.where('userId').equals(userId).toArray(), db.schoolEvents.where('userId').equals(userId).toArray(),
  ])
  if (!user || !settings) return null
  const days: Record<string, Row[]> = {}
  const now = new Date(), day = new Date(now)
  let through = ''
  for (let offset = 0; offset <= 365; offset++) {
    through = localDateKey(day)
    const rows = resolveLessonsForDate(day, lessons, periods, subjects, exceptions, calendar, events, settings.activeBellScheduleId || templates[0]?.id)
      .filter(lesson => !lesson.actualRecord?.asynchronous && !lesson.exception?.asynchronous && lesson.endTime > lesson.startTime)
      .map(lesson => ({title: subjectName(lesson.subject,language), start: lesson.startTime, end: lesson.endTime, room: lesson.classroom || ''}))
    if (rows.length) days[through] = rows
    day.setDate(day.getDate()+1)
  }
  return {language, through, days}
}

let delivery = Promise.resolve()
export function syncAndroidWidgets(userId: string | null, language: Language) {
  let active = true
  let previous: string | undefined
  function deliver(snapshot: WidgetSnapshot | null) {
    const serialized = JSON.stringify(snapshot)
    if (serialized === previous) return
    previous = serialized
    delivery = delivery.then(async () => { if (active) await androidWidgets.sync({snapshot}) })
      .catch(() => {previous = undefined})
  }
  if (!userId) { deliver(null); return () => {active = false} }
  let subscription: ReturnType<ReturnType<typeof liveQuery>['subscribe']> | undefined
  function subscribe() {
    subscription?.unsubscribe()
    subscription = liveQuery(() => buildWidgetSnapshot(userId!, language)).subscribe({next: deliver, error: () => deliver(null)})
  }
  function onResume() { if (document.visibilityState === 'visible') subscribe() }
  subscribe()
  document.addEventListener('visibilitychange',onResume)
  const timer = window.setInterval(subscribe, 24*60*60*1000)
  return () => {active = false; subscription?.unsubscribe(); document.removeEventListener('visibilitychange',onResume); clearInterval(timer)}
}
