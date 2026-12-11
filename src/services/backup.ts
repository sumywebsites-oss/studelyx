import { db, seedDatabase } from '../database/db'
import { requireParentalFeature } from './parentalControl'
import type { FileRecord } from '../types'
import type { TrashItem } from './trashTypes'
import { portableFocus, type FocusSession } from './focusModel'

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function dataUrlToBlob(dataUrl: string) {
  const [meta = '', encoded = ''] = dataUrl.split(',')
  const mime = meta.match(/data:(.*?);/)?.[1] ?? 'application/octet-stream'
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new Blob([bytes], { type: mime })
}

export async function exportFullBackup() {
  const files = await db.files.toArray()
  const trash = await db.trash.toArray()
  return {
    app: 'Studelyx', version: 12, exportedAt: new Date().toISOString(),
    adminDrafts: await db.adminDrafts.toArray(),
    answerDrafts: (await db.answerDrafts.toArray()).filter(d=>!d.completed),
    lessonReviews: await db.lessonReviews.toArray(),
    focusSessions: (await db.focusSessions.toArray()).map(portableFocus),
    trash: await Promise.all(trash.map(async (item) => ({ ...item, payload: { ...item.payload, files: await Promise.all(((item.payload.files ?? []) as FileRecord[]).map(async (file) => ({ ...file, data: await blobToDataUrl(file.data) }))) } }))),
    users: await db.users.toArray(), subjects: await db.subjects.toArray(), books: await db.books.toArray(), notebooks: await db.notebooks.toArray(), answers: await db.answers.toArray(),
    bookmarks: await db.bookmarks.toArray(), favorites: await db.favorites.toArray(), notes: await db.notes.toArray(), history: await db.history.toArray(), notificationHistory: await db.notificationHistory.toArray(),
    settings: await db.settings.toArray(), files: await Promise.all(files.map(async (file) => ({ ...file, data: await blobToDataUrl(file.data) }))),
    schedules: await db.schedules.toArray(), scheduleLessons: await db.scheduleLessons.toArray(), bellSchedules: await db.bellSchedules.toArray(),
    bellPeriods: await db.bellPeriods.toArray(), scheduleExceptions: await db.scheduleExceptions.toArray(), homework: await db.homework.toArray(), schoolCalendar: await db.schoolCalendar.toArray(), schoolEvents: await db.schoolEvents.toArray(),
    gdzSources: await db.gdzSources.toArray(), gdzBooks: await db.gdzBooks.toArray(),
    subgroups: await db.subgroups.toArray(), classmates: await db.classmates.toArray(), teachers: await db.teachers.toArray(), moods: await db.moods.toArray(), grades: await db.grades.toArray(),
  }
}

export async function importFullBackup(file: File) {
  for (const user of await db.users.toArray()) requireParentalFeature(user.id, 'profileRemoval')
  const data = JSON.parse(await file.text()) as Record<string, unknown>
  if (!['Studelyx', 'Study8'].includes(String(data.app)) || ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].includes(Number(data.version))) throw new Error('Invalid Studelyx backup')
  const { captureAllRecoveryPoints } = await import('./recoveryPoints')
  await captureAllRecoveryPoints('Перед восстановлением резервной копии / Перед відновленням резервної копії')
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
    if (Array.isArray(data.users)) await db.users.bulkPut(data.users)
    if (Array.isArray(data.subjects)) await db.subjects.bulkPut(data.subjects)
    if (Array.isArray(data.books)) await db.books.bulkPut(data.books)
    if (Array.isArray(data.adminDrafts)) await db.adminDrafts.bulkPut(data.adminDrafts)
    if (Array.isArray(data.answerDrafts)) await db.answerDrafts.bulkPut(data.answerDrafts)
    if (Array.isArray(data.notebooks)) await db.notebooks.bulkPut(data.notebooks)
    if (Array.isArray(data.answers)) await db.answers.bulkPut(data.answers)
    if (Array.isArray(data.bookmarks)) await db.bookmarks.bulkPut(data.bookmarks)
    if (Array.isArray(data.favorites)) await db.favorites.bulkPut(data.favorites)
    if (Array.isArray(data.notes)) await db.notes.bulkPut(data.notes)
    if (Array.isArray(data.history)) await db.history.bulkPut(data.history)
    if (Array.isArray(data.notificationHistory)) await db.notificationHistory.bulkPut(data.notificationHistory)
    if (Array.isArray(data.settings)) await db.settings.bulkPut(data.settings)
    if (Array.isArray(data.files)) await db.files.bulkPut((data.files as Array<Omit<FileRecord, 'data'> & { data: string }>).map((item) => ({ ...item, data: dataUrlToBlob(item.data) })))
    if (Array.isArray(data.schedules)) await db.schedules.bulkPut(data.schedules)
    if (Array.isArray(data.scheduleLessons)) await db.scheduleLessons.bulkPut(data.scheduleLessons)
    if (Array.isArray(data.bellSchedules)) await db.bellSchedules.bulkPut(data.bellSchedules)
    if (Array.isArray(data.bellPeriods)) await db.bellPeriods.bulkPut(data.bellPeriods)
    if (Array.isArray(data.scheduleExceptions)) await db.scheduleExceptions.bulkPut(data.scheduleExceptions)
    if (Array.isArray(data.homework)) await db.homework.bulkPut(data.homework)
    if (Array.isArray(data.focusSessions)) await db.focusSessions.bulkPut((data.focusSessions as FocusSession[]).map(portableFocus))
    if (Array.isArray(data.lessonReviews)) await db.lessonReviews.bulkPut(data.lessonReviews)
    if (Array.isArray(data.schoolCalendar)) await db.schoolCalendar.bulkPut(data.schoolCalendar)
    if (Array.isArray(data.schoolEvents)) await db.schoolEvents.bulkPut(data.schoolEvents)
    if (Array.isArray(data.gdzSources)) await db.gdzSources.bulkPut(data.gdzSources)
    if (Array.isArray(data.gdzBooks)) await db.gdzBooks.bulkPut(data.gdzBooks)
    if (Array.isArray(data.subgroups)) await db.subgroups.bulkPut(data.subgroups)
    if (Array.isArray(data.classmates)) await db.classmates.bulkPut(data.classmates)
    if (Array.isArray(data.teachers)) await db.teachers.bulkPut(data.teachers)
    if (Array.isArray(data.moods)) await db.moods.bulkPut(data.moods)
    if (Array.isArray(data.grades)) await db.grades.bulkPut(data.grades)
    if (Array.isArray(data.trash)) await db.trash.bulkPut(data.trash.map((item) => ({ ...item, payload: { ...item.payload, files: (item.payload.files ?? []).map((file: Omit<FileRecord, 'data'> & { data: string }) => ({ ...file, data: dataUrlToBlob(file.data) })) } })) as TrashItem[])
  })
  // Old backups did not contain external-source records. Recreate only the
  // built-in connector after restoring, without touching the imported data.
  await seedDatabase()
}

export function downloadBackup(data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `studyflow-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Explicit safety export before a whole-profile/database removal, not a hidden second trash. */
export async function prepareRemovalBackup(userId?: string) {
  if (!confirm('Перед удалением будет скачана резервная копия. Она содержит личные данные: храните её у себя. Продолжить? / Перед видаленням буде завантажено резервну копію з особистими даними. Продовжити?')) throw new Error('Отменено / Скасовано')
  const data = await exportFullBackup()
  const scoped = userId ? Object.fromEntries(Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? value.filter((row: { id?: string; userId?: string }) => key === 'users' ? row.id === userId : row.userId === userId || (key === 'subjects' && !row.userId)) : value])) : data
  downloadBackup(scoped)
  if (!confirm('Проверьте, что резервный файл сохранён. Только затем подтвердите удаление. / Перевірте, що резервний файл збережено. Лише після цього підтвердьте видалення.')) throw new Error('Удаление отменено; резервная копия сохранена отдельно. / Видалення скасовано; резервна копія окремо.')
}
