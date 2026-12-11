import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import { normalizeFolders, reorderBooks, type AnswerFolder } from './libraryOrganizationModel'

function assertProfile(userId: string) { if (useAppStore.getState().userId !== userId) throw new Error('Профиль изменился / Профіль змінився') }
export async function moveBook(userId: string, visible: string[], from: string, to: string) {
  assertProfile(userId)
  await db.transaction('rw', db.settings, db.books, async () => {
    const settings = await db.settings.where('userId').equals(userId).first()
    if (!settings) throw new Error('Settings unavailable')
    const books = await db.books.where('userId').equals(userId).primaryKeys()
    if (!books.includes(from) || !books.includes(to)) throw new Error('Книга больше недоступна / Книжка більше недоступна')
    assertProfile(userId)
    await db.settings.update(settings.id, { bookOrder: reorderBooks(books, settings.bookOrder ?? [], visible, from, to), librarySort: 'manual' })
  })
}
export async function changeAnswerFolders(userId: string, change: (folders: AnswerFolder[], answerIds: Set<string>) => AnswerFolder[]) {
  assertProfile(userId)
  await db.transaction('rw', db.settings, db.answers, async () => {
    const settings = await db.settings.where('userId').equals(userId).first()
    if (!settings) throw new Error('Settings unavailable')
    const answers = new Set(await db.answers.where('userId').equals(userId).primaryKeys())
    const folders = change(normalizeFolders(settings.answerFolders), answers)
    if (folders.length > 50) throw new Error('Максимум 50 папок / тек')
    if (folders.some(f => !f.name.trim())) throw new Error('Укажите название / Вкажіть назву')
    if (new Set(folders.map(f => f.name.trim().toLocaleLowerCase())).size !== folders.length) throw new Error('Название уже используется / Назва вже використовується')
    assertProfile(userId)
    await db.settings.update(settings.id, { answerFolders: normalizeFolders(folders) })
  })
}
