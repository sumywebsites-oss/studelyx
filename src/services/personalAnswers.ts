import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import type { Answer } from '../types'
import { answerFingerprint, answerRevision, normalizeAnswerContent, readAnswerPackage, type AnswerContent, type ParsedAnswers } from './personalAnswersModel'

const changed = 'Запись или профиль изменились. Откройте ответ заново. / Запис або профіль змінилися. Відкрийте відповідь знову.'
async function checkOwner(userId: string) {
  if (useAppStore.getState().userId !== userId || !await db.users.get(userId)) throw Error(changed)
}
async function checkLinks(userId: string, content: AnswerContent) {
  const subject = await db.subjects.get(content.subjectId)
  if (!subject || (subject.userId && subject.userId !== userId)) throw Error('Предмет недоступен / Предмет недоступний')
  if (content.bookId) { const book = await db.books.get(content.bookId); if (!book || book.userId !== userId || book.subjectId !== content.subjectId) throw Error('Учебник не относится к выбранному предмету / Підручник не належить обраному предмету') }
}
export async function savePersonalAnswer(userId: string, draft: AnswerContent, original?: Answer, draftToken?:{id:string;revision:string}) {
  const content = normalizeAnswerContent(draft)
  return db.transaction('rw', [db.users, db.subjects, db.books, db.answers, db.favorites,db.files,db.answerDrafts], async () => {
    await checkOwner(userId); await checkLinks(userId, content)
    const current = original && await db.answers.get(original.id)
    if (original && (!current || current.userId !== userId || answerRevision(current) !== answerRevision(original))) throw Error(changed)
    for(const id of content.attachmentIds??[]){const file=await db.files.get(id);if(!file||file.userId!==userId)throw Error('Вложение недоступно / Вкладення недоступне')}
    if(draftToken){const savedDraft=await db.answerDrafts.get(draftToken.id);if(savedDraft?.userId!==userId||savedDraft.revision!==draftToken.revision||savedDraft.completed)throw Error(changed);await db.answerDrafts.put({...savedDraft,completed:true})}
    const now = new Date().toISOString(), answer: Answer = {...current, ...content, attachmentIds:content.attachmentIds??[], id: current?.id ?? crypto.randomUUID(), userId, createdAt: current?.createdAt ?? now, updatedAt: now}
    await db.answers.put(answer)
    const subject = await db.subjects.get(content.subjectId)
    await db.favorites.where('userId').equals(userId).filter(f => f.entityType === 'answer' && f.entityId === answer.id).modify({title: `№ ${answer.exercise}`, titleRu: `№ ${answer.exercise}`, subtitle: subject?.nameUk ?? '', subtitleRu: subject?.nameRu ?? ''})
    await checkOwner(userId)
    return answer
  })
}
export async function markPersonalAnswerRead(userId: string, id: string) {
  await db.transaction('rw', [db.users, db.answers], async () => {
    await checkOwner(userId)
    const answer = await db.answers.get(id)
    if (!answer || answer.userId !== userId) throw Error(changed)
    await db.answers.update(id, {viewedAt: new Date().toISOString()})
  })
}
export async function setPersonalAnswerFavorite(userId: string, id: string) {
  return db.transaction('rw', [db.users, db.answers, db.favorites], async () => {
    await checkOwner(userId)
    const answer = await db.answers.get(id)
    if (!answer || answer.userId !== userId) throw Error(changed)
    const existing = await db.favorites.where('userId').equals(userId).filter(f => f.entityType === 'answer' && f.entityId === id).toArray()
    if (existing.length) await db.favorites.bulkDelete(existing.map(f => f.id))
    else await db.favorites.add({id: crypto.randomUUID(), userId, entityType: 'answer', entityId: id, title: `№ ${answer.exercise}`, createdAt: new Date().toISOString()})
    return !existing.length
  })
}
/** Import is an append-only transaction; foreign IDs and timestamps are never restored. */
export async function importPersonalAnswers(userId: string, input: ParsedAnswers, subjectMap: Record<string, string>, bookMap: Record<string, string>) {
  const parsed = readAnswerPackage({format: 'studelyx-answers', version: 1, subjects: input.subjects, books: input.books, answers: input.answers})
  return db.transaction('rw', [db.users, db.subjects, db.books, db.answers], async () => {
    await checkOwner(userId)
    const current = await db.answers.where('userId').equals(userId).toArray(), fingerprints = new Set(current.map(answerFingerprint))
    const created: Answer[] = [], now = new Date().toISOString()
    let duplicates = 0
    for (const row of parsed.answers) {
      if (!subjectMap[row.subjectId]) throw Error('Выберите предмет для каждой группы / Оберіть предмет для кожної групи')
      const content = normalizeAnswerContent({...row, subjectId: subjectMap[row.subjectId], bookId: row.bookId ? bookMap[row.bookId] || undefined : undefined})
      await checkLinks(userId, content)
      const fingerprint = answerFingerprint(content)
      if (fingerprints.has(fingerprint)) { duplicates++; continue }
      fingerprints.add(fingerprint);created.push({...content, id: crypto.randomUUID(), userId, createdAt: now, updatedAt: now})
    }
    await db.answers.bulkAdd(created);await checkOwner(userId)
    return {created: created.length, duplicates, firstId: created[0]?.id}
  })
}
