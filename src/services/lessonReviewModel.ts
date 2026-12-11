import type { ResolvedLesson } from '../types/index.ts'

export interface LessonReview {
  id: string; userId: string; lessonId: string; date: string; subjectId: string;
  subjectName: string; teacher: string; lessonNumber: number; startTime: string; endTime: string;
  answers?: number; praise?: number; note: string;
  revision: number; createdAt: string; updatedAt: string; deletedAt?: string;
}
export interface LessonReviewDraft { answers: string | number; praise: string | number; note: string }
export type LessonReviewTarget = Pick<LessonReview, 'userId' | 'lessonId' | 'date' | 'subjectId' | 'subjectName' | 'teacher' | 'lessonNumber' | 'startTime' | 'endTime'>

export function validReviewDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T12:00:00')
  return Number.isFinite(date.getTime()) && `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}` === value
}
export function reviewCount(value: string | number | undefined): number | undefined {
  if (value === undefined || typeof value === 'string' && !value.trim()) return undefined
  if (!/^(0|[1-9]\d*)$/.test(String(value)) || Number(value) > 1000) throw new Error('Вкажи ціле число від 0 до 1000 або залиш поле порожнім.')
  return Number(value)
}
export function reviewTarget(lesson: ResolvedLesson): LessonReviewTarget | undefined {
  if (!lesson.occurrenceDate || !validReviewDate(lesson.occurrenceDate)) return undefined
  return { userId: lesson.userId, lessonId: lesson.id, date: lesson.occurrenceDate, subjectId: lesson.subjectId,
    subjectName: lesson.subject?.nameUk || lesson.subject?.nameRu || lesson.subjectId, teacher: lesson.teacher,
    lessonNumber: lesson.lessonNumber, startTime: lesson.startTime, endTime: lesson.endTime }
}
export function canReviewLesson(target: LessonReviewTarget, now = new Date()) {
  return validReviewDate(target.date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(target.startTime)
    && new Date(`${target.date}T${target.startTime}:00`).getTime() <= now.getTime()
}
export function makeLessonReview(target: LessonReviewTarget, draft: LessonReviewDraft, previous?: LessonReview, now = new Date()): LessonReview {
  if (previous && (previous.userId !== target.userId || previous.lessonId !== target.lessonId || previous.date !== target.date)) throw new Error('Це підсумок іншого уроку.')
  const snapshot = previous && !previous.deletedAt ? previous : target
  if (!canReviewLesson(snapshot, now)) throw new Error('Підсумок можна заповнити під час або після уроку, не наперед.')
  const answers = reviewCount(draft.answers), praise = reviewCount(draft.praise), note = draft.note.trim()
  if (note.length > 2000) throw new Error('Нотатка: не більше 2000 символів.')
  if (answers === undefined && praise === undefined && !note) throw new Error('Додай хоча б один показник або нотатку.')
  // Preserve the historical subject/teacher/time if the timetable changes afterwards.
  return { id: previous?.id ?? crypto.randomUUID(), userId: snapshot.userId, lessonId: snapshot.lessonId, date: snapshot.date,
    subjectId: snapshot.subjectId, subjectName: snapshot.subjectName, teacher: snapshot.teacher,
    lessonNumber: snapshot.lessonNumber, startTime: snapshot.startTime, endTime: snapshot.endTime,
    answers, praise, note, revision: (previous?.revision ?? 0)+1, createdAt: previous?.createdAt ?? now.toISOString(), updatedAt: now.toISOString() }
}
export function reviewSummary(records: LessonReview[], from: string, to: string, subjectId = '') {
  const rows = records.filter(r => !r.deletedAt && r.date >= from && r.date <= to && (!subjectId || r.subjectId === subjectId))
    .toSorted((a,b) => b.date.localeCompare(a.date) || b.lessonNumber-a.lessonNumber)
  const subjects = new Map<string, { id: string; name: string; lessons: number; answers: number; praise: number; answersRecorded: number; praiseRecorded: number }>()
  for (const row of rows) {
    const item = subjects.get(row.subjectId) ?? {id:row.subjectId,name:row.subjectName,lessons:0,answers:0,praise:0,answersRecorded:0,praiseRecorded:0}
    item.lessons++; item.answers += row.answers ?? 0; item.praise += row.praise ?? 0
    if (row.answers !== undefined) item.answersRecorded++
    if (row.praise !== undefined) item.praiseRecorded++
    subjects.set(row.subjectId,item)
  }
  return { rows, subjects: [...subjects.values()], answers: rows.reduce((s,r)=>s+(r.answers??0),0), praise: rows.reduce((s,r)=>s+(r.praise??0),0), answersRecorded: rows.filter(r=>r.answers!==undefined).length, praiseRecorded: rows.filter(r=>r.praise!==undefined).length }
}
