import { db } from '../database/db'
import { makeLessonReview, type LessonReviewDraft, type LessonReviewTarget } from './lessonReviewModel'

export async function saveLessonReview(target: LessonReviewTarget, draft: LessonReviewDraft, expectedRevision: number) {
  return db.transaction('rw', [db.lessonReviews, db.users], async () => {
    if (!await db.users.get(target.userId)) throw new Error('Профіль недоступний.')
    const matches = await db.lessonReviews.where('[userId+date+lessonId]').equals([target.userId,target.date,target.lessonId]).toArray()
    if (matches.length > 1) throw new Error('Знайдено дублікати підсумку після імпорту. Дані не змінено.')
    const current = matches[0]
    if ((current?.revision ?? 0) !== expectedRevision) throw new Error('Підсумок уже змінено в іншому вікні. Закрий форму й відкрий знову; твої зміни не перезаписано.')
    const updated = makeLessonReview(target,draft,current)
    await db.lessonReviews.put(updated)
    return updated
  })
}
export async function deleteLessonReview(userId: string, id: string, expectedRevision: number) {
  await db.transaction('rw',db.lessonReviews,async()=>{
    const row = await db.lessonReviews.get(id)
    if (!row || row.userId !== userId || row.revision !== expectedRevision) throw new Error('Підсумок уже змінено. Онови форму перед видаленням.')
    await db.lessonReviews.put({...row,deletedAt:new Date().toISOString(),updatedAt:new Date().toISOString(),revision:row.revision+1})
  })
}

export async function restoreLessonReview(userId: string, id: string, expectedRevision: number) {
  await db.transaction('rw',db.lessonReviews,async()=>{
    const row = await db.lessonReviews.get(id)
    if (!row || row.userId !== userId || row.revision !== expectedRevision || !row.deletedAt) throw new Error('Підсумок уже змінено. Онови список.')
    const {deletedAt: _deletedAt, ...active} = row
    await db.lessonReviews.put({...active,updatedAt:new Date().toISOString(),revision:row.revision+1})
  })
}
