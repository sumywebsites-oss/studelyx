import { Capacitor } from '@capacitor/core'
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications'
import { db } from '../database/db'
import { SyncError } from './sync'
import { localDateKey, resolveLessonsForDate } from './schedule'
import { homeworkDeadline, homeworkRemaining } from './homeworkOverview'
import { homeworkCalendarDate } from './homeworkCalendar'
import { homeworkTitle, homeworkTimeLabel } from './homeworkModel'
import { syncLessonCountdownNotification } from './lessonCountdown'
import { recordNotificationHistory, pruneNotificationHistory } from './notificationHistory'
import { createDebtReminder } from './debtReminders'
import { desktopBackground, sendDesktopNotification, sendBrowserNotification, notificationIcon } from './desktopBackground'
import type { Language } from '../types'
import { useAppStore } from '../store/useAppStore'
import {lessonSignalsQuiet} from './lessonSoundModel'
import {lessonEndReminderEvents,lessonEndReminderDue,normalizeLessonEndMinutes} from './lessonEndReminders'
import {notificationReceiptFinal,schoolNotificationDue} from './notificationReceipt'

let lastNativeSchedule = 0

function getNotificationLeadMinutes(value: number | undefined) {
  return Math.min(180, Math.max(1, Number(value) || 5))
}

function notificationId(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619)
  return Math.abs(hash | 0) || 1
}

async function scheduleNativeNotifications(userId: string, language: Language) {
  const settings = await db.settings.where('userId').equals(userId).first()
  if (!settings) return
  await syncLessonCountdownNotification(userId, language, settings.lessonNotifications).catch(() => undefined)
  if (Date.now() - lastNativeSchedule < 10 * 60_000) return
  const permission = await LocalNotifications.checkPermissions()
  if (permission.display !== 'granted') return
  lastNativeSchedule = Date.now()
  await LocalNotifications.createChannel({ id: 'study8-school', name: language === 'ru' ? 'Studelyx · Учёба' : 'Studelyx · Навчання', description: language === 'ru' ? 'Уроки и домашние задания' : 'Уроки та домашні завдання', importance: 4, visibility: 1, vibration: true })
  const pending = await LocalNotifications.getPending()
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(({ id }) => ({ id })) })

  const notifications: LocalNotificationSchema[] = []
  const now = new Date()
  const notificationLeadMinutes = getNotificationLeadMinutes(settings.notificationMinutes)
  if (settings.lessonNotifications || settings.breakNotifications || normalizeLessonEndMinutes(settings.lessonEndReminderMinutes).length) {
    const [lessons, periods, subjects, exceptions, calendar, events] = await Promise.all([
      db.scheduleLessons.where('userId').equals(userId).toArray(), db.bellPeriods.where('userId').equals(userId).toArray(),
      db.subjects.toArray(), db.scheduleExceptions.where('userId').equals(userId).toArray(), db.schoolCalendar.where('userId').equals(userId).toArray(), db.schoolEvents.where('userId').equals(userId).toArray(),
    ])
    for (let offset = 0; offset < 7; offset += 1) {
      const date = new Date(now); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() + offset)
      const dayLessons = resolveLessonsForDate(date, lessons, periods, subjects, exceptions, calendar, events, settings.activeBellScheduleId).filter(l=>!l.actualRecord?.asynchronous&&!l.exception?.asynchronous)
      for (const lesson of dayLessons) {
        const [hours, minutes] = lesson.startTime.split(':').map(Number)
        const start = new Date(date); start.setHours(hours, minutes, 0, 0)
        const name = language === 'ru' ? lesson.subject?.nameRu : lesson.subject?.nameUk
        const nextLesson = dayLessons[dayLessons.indexOf(lesson) + 1]
        for (const event of lessonEndReminderEvents(lesson, date, settings.lessonEndReminderMinutes, language)) {
          if (event.at <= now.getTime() + 15_000) continue
          notifications.push({
            id: notificationId(`${userId}:${localDateKey(date)}:${lesson.id}:end:${event.lead}`),
            title: event.title, body: event.body, smallIcon: 'ic_studelyx_lesson', channelId: 'study8-school',
            group: 'study8-lessons', autoCancel: true, schedule: { at: new Date(event.at), allowWhileIdle: true },
            extra: { study8: true, type: 'lesson', lessonId: lesson.id },
          })
        }
        if (settings.breakNotifications && nextLesson && lesson.endTime < nextLesson.startTime && !lesson.actualRecord?.actualRunning) {
          const at = new Date(date); const [h,m] = lesson.endTime.split(':').map(Number); at.setHours(h,m,0,0)
          if (at.getTime() > now.getTime() + 15000) notifications.push({ id: notificationId(userId+':'+localDateKey(date)+':'+lesson.id+':break'), title: language === 'ru' ? 'Перемена' : 'Перерва', body: (language === 'ru' ? 'Следующий урок в ' : 'Наступний урок о ') + nextLesson.startTime, smallIcon: 'ic_studelyx_lesson', channelId: 'study8-school', schedule: { at, allowWhileIdle: true }, extra: { study8: true, type: 'lesson' } })
        }
        for (const lead of settings.lessonNotifications ? [notificationLeadMinutes, 0] : []) {
          const at = new Date(start.getTime() - lead * 60_000)
          if (at.getTime() <= now.getTime() + 15_000) continue
          const key = `${userId}:${localDateKey(date)}:${lesson.id}:${lead}`
          notifications.push({
            id: notificationId(key),
            title: lead ? (language === 'ru' ? `Через ${lead} мин: ${name}` : `Через ${lead} хв: ${name}`) : (language === 'ru' ? `Начинается: ${name}` : `Починається: ${name}`),
            body: `${lesson.startTime}–${lesson.endTime}${lesson.classroom ? ` · ${language === 'ru' ? 'кабинет' : 'кабінет'} ${lesson.classroom}` : ''}`,
            smallIcon: 'ic_studelyx_lesson', channelId: 'study8-school', group: 'study8-lessons', autoCancel: true, schedule: { at, allowWhileIdle: true }, extra: { study8: true, type: 'lesson', lessonId: lesson.id },
          })
        }
      }
    }
  }
  if (settings.homeworkNotifications) {
    const homework = await db.homework.where('userId').equals(userId).filter(homeworkRemaining).toArray()
    for (const item of homework) {
      const dueDate = homeworkCalendarDate(item)
      if (!dueDate) continue
      const at = new Date(`${dueDate}T18:00:00`); at.setDate(at.getDate() - 1)
      if (at.getTime() <= now.getTime() + 15_000 || at.getTime() > now.getTime() + 8 * 86_400_000) continue
      const subject = await db.subjects.get(item.subjectId)
      notifications.push({
        id: notificationId(`${userId}:homework:${item.id}:${homeworkDeadline(item)}`),
        title: language === 'ru' ? 'Завтра срок домашнего задания' : 'Завтра термін домашнього завдання',
        body: `${language === 'ru' ? subject?.nameRu : subject?.nameUk}: ${homeworkTitle(item,language)} · ${homeworkTimeLabel(item,at,language)}`,
        smallIcon: 'ic_studelyx_homework', channelId: 'study8-school', group: 'study8-homework', autoCancel: true, schedule: { at, allowWhileIdle: true }, extra: { study8: true, type: 'homework', homeworkId: item.id },
      })
    }
  }
  const allowed=notifications.filter(n=>n.extra?.type!=='lesson'||!lessonSignalsQuiet(settings.lessonSounds,n.schedule?.at??now))
  if (allowed.length) await LocalNotifications.schedule({ notifications: allowed.sort((left, right) => (left.schedule?.at?.getTime() ?? 0) - (right.schedule?.at?.getTime() ?? 0)).slice(0, 96) })
}

export async function subscribeToPush(userId: string) {
  if (desktopBackground()) {
    await runLocalNotifications(userId, (await db.settings.where('userId').equals(userId).first())?.language ?? 'uk')
    return
  }
  if (Capacitor.isNativePlatform()) {
    const permission = await LocalNotifications.requestPermissions()
    if (permission.display !== 'granted') throw new SyncError('Разрешение на уведомления не выдано', 403)
    try {
      const exact = await LocalNotifications.checkExactNotificationSetting()
      if (exact.exact_alarm !== 'granted') await LocalNotifications.changeExactNotificationSetting()
    } catch { /* Older Android versions do not expose the exact-alarm settings screen. */ }
    lastNativeSchedule = 0
    const settings = await db.settings.where('userId').equals(userId).first()
    await scheduleNativeNotifications(userId, settings?.language ?? 'uk')
    return
  }
  if (!('Notification' in window)) throw new SyncError('Уведомления не поддерживаются этим устройством', 422)
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission !== 'granted') throw new SyncError('Разрешение на уведомления не выдано', 403)
  await runLocalNotifications(userId, (await db.settings.where('userId').equals(userId).first())?.language ?? 'uk')
}

const notificationRuns = new Map<string, Promise<void>>()
async function deliverSchoolNotice(userId:string,input:{title:string;body:string;key:string;path:string;sound?:boolean},quiet=false){
 if(quiet){localStorage.setItem(input.key,new Date().toISOString());return}
 try{
 if(desktopBackground()){
  const result=await sendDesktopNotification(input)
  if(notificationReceiptFinal(result))localStorage.setItem(input.key,new Date().toISOString())
 }else{
  await sendBrowserNotification({...input,userId,silent:input.sound===false})
  localStorage.setItem(input.key,new Date().toISOString())
 }
 }catch{/* Leave the receipt uncommitted: a later tick can retry within the event window. */}
}
export function runLocalNotifications(userId: string, language: Language) {
  const current = notificationRuns.get(userId)
  if (current) return current
  const run = checkLocalNotifications(userId, language).finally(() => notificationRuns.delete(userId))
  notificationRuns.set(userId, run)
  return run
}

async function checkLocalNotifications(userId: string, language: Language) {
  const isCurrentProfile = () => useAppStore.getState().userId === userId
  if (!isCurrentProfile()) return
  // In-app digests do not require browser permission. Their receipt is committed atomically.
  const debtReminder = await createDebtReminder(userId)
  if (debtReminder) {
    await pruneNotificationHistory(userId).catch(() => undefined)
    if (isCurrentProfile() && !Capacitor.isNativePlatform()) {
      const latest = await db.settings.where('userId').equals(userId).first()
      if (latest?.debtReminders?.enabled && isCurrentProfile()) {
        const { entry, sound } = debtReminder
        const notice = { title: entry.title, body: entry.body, key: entry.sourceKey, path: entry.actionPath!, sound }
        // OS permission, focus assist, and desktop pause may suppress this mirror. The inbox remains available.
        try {
          if (desktopBackground()) await sendDesktopNotification(notice)
          else await sendBrowserNotification({ ...notice, userId })
        } catch { /* Do not replay a batch on the next tick: the in-app digest already exists. */ }
      }
    }
  }
  if (!isCurrentProfile()) return
  if (Capacitor.isNativePlatform()) return scheduleNativeNotifications(userId, language)
  const desktop = desktopBackground()
  const settings = await db.settings.where('userId').equals(userId).first()
  if (!settings) return
  const now = new Date()
  const notificationLeadMinutes = getNotificationLeadMinutes(settings.notificationMinutes)
  const scheduleQuiet=lessonSignalsQuiet(settings.lessonSounds,now)
  if (!settings.lessonNotifications||scheduleQuiet) {
    persistentWebCountdown?.close()
    persistentWebCountdown = undefined
    persistentWebCountdownKey = ''
  }
  if (settings.lessonNotifications || settings.breakNotifications || normalizeLessonEndMinutes(settings.lessonEndReminderMinutes).length) {
    const [lessons, periods, subjects, exceptions, calendar, events] = await Promise.all([
      db.scheduleLessons.where('userId').equals(userId).toArray(), db.bellPeriods.where('userId').equals(userId).toArray(),
      db.subjects.toArray(), db.scheduleExceptions.where('userId').equals(userId).toArray(), db.schoolCalendar.where('userId').equals(userId).toArray(), db.schoolEvents.where('userId').equals(userId).toArray(),
    ])
    const resolved = resolveLessonsForDate(now, lessons, periods, subjects, exceptions, calendar, events, settings.activeBellScheduleId).filter(l=>!l.actualRecord?.asynchronous&&!l.exception?.asynchronous)
    if (!isCurrentProfile()) return
    if (!desktop && 'Notification' in window && Notification.permission==='granted' && settings.lessonNotifications&&!scheduleQuiet) showPersistentWebCountdown(resolved, now, language)
    for (const lesson of resolved) {
      for (const event of lessonEndReminderEvents(lesson, now, settings.lessonEndReminderMinutes, language)) {
        if (!lessonEndReminderDue(event, now.getTime())) continue
        const key = `study8-end-${userId}-${localDateKey(now)}-${lesson.id}-${event.lead}`
        if (localStorage.getItem(key)) continue
        const {title,body} = event
        await recordNotificationHistory({ userId, type: 'lesson', title, body, sourceKey: key, actionPath: '/schedule' })
        if (!isCurrentProfile()) return
        await deliverSchoolNotice(userId,{title,body,key,path:'/schedule',sound:Boolean(settings.lessonBellSound&&settings.notificationSound!==false)},scheduleQuiet)
      }
      const nextLesson = resolved[resolved.indexOf(lesson) + 1]
      if (settings.breakNotifications && nextLesson && lesson.endTime < nextLesson.startTime && !lesson.actualRecord?.actualRunning) {
        const [h,m] = lesson.endTime.split(':').map(Number), at = new Date(now); at.setHours(h,m,0,0)
        const key = 'study8-break-'+userId+'-'+localDateKey(now)+'-'+lesson.id
        if (schoolNotificationDue(at.getTime(),now.getTime()) && !localStorage.getItem(key)) {
          const title = language === 'ru' ? 'Началась перемена' : 'Почалася перерва', body = (language === 'ru' ? 'Следующий урок в ' : 'Наступний урок о ') + nextLesson.startTime
          await recordNotificationHistory({ userId, type: 'lesson', title, body, sourceKey: key, actionPath: '/schedule' })
          if (!isCurrentProfile()) return
          await deliverSchoolNotice(userId,{title,body,key,path:'/schedule',sound:!!settings.lessonBellSound&&document.visibilityState!=='visible'&&settings.notificationSound!==false},scheduleQuiet)
        }
      }
      const [hours, minutes] = lesson.startTime.split(':').map(Number)
      const start = new Date(now); start.setHours(hours, minutes, 0, 0)
      for (const lead of settings.lessonNotifications ? [notificationLeadMinutes, 0] : []) {
        if (!schoolNotificationDue(start.getTime()-lead*60_000,now.getTime(),lead?start.getTime():start.getTime()+90_000)) continue
        const key = `study8-notified-${userId}-${localDateKey(now)}-${lesson.id}-${lead}`
        if (localStorage.getItem(key)) continue
        const name = language === 'ru' ? lesson.subject?.nameRu : lesson.subject?.nameUk
        const title = lead ? (language === 'ru' ? `Через ${lead} мин: ${name}` : `Через ${lead} хв: ${name}`) : (language === 'ru' ? `Начинается: ${name}` : `Починається: ${name}`)
        const body = `${lesson.startTime}–${lesson.endTime}${lesson.classroom ? ` · ${language === 'ru' ? 'кабинет' : 'кабінет'} ${lesson.classroom}` : ''}`
        await recordNotificationHistory({ userId, type: 'lesson', title, body, sourceKey: key, actionPath: '/schedule' })
        if (!isCurrentProfile()) return
        await deliverSchoolNotice(userId,{title,body,key,path:'/schedule',sound:!!settings.lessonBellSound&&(lead>0||document.visibilityState!=='visible')&&settings.notificationSound!==false},scheduleQuiet)
      }
    }
  }
  if (settings.homeworkNotifications) {
    const nextDay = new Date(now); nextDay.setDate(nextDay.getDate() + 1)
    const tomorrow = localDateKey(nextDay)
    const homework = await db.homework.where('userId').equals(userId).filter((item) => homeworkRemaining(item) && homeworkDeadline(item) > now.getTime() && [localDateKey(now),tomorrow].includes(homeworkCalendarDate(item)??'')).toArray()
    for (const item of homework) {
      const key = `study8-homework-notified-${userId}-${item.id}-${homeworkDeadline(item)}`
      if (localStorage.getItem(key)) continue
      const subject = await db.subjects.get(item.subjectId)
      const title = language === 'ru' ? 'Скоро срок домашнего задания' : 'Незабаром термін домашнього завдання'
      const body = `${language === 'ru' ? subject?.nameRu : subject?.nameUk}: ${homeworkTitle(item,language)} · ${homeworkTimeLabel(item,now,language)}`
      const path = '/homework?task='+encodeURIComponent(item.id)
      await recordNotificationHistory({ userId, type: 'homework', title, body, sourceKey: key, actionPath: path })
      if (!isCurrentProfile()) return
      await deliverSchoolNotice(userId,{title,body,key,path,sound:settings.notificationSound})
    }
  }
}

export async function refreshNotificationSchedule(userId: string, language: Language) {
  lastNativeSchedule = 0
  await runLocalNotifications(userId, language)
}

let persistentWebCountdown: Notification | undefined
let persistentWebCountdownKey = ''

function showPersistentWebCountdown(lessons: ReturnType<typeof resolveLessonsForDate>, now: Date, language: Language) {
  const next = lessons.map((lesson) => {
    const [hours, minutes] = lesson.startTime.split(':').map(Number)
    const start = new Date(now); start.setHours(hours, minutes, 0, 0)
    return { lesson, start }
  }).find(({ start }) => start.getTime() > now.getTime())
  if (!next) {
    persistentWebCountdown?.close()
    persistentWebCountdown = undefined
    persistentWebCountdownKey = ''
    return
  }
  const minutes = Math.max(1, Math.ceil((next.start.getTime() - now.getTime()) / 60_000))
  const name = language === 'ru' ? next.lesson.subject?.nameRu : next.lesson.subject?.nameUk
  const nextKey = `${next.lesson.id}:${localDateKey(now)}:${minutes}:${language}`
  if (persistentWebCountdown && persistentWebCountdownKey === nextKey) return
  persistentWebCountdown?.close()
  persistentWebCountdownKey = nextKey
  persistentWebCountdown = new Notification(name || (language === 'ru' ? 'Следующий урок' : 'Наступний урок'), {
    body: language === 'ru'
      ? `Через ${minutes} мин · ${next.lesson.startTime}–${next.lesson.endTime}${next.lesson.classroom ? ` · каб. ${next.lesson.classroom}` : ''}`
      : `Через ${minutes} хв · ${next.lesson.startTime}–${next.lesson.endTime}${next.lesson.classroom ? ` · каб. ${next.lesson.classroom}` : ''}`,
    icon: notificationIcon('/schedule'),
    tag: 'studyflow-next-lesson',
    requireInteraction: true,
    silent: true,
  })
}
