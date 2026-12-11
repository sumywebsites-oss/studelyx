import { db } from '../database/db'
import { homeworkPatch, type HomeworkDraft } from './homeworkModel'
import type { Homework } from '../types'
import { confirmedHomeworkDeadline, homeworkScheduleTables } from './homeworkScheduleData'
import {emitInterfaceSound} from './interfaceSounds'

export async function saveHomeworkDraft(userId: string, draft: HomeworkDraft, files: File[], original?: Homework) {
  const patch = homeworkPatch(draft, original)
  if (files.some(file => file.size > 25 * 1024 * 1024)) throw new Error('Файл понад 25 МБ / Файл больше 25 МБ')
  const saved = await db.transaction('rw', [...new Set([db.homework, db.files, db.books, ...homeworkScheduleTables])], async () => {
    const current = original ? await db.homework.get(original.id) : undefined
    if (original && (!current || current.userId !== userId || JSON.stringify(current) !== JSON.stringify(original))) throw new Error('Завдання змінилось в іншому вікні. Чернетка залишилась; відкрий завдання знову. / Задание изменилось в другом окне. Черновик сохранён в форме; откройте задание заново.')
    if (!await db.subjects.get(patch.subjectId || current?.subjectId || '')) throw new Error('Предмет не знайдено / Предмет не найден')
    if (patch.bookId && (await db.books.get(patch.bookId))?.userId !== userId) throw new Error('Книжку не знайдено / Книга не найдена')
    if (current?.origin !== 'microsoft-teams' && draft.deadlineMode === 'next-lesson') {
      if (draft.nextLesson) Object.assign(patch, await confirmedHomeworkDeadline(userId, draft.subjectId, draft.nextLesson))
      else if (!current?.dueRule || current.subjectId !== draft.subjectId) throw new Error('Оберіть наступний урок або вкажіть дату вручну / Выберите следующий урок или укажите дату вручную')
      if ((patch.dueDate ?? current?.dueDate ?? '') < draft.assignedDate) throw new Error('Термін раніше видачі / Срок раньше выдачи')
    }
    const attachments = [...(current?.attachments || [])]
    if (files.length && attachments.length + files.length > 6) throw new Error('До 6 вкладень на завдання / До 6 вложений на задание')
    for (const file of files) {
      const id = crypto.randomUUID()
      await db.files.add({id,userId,name:file.name,type:file.type,size:file.size,data:file,createdAt:new Date().toISOString()})
      attachments.push(id)
    }
    const item = {...current,...patch,id:current?.id || crypto.randomUUID(),userId,attachments} as Homework
    await db.homework.put(item)
    return item
  })
  emitInterfaceSound(!original?'homeworkAdded':saved.status==='done'&&original.status!=='done'?'task':original.status==='done'&&['pending','progress'].includes(saved.status)?'taskReopened':'save',userId)
  return saved
}

/** Scoped optimistic patch: never restores a deleted row or overwrites another window. */
export async function updateHomeworkItem(userId: string, original: Homework, patch: Partial<Pick<Homework,'status'|'debtDisposition'>>) {
  await db.transaction('rw',db.homework,async()=>{
    const current=await db.homework.get(original.id)
    if(!current || current.userId!==userId || JSON.stringify(current)!==JSON.stringify(original)) throw new Error('Завдання вже змінилося. Повтори дію. / Задание уже изменилось. Повторите действие.')
    const changed=await db.homework.update(original.id,patch)
    if(changed!==1)throw new Error('Статус не збережено. Повтори дію. / Статус не сохранён. Повторите действие.')
  })
  if(patch.status&&patch.status!==original.status)emitInterfaceSound(patch.status==='done'?'task':original.status==='done'&&['pending','progress'].includes(patch.status)?'taskReopened':'save',userId)
}
