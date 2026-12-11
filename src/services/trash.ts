import { db } from "../database/db";
import type { Classmate, FileRecord, Language } from "../types";
import { TRASH_TABLES, type TrashItem, type TrashTable } from "./trashTypes";
import { offerUndoDelete } from "./undoDelete";
import {emitInterfaceSound} from './interfaceSounds';

export function trashRetention(value?: number) {
  return [0, 7, 30, 90].includes(value ?? 30) ? (value ?? 30) : 30;
}

export async function purgeExpiredTrash(userId: string, now = Date.now()) {
  await db.transaction("rw", [db.settings, db.trash], async () => {
    const settings = await db.settings.where("userId").equals(userId).first();
    const days = trashRetention(settings?.trashRetentionDays);
    if (!days) return;
    await db.trash.where("userId").equals(userId)
      .filter((item) => Date.parse(item.deletedAt) + days * 86_400_000 <= now).delete();
  });
}

export async function restoreTrashItem(id: string, userId: string) {
  await db.transaction("rw", [db.trash, db.settings, ...TRASH_TABLES.map((name) => db.table(name))], async () => {
    const item = await db.trash.get(id);
    if (!item || item.userId !== userId) throw new Error("Запись не найдена / Запис не знайдено");
    if (item.activeBellChange) {
      const settings = await db.settings.where('userId').equals(userId).first();
      if (!settings || settings.activeBellScheduleId !== item.activeBellChange.after) throw new Error('Активный шаблон уже изменён. Восстановление не перезапишет выбор. / Активний шаблон уже змінено.');
      await db.settings.update(settings.id, { activeBellScheduleId: item.activeBellChange.before });
    }
    // Do not orphan periods/calendar entries added after a schedule import.
    const replacedTemplates = new Set((item.replacements?.bellSchedules ?? []).map(row => row.id));
    if (replacedTemplates.size) {
      const removedPeriods = new Set((item.replacements?.bellPeriods ?? []).map(row => row.id));
      const removedDays = new Set((item.replacements?.schoolCalendar ?? []).map(row => row.id));
      const newPeriods = await db.bellPeriods.where('userId').equals(userId).filter(row => replacedTemplates.has(row.templateId) && !removedPeriods.has(row.id)).count();
      const newDays = await db.schoolCalendar.where('userId').equals(userId).filter(row => !!row.bellScheduleId && replacedTemplates.has(row.bellScheduleId) && !removedDays.has(row.id)).count();
      if (newPeriods || newDays) throw new Error('Новый шаблон уже используется в добавленных записях. Сначала уберите их в корзину. / Новий шаблон уже використовується в доданих записах.');
    }
    for (const [name, rows] of Object.entries(item.replacements ?? {})) {
      if (!TRASH_TABLES.includes(name as TrashTable)) throw new Error('Invalid replacement table');
      for (const row of rows) {
        if (row.userId !== userId) throw new Error('Invalid replacement owner');
        const current = await db.table(name).get(row.id);
        if (current && JSON.stringify(current) !== JSON.stringify(row)) throw new Error('Новые записи уже изменены. Восстановление их не перезапишет. / Нові записи вже змінено.');
        if (current) await db.table(name).delete(row.id);
      }
    }
    for (const [name, rows] of Object.entries(item.payload)) {
      if (!TRASH_TABLES.includes(name as TrashTable)) throw new Error("Invalid trash table");
      for (const row of rows) {
        if (row.userId !== userId) throw new Error("Invalid record owner");
        const existing = await db.table(name).get(row.id);
        if (existing && !(name === "files" && existing.userId === userId)) throw new Error("Запись уже существует. Восстановление не перезаписывает данные. / Запис уже існує.");
      }
    }
    // Do not restore dependent entries into a library whose parent book is still in trash.
    for (const row of [...(item.payload.answers ?? []), ...(item.payload.bookmarks ?? []), ...(item.payload.gdzBooks ?? [])]) {
      const bookId = (row as { bookId?: string }).bookId;
      if (bookId && !item.payload.books?.some((book) => book.id === bookId)) {
        const parent = await db.books.get(bookId);
        if (!parent || parent.userId !== userId) throw new Error("Сначала восстановите связанный учебник. / Спочатку відновіть пов’язаний підручник.");
      }
    }
    for (const row of item.payload.bellPeriods ?? []) {
      const templateId = (row as { templateId?: string }).templateId;
      if (templateId && !item.payload.bellSchedules?.some(template => template.id === templateId) && (await db.bellSchedules.get(templateId))?.userId !== userId) throw new Error('Сначала восстановите шаблон звонков. / Спочатку відновіть шаблон дзвінків.');
    }
    for (const row of item.payload.gdzBooks ?? []) {
      const sourceId = (row as { sourceId?: string }).sourceId;
      if (sourceId && !item.payload.gdzSources?.some(source => source.id === sourceId) && (await db.gdzSources.get(sourceId))?.userId !== userId) throw new Error('Сначала восстановите источник ответов. / Спочатку відновіть джерело відповідей.');
    }
    for (const row of [...(item.payload.notes ?? []), ...(item.payload.favorites ?? [])]) {
      const { entityType, entityId } = row as unknown as { entityType: string; entityId: string };
      const table = ({ book: 'books', answer: 'answers', homework: 'homework', note: 'notes' } as const)[entityType as 'book' | 'answer' | 'homework' | 'note'];
      if (!table || !entityId) continue;
      const parentId = entityType === 'book' ? entityId.replace(/:page:\d+$/, '') : entityId;
      if (!item.payload[table]?.some(parent => parent.id === parentId) && (await db.table(table).get(parentId))?.userId !== userId) throw new Error('Сначала восстановите связанную запись. / Спочатку відновіть пов’язаний запис.');
    }
    // Avoid hidden duplicates in one-note-per-page and one-slot-per-lesson interfaces.
    const slots = { notes: ['entityType', 'entityId'], bookmarks: ['bookId', 'page'], favorites: ['entityType', 'entityId'], bellPeriods: ['templateId', 'lessonNumber'], scheduleLessons: ['scheduleId', 'dayOfWeek', 'lessonNumber'], schoolCalendar: ['date'], notificationHistory: ['sourceKey'] };
    for (const [name, keys] of Object.entries(slots)) {
      const rows = item.payload[name as TrashTable];
      if (!rows?.length) continue;
      const live = await db.table(name).where('userId').equals(userId).toArray();
      for (const row of rows) if (live.some(current => keys.every(key => current[key] === (row as unknown as Record<string, unknown>)[key]))) throw new Error('На этом месте уже есть новая запись. Уберите её в корзину перед восстановлением. / На цьому місці вже є новий запис.');
    }
    for (const link of item.attachmentLinks ?? []) if ((await db.homework.get(link.homeworkId))?.userId !== userId) throw new Error('Сначала восстановите задание. / Спочатку відновіть завдання.');
    for (const [name, rows] of Object.entries(item.payload)) {
      if (name === "files") {
        for (const file of rows) if (!await db.files.get(file.id)) await db.files.add(file as FileRecord);
      } else if (rows.length) await db.table(name).bulkAdd(rows);
    }
    for (const membership of item.groupMemberships ?? []) {
      if (!item.payload.subgroups?.some((group) => group.id === membership.groupId)) throw new Error("Invalid subgroup reference");
      const member = await db.classmates.get(membership.classmateId);
      if (member?.userId === userId) await db.classmates.update(member.id, { subgroupIds: [...new Set([...member.subgroupIds, membership.groupId])] });
      // The member may have been deleted after the group. Preserve the link
      // in their snapshot so restoring in either order has the same result.
      else await db.trash.where("userId").equals(userId)
        .filter((entry) => entry.id !== item.id && Boolean(entry.payload.classmates?.some((row) => row.id === membership.classmateId)))
        .modify((entry) => {
          for (const row of (entry.payload.classmates ?? []) as Classmate[]) if (row.id === membership.classmateId && row.userId === userId) row.subgroupIds = [...new Set([...row.subgroupIds, membership.groupId])];
        });
    }
    for (const link of item.attachmentLinks ?? []) {
      const homework = await db.homework.get(link.homeworkId);
      await db.homework.update(link.homeworkId, { attachments: [...new Set([...(homework?.attachments ?? []), link.fileId])] });
    }
    await db.trash.delete(id);
  });
}

export async function moveToTrash(userId: string, kind: TrashTable, ids: string[], title: string, language: Language, notify = true) {
  if (!TRASH_TABLES.includes(kind)) throw new Error("Invalid trash table");
  const item = await db.transaction("rw", [db.trash, db.answerDrafts, ...TRASH_TABLES.map((name) => db.table(name))], async () => {
    const primary = (await db.table(kind).bulkGet([...new Set(ids)])).filter((row) => row?.userId === userId);
    if (!primary.length) return null;
    const snapshot: TrashItem = { id: crypto.randomUUID(), userId, title, kind, deletedAt: new Date().toISOString(), payload: { [kind]: primary } };
    const idSet = new Set(primary.map((row) => row.id));
    const keepLiveFiles = new Set<string>();
    if (kind === 'gdzSources') snapshot.payload.gdzBooks = await db.gdzBooks.where('userId').equals(userId).filter(row => idSet.has(row.sourceId)).toArray();
    if (kind === 'bellSchedules') snapshot.payload.bellPeriods = await db.bellPeriods.where('userId').equals(userId).filter(row => idSet.has(row.templateId)).toArray();
    if (kind === "books") {
      snapshot.payload.answers = await db.answers.where("userId").equals(userId).filter((row) => idSet.has(row.bookId)).toArray();
      snapshot.payload.bookmarks = await db.bookmarks.where("userId").equals(userId).filter((row) => idSet.has(row.bookId)).toArray();
      snapshot.payload.gdzBooks = await db.gdzBooks.where("userId").equals(userId).filter((row) => idSet.has(row.bookId)).toArray();
    }
    if (kind === 'notes' || kind === 'bookmarks') {
      snapshot.payload.favorites = await db.favorites.where('userId').equals(userId).filter(row => idSet.has(row.entityId)).toArray();
    }
    if (kind === "books" || kind === "answers" || kind === "homework" || kind === "notebooks") {
      const related = new Set([...idSet, ...(snapshot.payload.answers ?? []).map((row) => row.id), ...(snapshot.payload.bookmarks ?? []).map((row) => row.id)]);
      const linked = (entityId?: string) => Boolean(entityId && (related.has(entityId) || (kind === "books" && primary.some((book) => entityId.startsWith(`${book.id}:page:`)))));
      snapshot.payload.notes = await db.notes.where("userId").equals(userId).filter((row) => linked(row.entityId)).toArray();
      snapshot.payload.favorites = await db.favorites.where("userId").equals(userId).filter((row) => linked(row.entityId)).toArray();
      snapshot.payload.history = await db.history.where("userId").equals(userId).filter((row) => linked(row.entityId)).toArray();
      const fileIds = new Set<string>(primary.flatMap((row) => kind === "notebooks" ? row.fileIds ?? [] : kind === "books" ? [row.fileId].filter(Boolean) : kind === "homework" && Array.isArray(row.attachments) ? row.attachments : []));
      for(const row of snapshot.payload.answers??[])for(const id of (row as {attachmentIds?:string[]}).attachmentIds??[])fileIds.add(id);
      // Keep a shared file live if any other book or task still uses it.
      const otherBooks = await db.books.where("userId").equals(userId).filter((row) => kind !== "books" || !idSet.has(row.id)).toArray();
      const otherHomework = await db.homework.where("userId").equals(userId).filter((row) => kind !== "homework" || !idSet.has(row.id)).toArray();
      otherBooks.forEach((row) => { if (row.fileId) keepLiveFiles.add(row.fileId); });
      otherHomework.forEach((row) => { if (Array.isArray(row.attachments)) row.attachments.forEach((id) => keepLiveFiles.add(id)); });
      const otherNotebooks = await db.notebooks.where('userId').equals(userId).filter(row => kind !== 'notebooks' || !idSet.has(row.id)).toArray();
      otherNotebooks.forEach(row => row.fileIds.forEach(id => keepLiveFiles.add(id)));
      const removedAnswers=new Set((snapshot.payload.answers??[]).map(row=>row.id));
      const otherAnswers=await db.answers.where('userId').equals(userId).filter(row=>!removedAnswers.has(row.id)).toArray();
      otherAnswers.forEach(row=>(row.attachmentIds??[]).forEach(id=>keepLiveFiles.add(id)));
      const drafts=await db.answerDrafts.where('userId').equals(userId).filter(d=>!d.completed).toArray();
      drafts.forEach(d=>d.fields.attachmentIds.forEach(id=>keepLiveFiles.add(id)));
      snapshot.payload.files = (await db.files.bulkGet([...fileIds])).filter((row) => row?.userId === userId).map((row) => row!);
    }
    if (kind === "subgroups") {
      const members = await db.classmates.where("userId").equals(userId).toArray();
      snapshot.groupMemberships = members.flatMap((member) => member.subgroupIds.filter((id) => idSet.has(id)).map((groupId) => ({ classmateId: member.id, groupId })));
      for (const member of members) if (member.subgroupIds.some((id) => idSet.has(id))) await db.classmates.update(member.id, { subgroupIds: member.subgroupIds.filter((id) => !idSet.has(id)) });
    }
    await db.trash.add(snapshot);
    for (const [name, rows] of Object.entries(snapshot.payload)) if (rows.length) await db.table(name).bulkDelete(rows.filter((row) => name !== "files" || !keepLiveFiles.has(row.id)).map((row) => row.id));
    return snapshot;
  });
  if (item && notify) offerTrashUndo(item.id, userId, language);
  return item?.id;
}

export function offerTrashUndo(id: string, userId: string, language: Language) {
  emitInterfaceSound('remove',userId);
  offerUndoDelete({ userId, message: language === 'ru' ? 'Перемещено в корзину' : 'Переміщено до кошика', undo: () => restoreTrashItem(id, userId) });
}

export async function permanentlyDeleteTrash(ids: string[], userId: string) {
  await db.transaction("rw", db.trash, async () => {
    const owned = (await db.trash.bulkGet(ids)).filter((item) => item?.userId === userId);
    await db.trash.bulkDelete(owned.map((item) => item!.id));
  });
}
