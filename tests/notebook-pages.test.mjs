import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changeNotebookPages, pageMetadata, normalizeCover, normalizePaper } from '../src/services/notebookPagesModel.ts'

test('legacy pages acquire stable metadata, independent of their text', () => {
  const old = { pages: ['x = 4', 'Proof'] }
  assert.deepEqual(pageMetadata(old), pageMetadata(old))
  const ids = pageMetadata(old).map(p => p.id)
  const next = changeNotebookPages(old, { type: 'edit', id: ids[1], meta: { title: 'Theorem', bookmarked: true, paper: { pattern: 'slant', spacing: 36, tone: 'dark', margin: false } } })
  const moved = changeNotebookPages(next, { type: 'move', id: ids[1], direction: -1 })
  assert.deepEqual(moved.pages, ['Proof', 'x = 4']); assert.equal(moved.pageMeta[0].title, 'Theorem'); assert.equal(moved.pageMeta[0].bookmarked, true)
  assert.deepEqual(old.pages, ['x = 4', 'Proof'])
})

test('duplicate, delete and restore keep each page text and appearance together', () => {
  let value = { pages: ['first', 'second'] }
  value = changeNotebookPages(value, { type: 'edit', id: 'legacy-page-0', meta: { paper: { pattern: 'dots', spacing: 20, tone: 'white', margin: true }, title: 'Notes' } })
  value = changeNotebookPages(value, { type: 'duplicate', id: 'legacy-page-0' }, () => 'copy')
  assert.deepEqual(value.pages, ['first', 'first', 'second'])
  value = changeNotebookPages(value, { type: 'delete', id: 'copy' })
  assert.equal(value.deletedPages[0].meta.paper.pattern, 'dots')
  value = changeNotebookPages(value, { type: 'restore', id: 'copy' })
  assert.deepEqual(value.pages, ['first', 'first', 'second']); assert.equal(value.pageMeta[1].id, 'copy'); assert.equal(value.deletedPages.length, 0)
  assert.throws(() => changeNotebookPages(value, { type: 'restore', id: 'copy' }))
})

test('notebook paper only changes defaults; limits and raster cover validation', () => {
  const value = { pages: ['keep'], pageMeta: [{ id: 'a', title: '', paper: { pattern: 'ruled', spacing: 20, tone: 'white', margin: false } }] }
  const next = changeNotebookPages(value, { type: 'paper', paper: { pattern: 'dots', spacing: 36, tone: 'dark', margin: true } })
  assert.deepEqual(next.pages, value.pages); assert.equal(next.pageMeta[0].paper.pattern, 'ruled'); assert.equal(next.paper.pattern, 'dots')
  assert.throws(() => changeNotebookPages({ pages: Array(500).fill('') }, { type: 'add', after: 0 }))
  assert.throws(() => changeNotebookPages(value, { type: 'edit', id: 'a', text: 'x'.repeat(100001) }))
  assert.equal(normalizeCover({ image: 'data:image/svg+xml;base64,PHN2Zz4=' }).image, undefined)
  assert.equal(normalizeCover({ image: 'https://example.com/image.png' }).image, undefined)
  assert.equal(normalizeCover({ color: 'url(bad)' }).color, '#46657b')
  assert.equal(normalizePaper({ spacing: Infinity }).spacing, 28)
})
