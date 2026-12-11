import { db } from '../database/db'
import { subjectAvailableForGrade } from '../data/seed'
import type { AcademicYearRecord, Language } from '../types'
import { academicYearStartForDate, canStartNextAcademicYear } from './academicYear'
import { moveManyToTrash, type TrashSelection } from './trashOperations'
import { offerTrashUndo } from './trash'

export type AcademicRetention = { books: boolean; gdz: boolean; materials: boolean; homework: boolean; schedule: boolean }
export const KEEP_ALL: AcademicRetention = { books: true, gdz: true, materials: true, homework: true, schedule: true }

export async function applyAcademicTransition(input: {
  userId: string; expectedGrade: number; expectedYear: number;
  mode: 'promote' | 'repeat'; classLetter: string;
  retention: AcademicRetention; selectedNewSubjectIds: string[];
}, now = new Date()): Promise<AcademicYearRecord> {
  let archiveId: string | undefined
  let language: Language = 'uk'
  const result = await db.transaction('rw', db.tables, async () => {
    const user = await db.users.get(input.userId)
    const settings = await db.settings.where('userId').equals(input.userId).first()
    if (!user || !settings) throw new Error('profile-missing')
    const fromYear = settings.academicYearStartYear ?? academicYearStartForDate(now)
    if (user.grade !== input.expectedGrade || fromYear !== input.expectedYear) throw new Error('transition-stale')
    if (!canStartNextAcademicYear(fromYear, now)) throw new Error('transition-too-early')
    if (!['promote', 'repeat'].includes(input.mode) || !Number.isInteger(user.grade) || user.grade < 1 || user.grade > 11 || (input.mode === 'promote' && user.grade >= 11)) throw new Error('transition-invalid')
    const targetYear = fromYear + 1, toGrade = input.mode === 'repeat' ? user.grade : user.grade + 1
    // Repeating is a metadata-only operation, regardless of any stale cleanup controls.
    const retention = input.mode === 'repeat' ? KEEP_ALL : input.retention
    if (Object.keys(KEEP_ALL).some(key => typeof retention[key as keyof AcademicRetention] !== 'boolean')) throw new Error('transition-invalid')
    const userId = user.id
    language = settings.language
    const selection: TrashSelection = []
    const include = async (kind: TrashSelection[number]['kind']) => {
      const rows = await db.table(kind).where('userId').equals(userId).toArray()
      selection.push({ kind, ids: rows.map(row => row.id) })
    }
    if (!retention.books) await include('books')
    if (!retention.gdz) {
      await include('gdzBooks')
      selection.push({ kind: 'gdzSources', ids: (await db.gdzSources.where('userId').equals(userId).filter(source => !source.builtIn).toArray()).map(row => row.id) })
    }
    if (!retention.materials) for (const kind of ['answers', 'bookmarks', 'favorites', 'notes', 'history', 'notebooks'] as const) await include(kind)
    if (!retention.homework) await include('homework')
    if (!retention.schedule) {
      for (const kind of ['scheduleLessons', 'scheduleExceptions', 'schoolCalendar'] as const) await include(kind)
      selection.push({ kind: 'schoolEvents', ids: (await db.schoolEvents.where('userId').equals(userId).filter(event => event.endDate < `${targetYear}-09-01`).toArray()).map(row => row.id) })
    }
    archiveId = await moveManyToTrash(userId, selection, language === 'ru' ? 'Материалы прошлого учебного года' : 'Матеріали минулого навчального року', language, false)
    const record: AcademicYearRecord = {
      id: crypto.randomUUID(), mode: input.mode, fromYear, toYear: targetYear,
      fromGrade: user.grade, toGrade, classLetter: input.classLetter.trim().slice(0, 4).toUpperCase() || undefined,
      recordedAt: now.toISOString(),
    }
    await db.users.update(userId, { grade: toGrade, classLetter: record.classLetter, academicYearHistory: [...(user.academicYearHistory ?? []), record] })
    // Keep the repeat path free of subject reclassification as well as deletion.
    if (input.mode === 'repeat') await db.settings.update(settings.id, { academicYearStartYear: targetYear })
    else {
      const newSubjects = (await db.subjects.toArray()).filter(subject => (!subject.userId || subject.userId === userId) && subjectAvailableForGrade(subject, toGrade) && !subjectAvailableForGrade(subject, user.grade))
      const newIds = new Set(newSubjects.map(subject => subject.id)), selected = new Set(input.selectedNewSubjectIds)
      await db.settings.update(settings.id, { academicYearStartYear: targetYear, hiddenSubjectIds: [
        ...(settings.hiddenSubjectIds ?? []).filter(id => !newIds.has(id)), ...newSubjects.filter(subject => !selected.has(subject.id)).map(subject => subject.id),
      ] })
    }
    return record
  })
  // Undo restores the archived content, not the independently recorded school-year transition.
  if (archiveId) offerTrashUndo(archiveId, input.userId, language)
  return result
}
