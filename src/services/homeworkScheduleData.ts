import { db } from '../database/db'
import { findHomeworkLesson, sameHomeworkLesson, type HomeworkScheduleContext } from './homeworkLessonDeadline'
import type { Homework } from '../types'

export const homeworkScheduleTables = [db.scheduleLessons, db.bellPeriods, db.subjects, db.scheduleExceptions, db.schoolCalendar, db.schoolEvents, db.settings]
export async function loadHomeworkSchedule(userId: string): Promise<HomeworkScheduleContext> {
  const [lessons, periods, subjects, exceptions, calendar, events, settings] = await Promise.all([
    db.scheduleLessons.where('userId').equals(userId).toArray(), db.bellPeriods.where('userId').equals(userId).toArray(), db.subjects.toArray(),
    db.scheduleExceptions.where('userId').equals(userId).toArray(), db.schoolCalendar.where('userId').equals(userId).toArray(),
    db.schoolEvents.where('userId').equals(userId).toArray(), db.settings.where('userId').equals(userId).first(),
  ])
  return { lessons, periods, subjects, exceptions, calendar, events, activeTemplateId: settings?.activeBellScheduleId }
}
export async function confirmedHomeworkDeadline(userId: string, subjectId: string, choice: NonNullable<Homework['dueRule']>) {
  const current = findHomeworkLesson(subjectId, choice.after, await loadHomeworkSchedule(userId))
  if (!sameHomeworkLesson(choice, current)) throw new Error('Розклад змінився. Перевірте новий термін перед збереженням / Расписание изменилось. Проверьте новый срок перед сохранением')
  return { dueDate: current!.date, dueTime: current!.time, dueRule: current }
}
export async function updateHomeworkDeadline(userId: string, original: Homework, choice: NonNullable<Homework['dueRule']>) {
  await db.transaction('rw', [db.homework, ...homeworkScheduleTables], async () => {
    const item = await db.homework.get(original.id)
    if (!item || item.userId !== userId || item.origin === 'microsoft-teams' || JSON.stringify(item) !== JSON.stringify(original)) throw new Error('Завдання вже змінилося. Відкрийте його знову / Задание уже изменилось. Откройте его снова')
    const patch = await confirmedHomeworkDeadline(userId, item.subjectId, choice)
    if (patch.dueDate < item.assignedDate) throw new Error('Термін раніше видачі / Срок раньше выдачи')
    await db.homework.update(item.id, patch)
  })
}
