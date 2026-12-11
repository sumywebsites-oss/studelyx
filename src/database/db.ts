import Dexie, { type EntityTable } from 'dexie'
import type { LessonReview } from '../services/lessonReviewModel'
import type { AdminDraftRecord } from '../services/adminDrafts'
import type { AnswerDraftRecord } from '../services/answerDrafts'
import type { FocusSession } from '../services/focusModel'
import type { TrashItem } from '../services/trashTypes'
import type { Answer, BellPeriod, BellSchedule, Book, Bookmark, Classmate, ClassSubgroup, Favorite, FileRecord, GdzBook, GdzSource, GradeEntry, HistoryEntry, Homework, MoodEntry, NewsItem, Note, NotificationHistoryEntry, Notebook, Schedule, ScheduleException, ScheduleLesson, SchoolCalendarDay, SchoolEvent, StudySpace, Subject, SyncAccount, Teacher, User, UserSettings } from '../types'
import { bundledBooksForUser } from '../data/bundledBooks'
import { planDefaultGdzBooks, DEFAULT_GDZ_SOURCE_TEMPLATES } from '../data/gdzCatalog'
import { subjects } from '../data/seed'

const secondShiftTimes = [['13:30','14:15'],['14:25','15:10'],['15:30','16:15'],['16:25','17:10'],['17:20','18:05'],['18:15','19:00'],['19:10','19:55']]

class Study8Database extends Dexie {
  trash!: EntityTable<TrashItem, 'id'>
  users!: EntityTable<User, 'id'>
  subjects!: EntityTable<Subject, 'id'>
  books!: EntityTable<Book, 'id'>
  notebooks!: EntityTable<Notebook, 'id'>
  adminDrafts!: EntityTable<AdminDraftRecord, 'id'>
  answerDrafts!: EntityTable<AnswerDraftRecord, 'id'>
  answers!: EntityTable<Answer, 'id'>
  bookmarks!: EntityTable<Bookmark, 'id'>
  favorites!: EntityTable<Favorite, 'id'>
  notes!: EntityTable<Note, 'id'>
  history!: EntityTable<HistoryEntry, 'id'>
  notificationHistory!: EntityTable<NotificationHistoryEntry, 'id'>
  settings!: EntityTable<UserSettings, 'id'>
  files!: EntityTable<FileRecord, 'id'>
  schedules!: EntityTable<Schedule, 'id'>
  scheduleLessons!: EntityTable<ScheduleLesson, 'id'>
  bellSchedules!: EntityTable<BellSchedule, 'id'>
  bellPeriods!: EntityTable<BellPeriod, 'id'>
  scheduleExceptions!: EntityTable<ScheduleException, 'id'>
  homework!: EntityTable<Homework, 'id'>
  focusSessions!: EntityTable<FocusSession, 'id'>
  lessonReviews!: EntityTable<LessonReview, 'id'>
  schoolCalendar!: EntityTable<SchoolCalendarDay, 'id'>
  schoolEvents!: EntityTable<SchoolEvent, 'id'>
  gdzSources!: EntityTable<GdzSource, 'id'>
  gdzBooks!: EntityTable<GdzBook, 'id'>
  syncAccounts!: EntityTable<SyncAccount, 'id'>
  spaces!: EntityTable<StudySpace, 'id'>
  news!: EntityTable<NewsItem, 'id'>
  subgroups!: EntityTable<ClassSubgroup, 'id'>
  classmates!: EntityTable<Classmate, 'id'>
  teachers!: EntityTable<Teacher, 'id'>
  moods!: EntityTable<MoodEntry, 'id'>
  grades!: EntityTable<GradeEntry, 'id'>

  constructor() {
    super('study8-local')
    this.version(1).stores({
      users: 'id, name',
      subjects: 'id, nameUk, nameRu, userId',
      books: 'id, userId, subjectId, lastOpenedAt',
      answers: 'id, userId, subjectId, bookId, exercise, viewedAt',
      bookmarks: 'id, userId, bookId, [bookId+page], createdAt',
      favorites: 'id, userId, entityType, entityId, createdAt',
      notes: 'id, userId, entityType, entityId, updatedAt',
      history: 'id, userId, type, createdAt',
      settings: 'id, &userId',
      files: 'id, userId, createdAt',
      schedules: 'id, userId, active',
      scheduleLessons: 'id, userId, scheduleId, dayOfWeek, [userId+dayOfWeek], lessonNumber',
      bellSchedules: 'id, userId, active',
      bellPeriods: 'id, userId, templateId, [templateId+lessonNumber]',
      scheduleExceptions: 'id, userId, date, [userId+date], lessonNumber',
      homework: 'id, userId, subjectId, dueDate, status',
      schoolCalendar: 'id, userId, date, [userId+date], type',
    })
    this.version(2).stores({
      users: 'id, name',
      subjects: 'id, nameUk, nameRu, userId',
      books: 'id, userId, subjectId, lastOpenedAt',
      answers: 'id, userId, subjectId, bookId, exercise, viewedAt',
      bookmarks: 'id, userId, bookId, [bookId+page], createdAt',
      favorites: 'id, userId, entityType, entityId, createdAt',
      notes: 'id, userId, entityType, entityId, updatedAt',
      history: 'id, userId, type, createdAt',
      settings: 'id, &userId',
      files: 'id, userId, createdAt',
      schedules: 'id, userId, active',
      scheduleLessons: 'id, userId, scheduleId, dayOfWeek, [userId+dayOfWeek], lessonNumber',
      bellSchedules: 'id, userId, active',
      bellPeriods: 'id, userId, templateId, [templateId+lessonNumber]',
      scheduleExceptions: 'id, userId, date, [userId+date], lessonNumber',
      homework: 'id, userId, subjectId, dueDate, status',
      schoolCalendar: 'id, userId, date, [userId+date], type',
      gdzSources: 'id, userId, enabled, provider',
      gdzBooks: 'id, userId, sourceId, subjectId, bookId, createdAt',
    })
    this.version(3).stores({
      users: 'id, name',
      subjects: 'id, nameUk, nameRu, userId',
      books: 'id, userId, subjectId, lastOpenedAt',
      answers: 'id, userId, subjectId, bookId, exercise, viewedAt',
      bookmarks: 'id, userId, bookId, [bookId+page], createdAt',
      favorites: 'id, userId, entityType, entityId, createdAt',
      notes: 'id, userId, entityType, entityId, updatedAt',
      history: 'id, userId, type, createdAt',
      settings: 'id, &userId',
      files: 'id, userId, createdAt',
      schedules: 'id, userId, active',
      scheduleLessons: 'id, userId, scheduleId, dayOfWeek, [userId+dayOfWeek], lessonNumber',
      bellSchedules: 'id, userId, active',
      bellPeriods: 'id, userId, templateId, [templateId+lessonNumber]',
      scheduleExceptions: 'id, userId, date, [userId+date], lessonNumber',
      homework: 'id, userId, subjectId, dueDate, status',
      schoolCalendar: 'id, userId, date, [userId+date], type',
      gdzSources: 'id, userId, enabled, provider',
      gdzBooks: 'id, userId, sourceId, subjectId, bookId, createdAt',
      syncAccounts: 'id, &userId, accountId, email',
    })
    this.version(4).stores({
      users: 'id, name',
      subjects: 'id, nameUk, nameRu, userId',
      books: 'id, userId, subjectId, lastOpenedAt',
      answers: 'id, userId, subjectId, bookId, exercise, viewedAt',
      bookmarks: 'id, userId, bookId, [bookId+page], createdAt',
      favorites: 'id, userId, entityType, entityId, createdAt',
      notes: 'id, userId, entityType, entityId, updatedAt',
      history: 'id, userId, type, createdAt',
      settings: 'id, &userId',
      files: 'id, userId, createdAt',
      schedules: 'id, userId, active',
      scheduleLessons: 'id, userId, scheduleId, dayOfWeek, [userId+dayOfWeek], lessonNumber',
      bellSchedules: 'id, userId, active',
      bellPeriods: 'id, userId, templateId, [templateId+lessonNumber]',
      scheduleExceptions: 'id, userId, date, [userId+date], lessonNumber',
      homework: 'id, userId, subjectId, dueDate, status',
      schoolCalendar: 'id, userId, date, [userId+date], type',
      gdzSources: 'id, userId, enabled, provider',
      gdzBooks: 'id, userId, sourceId, subjectId, bookId, createdAt',
      syncAccounts: 'id, &userId, accountId, email',
      spaces: 'id, userId, type, role',
      news: 'id, userId, spaceId, createdAt, read, [userId+read]',
    })
    this.version(5).stores({
      users: 'id, name', subjects: 'id, nameUk, nameRu, userId', books: 'id, userId, subjectId, lastOpenedAt',
      answers: 'id, userId, subjectId, bookId, exercise, viewedAt', bookmarks: 'id, userId, bookId, [bookId+page], createdAt',
      favorites: 'id, userId, entityType, entityId, createdAt', notes: 'id, userId, entityType, entityId, updatedAt', history: 'id, userId, type, createdAt',
      settings: 'id, &userId', files: 'id, userId, createdAt', schedules: 'id, userId, active',
      scheduleLessons: 'id, userId, scheduleId, dayOfWeek, [userId+dayOfWeek], lessonNumber', bellSchedules: 'id, userId, active, shift',
      bellPeriods: 'id, userId, templateId, [templateId+lessonNumber]', scheduleExceptions: 'id, userId, date, [userId+date], lessonNumber',
      homework: 'id, userId, subjectId, dueDate, status', schoolCalendar: 'id, userId, date, [userId+date], type',
      gdzSources: 'id, userId, enabled, provider', gdzBooks: 'id, userId, sourceId, subjectId, bookId, createdAt',
      syncAccounts: 'id, &userId, accountId, email', spaces: 'id, userId, type, role', news: 'id, userId, spaceId, createdAt, read, [userId+read]',
      subgroups: 'id, userId, createdAt', classmates: 'id, userId, fullName, createdAt',
    })
    this.version(6).stores({
      users: 'id, name', subjects: 'id, nameUk, nameRu, userId', books: 'id, userId, subjectId, lastOpenedAt',
      answers: 'id, userId, subjectId, bookId, exercise, viewedAt', bookmarks: 'id, userId, bookId, [bookId+page], createdAt',
      favorites: 'id, userId, entityType, entityId, createdAt', notes: 'id, userId, entityType, entityId, updatedAt', history: 'id, userId, type, createdAt',
      settings: 'id, &userId', files: 'id, userId, createdAt', schedules: 'id, userId, active',
      scheduleLessons: 'id, userId, scheduleId, dayOfWeek, [userId+dayOfWeek], lessonNumber', bellSchedules: 'id, userId, active, shift',
      bellPeriods: 'id, userId, templateId, [templateId+lessonNumber]', scheduleExceptions: 'id, userId, date, [userId+date], lessonNumber',
      homework: 'id, userId, subjectId, dueDate, status', schoolCalendar: 'id, userId, date, [userId+date], type',
      schoolEvents: 'id, userId, startDate, endDate, type, [userId+startDate]',
      gdzSources: 'id, userId, enabled, provider', gdzBooks: 'id, userId, sourceId, subjectId, bookId, createdAt',
      syncAccounts: 'id, &userId, accountId, email', spaces: 'id, userId, type, role', news: 'id, userId, spaceId, createdAt, read, [userId+read]',
      subgroups: 'id, userId, createdAt', classmates: 'id, userId, fullName, createdAt',
    })
    this.version(7).stores({
      notificationHistory: 'id, userId, type, createdAt, &sourceKey',
    })
    this.version(8).stores({
      teachers: 'id, userId, fullName, updatedAt, *subjectIds',
    })
    this.version(9).stores({
      moods: 'id, userId, date, &[userId+date], updatedAt',
    })
    this.version(10).stores({
      grades: 'id, userId, subjectId, date, [userId+date], createdAt',
    })
    this.version(11).stores({ trash: 'id, userId, kind, deletedAt' })
    this.version(12).stores({ scheduleEdits: 'id, userId, createdAt, undone' })
    this.version(13).stores({ focusSessions: 'id, userId, &activeUserId, startedAt' })
    this.version(14).stores({ lessonReviews: 'id, userId, date, subjectId, [userId+date+lessonId]' })
    this.version(15).stores({ notebooks: 'id, userId, subjectId, updatedAt, [userId+subjectId]' })
    this.version(16).stores({ adminDrafts: 'id, userId, ownerUid, updatedAt' })
    this.version(17).stores({ answerDrafts: 'id, userId, updatedAt' })
  }
}

export const db = new Study8Database()

export async function seedDatabase() {
  for (const subject of subjects) {
    const existing = await db.subjects.get(subject.id)
    if (existing) await db.subjects.update(subject.id, {
      nameUk: subject.nameUk,
      nameRu: subject.nameRu,
      icon: subject.icon,
      color: subject.color,
      minGrade: subject.minGrade,
      maxGrade: subject.maxGrade,
      optional: subject.optional,
    })
    else await db.subjects.add(subject)
  }
  const legacyUsers = await db.users.toArray()
  for (const user of legacyUsers) {
    if (user.grade === undefined) await db.users.update(user.id, { grade: 8 })
    for (const template of bundledBooksForUser(user.id)) {
      const existing = await db.books.get(template.id)
      if (!existing) continue
      const hasStoredFile = Boolean(existing.fileId && await db.files.get(existing.fileId))
      await db.books.update(existing.id, {
        coverUrl: template.coverUrl,
        sourceUrl: template.sourceUrl,
        sourceType: hasStoredFile ? 'downloaded' : 'bundled',
      })
    }
  }
  const packagedBooks = await db.books.filter((book) => Boolean(book.sourceUrl?.includes('/textbooks/'))).toArray()
  for (const book of packagedBooks) {
    const hasStoredFile = Boolean(book.fileId && await db.files.get(book.fileId))
    const expectedType = hasStoredFile ? 'downloaded' : 'bundled'
    if (book.sourceType !== expectedType) await db.books.update(book.id, { sourceType: expectedType })
  }
  for (const user of legacyUsers) {
    const settings = await db.settings.where('userId').equals(user.id).first()
    if (settings && settings.newsNotifications === undefined) await db.settings.update(settings.id, { newsNotifications: false })
    if (settings && settings.subjectCatalogVersion !== 2) await db.settings.update(settings.id, { subjectCatalogVersion: 2, hiddenSubjectIds: settings.hiddenSubjectIds ?? [] })
    if (settings && settings.academicYearStartYear === undefined) {
      const today = new Date()
      await db.settings.update(settings.id, { academicYearStartYear: today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1 })
    }
    if (!(await db.schoolEvents.where('userId').equals(user.id).count())) {
      const legacyDays = (await db.schoolCalendar.where('userId').equals(user.id).toArray())
        .filter((day) => day.type === 'vacation' || day.type === 'holiday')
        .sort((a, b) => a.date.localeCompare(b.date))
      const ranges: Array<{ startDate: string; endDate: string; title: string; type: 'vacation' | 'holiday' }> = []
      for (const day of legacyDays) {
        const previous = ranges.at(-1)
        const gap = previous ? Math.round((new Date(`${day.date}T12:00:00`).getTime() - new Date(`${previous.endDate}T12:00:00`).getTime()) / 86_400_000) : 0
        if (previous && gap === 1 && previous.type === day.type && previous.title === day.title) previous.endDate = day.date
        else ranges.push({ startDate: day.date, endDate: day.date, title: day.title || (day.type === 'vacation' ? 'Канікули' : 'Свято'), type: day.type as 'vacation' | 'holiday' })
      }
      if (ranges.length) await db.schoolEvents.bulkAdd(ranges.map((range) => ({ ...range, id: crypto.randomUUID(), userId: user.id, createdAt: new Date().toISOString() })))
    }
    const templates = await db.bellSchedules.where('userId').equals(user.id).toArray()
    const firstShift = templates.find((template) => template.active) ?? templates[0]
    if (firstShift && firstShift.shift === undefined) await db.bellSchedules.update(firstShift.id, { shift: 1 })
    if (templates.length && !templates.some((template) => template.shift === 2)) {
      const secondId = `second-shift-${user.id}`
      await db.bellSchedules.put({ id: secondId, userId: user.id, nameUk: 'Друга зміна', nameRu: 'Вторая смена', active: false, shift: 2 })
      await db.bellPeriods.bulkPut(secondShiftTimes.map(([startTime, endTime], index) => ({ id: `${secondId}-${index + 1}`, userId: user.id, templateId: secondId, lessonNumber: index + 1, startTime, endTime })))
    }
    if (settings?.setupComplete !== undefined) continue
    const createdAt = new Date().toISOString()
    for (const { key, ...source } of DEFAULT_GDZ_SOURCE_TEMPLATES) {
      const id = `${key}-${user.id}`
      if (await db.gdzSources.get(id)) await db.gdzSources.update(id, source)
      else await db.gdzSources.add({ ...source, id, userId: user.id, enabled: true, builtIn: true, createdAt })
    }
    if (settings) await db.settings.update(settings.id, { setupComplete: true, defaultSourcesEnabled: true })
  }
  for (const user of legacyUsers) {
    await db.transaction('rw',[db.books,db.gdzSources,db.gdzBooks],async()=>{
      const userBooks = await db.books.where('userId').equals(user.id).toArray()
      const userSources = await db.gdzSources.where('userId').equals(user.id).toArray()
      const existing = await db.gdzBooks.where('userId').equals(user.id).toArray()
      const writes = planDefaultGdzBooks(user.id,userBooks,userSources,existing)
      if(writes.length)await db.gdzBooks.bulkPut(writes)
    })
  }
}

export async function resetDatabase() {
  const { prepareRemovalBackup } = await import('../services/backup')
  const { requireParentalFeature } = await import('../services/parentalControl')
  for (const profile of await db.users.toArray()) requireParentalFeature(profile.id, 'profileRemoval')
  await prepareRemovalBackup()
  await db.delete()
  await db.open()
  await seedDatabase()
}
