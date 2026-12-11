import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const context = await browser.newContext({ viewport: { width: 1180, height: 900 }, reducedMotion: 'reduce' })
const page = await context.newPage()
const origin = process.env.STUDY_TEST_URL ?? 'http://127.0.0.1:5187'
await mkdir('tests/artifacts', { recursive: true })

try {
  await page.goto(origin)
  await page.evaluate(async () => {
    const { createUserProfile } = await import('/src/services/setup.ts')
    const { useAppStore } = await import('/src/store/useAppStore.ts')
    const { db } = await import('/src/database/db.ts')
    const userId = await createUserProfile({ name: 'Тест закладок', grade: 8, language: 'uk', theme: 'dark', includeSources: false, includeBooks: true })
    useAppStore.getState().setDefaultUserId(userId)
    await useAppStore.getState().selectUser(userId)
    const book = (await db.books.where('userId').equals(userId).first())
    if (!book) throw new Error('The test profile has no book')
    const now = new Date().toISOString()
    await db.books.update(book.id, { pageCount: 100 })
    await db.bookmarks.add({ id: 'bookmark-page-12', userId, bookId: book.id, page: 12, title: 'Сторінка 12', createdAt: now })
    await db.notes.add({ id: 'note-page-12', userId, entityType: 'book', entityId: `${book.id}:page:12`, text: 'Нотатка саме до дванадцятої сторінки', createdAt: now, updatedAt: now })
  })
  await page.goto(origin + '/#/favorites')
  await page.getByRole('button', { name: /Збережене/ }).click()
  await page.locator('.saved-book-summary').click()
  assert.equal(await page.locator('.saved-book-item.bookmark').count(), 1)
  assert.equal(await page.locator('.saved-book-item.note').count(), 0, 'A page note is nested under its bookmark instead of duplicated')
  await page.locator('.saved-bookmark-summary').click()
  assert.match(await page.locator('.saved-bookmark-note').innerText(), /Нотатка саме до дванадцятої сторінки/)
  await page.screenshot({ path: 'tests/artifacts/favorite-page-note.png' })
  await page.getByRole('link', { name: 'Відкрити сторінку' }).click()
  await page.waitForURL(/\/books\/.*\?page=12/)
  await page.locator('.reader-notes').waitFor()
  await page.waitForFunction((expected) => document.querySelector('.reader-notes textarea')?.value === expected, 'Нотатка саме до дванадцятої сторінки')
  assert.equal(await page.locator('.reader-notes textarea').inputValue(), 'Нотатка саме до дванадцятої сторінки')
  console.log('PASS: page bookmark expands its attached note and opens the reader on the saved page.')
} finally {
  await context.close()
  await browser.close()
}
