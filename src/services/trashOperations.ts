import { db } from '../database/db'
import type { Language } from '../types'
import { moveToTrash, offerTrashUndo } from './trash'
import { TRASH_TABLES, type TrashItem, type TrashPayload, type TrashTable } from './trashTypes'

export type TrashSelection = Array<{ kind: TrashTable; ids: string[] }>

export async function moveManyToTrash(userId: string, selection: TrashSelection, title: string, language: Language, notify = true) {
  const id = await db.transaction('rw', db.tables, async () => {
    const snapshots: TrashItem[] = []
    for (const { kind, ids } of selection) {
      const savedId = await moveToTrash(userId, kind, ids, title, language, false)
      if (savedId) snapshots.push((await db.trash.get(savedId))!)
    }
    if (!snapshots.length) return undefined
    const merged = snapshots[0]
    for (const snapshot of snapshots.slice(1)) {
      for (const [name, rows] of Object.entries(snapshot.payload)) {
        const table = name as TrashTable
        merged.payload[table] = [...new Map([...(merged.payload[table] ?? []), ...rows].map(row => [row.id, row])).values()]
      }
      merged.groupMemberships = [...(merged.groupMemberships ?? []), ...(snapshot.groupMemberships ?? [])]
      await db.trash.delete(snapshot.id)
    }
    await db.trash.put(merged)
    return merged.id
  })
  if (id && notify) offerTrashUndo(id, userId, language)
  return id
}

/** Atomic archive + replacement. A changed replacement is never overwritten during restore. */
export async function replaceWithTrash(userId: string, selection: TrashSelection, replacements: TrashPayload, title: string, language: Language, activeBellId?: string) {
  const id = await db.transaction('rw', db.tables, async () => {
    let archiveId = await moveManyToTrash(userId, selection, title, language, false)
    const kind = selection[0]?.kind
    if (!kind) return undefined
    if (!archiveId) {
      archiveId = crypto.randomUUID()
      await db.trash.add({ id: archiveId, userId, title, kind, deletedAt: new Date().toISOString(), payload: {} })
    }
    for (const [name, rows] of Object.entries(replacements)) {
      if (!TRASH_TABLES.includes(name as TrashTable) || rows.some(row => row.userId !== userId)) throw new Error('Invalid replacement owner/table')
      if (rows.length) await db.table(name).bulkAdd(rows)
    }
    await db.trash.update(archiveId, { replacements })
    if (activeBellId) {
      const settings = await db.settings.where('userId').equals(userId).first()
      if (settings) {
        await db.trash.update(archiveId, { activeBellChange: { before: settings.activeBellScheduleId, after: activeBellId } })
        await db.settings.update(settings.id, { activeBellScheduleId: activeBellId })
      }
    }
    return archiveId
  })
  if (id) offerTrashUndo(id, userId, language)
  return id
}

export async function detachHomeworkAttachment(userId: string, homeworkId: string, fileId: string, language: Language) {
  const id = await db.transaction('rw', [db.homework, db.files, db.books, db.notebooks, db.trash], async () => {
    const homework = await db.homework.get(homeworkId), file = await db.files.get(fileId)
    if (homework?.userId !== userId || file?.userId !== userId || !homework.attachments?.includes(fileId)) return undefined
    const archiveId = crypto.randomUUID()
    await db.trash.add({ id: archiveId, userId, kind: 'files', title: language === 'ru' ? 'Вложение задания' : 'Вкладення завдання', deletedAt: new Date().toISOString(), payload: { files: [file] }, attachmentLinks: [{ homeworkId, fileId }] })
    await db.homework.update(homeworkId, { attachments: homework.attachments.filter(id => id !== fileId) })
    const inHomework = await db.homework.where('userId').equals(userId).filter(row => !!row.attachments?.includes(fileId)).count()
    const inBooks = await db.books.where('userId').equals(userId).filter(row => row.fileId === fileId).count()
    const inNotebooks = await db.notebooks.where('userId').equals(userId).filter(row => row.fileIds.includes(fileId)).count()
    if (!inHomework && !inBooks && !inNotebooks) await db.files.delete(fileId)
    return archiveId
  })
  if (id) offerTrashUndo(id, userId, language)
  return id
}
