import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Read-only completeness check. Does not certify feature implementation or run the app.
const root = fileURLToPath(new URL('..', import.meta.url))
const reportPath = resolve(root, 'docs/FUNCTIONAL-AUDIT-2026-09-19.md')
const report = readFileSync(reportPath, 'utf8')
const registry = readFileSync(resolve(root, 'docs/STUDELYX-1.0.5-BACKLOG.md'), 'utf8')
const spec = readFileSync(resolve(root, 'docs/STUDELYX-1.0.5-FULL-SPEC.md'), 'utf8')
const registryIds = [...registry.matchAll(/^\| ((?:A|TG|SC|ED|LT|AN|AT|PF|BG|X|N)-\d+) \|/gm)].map(m => m[1])
assert.equal(registryIds.length, 235, 'Registry must contain 234 source entries and N-01')
assert.equal(new Set(registryIds).size, registryIds.length, 'Duplicate registry ID')
const expected = new Set([...registryIds, ...Array.from({ length: 7 }, (_, i) => `N-${String(i + 2).padStart(2, '0')}`)])
const rows = [...report.matchAll(/^\| \[([A-Z]+-\d{2})\]\(([^)]+)\) ([^|]+) \| (Готово|Частично|Не сделано) \| ([^|]+) \| ([^|]+) \|$/gm)]
const actual = rows.map(m => m[1])
assert.equal(actual.length, 242, 'Report must contain 242 detailed rows')
assert.equal(new Set(actual).size, actual.length, 'Duplicate audit ID')
assert.deepEqual(new Set(actual), expected, 'Missing or unexpected audit ID')
for (const [, id, link, title, , note, evidence] of rows) {
  assert.ok(title.trim() && note.trim() && evidence.trim(), `Incomplete row ${id}`)
  if (registryIds.includes(id)) assert.ok(spec.includes(`<a id="${id.toLowerCase()}">`), `Missing source anchor ${id}`)
  for (const reference of evidence.matchAll(/\[([A-Z]+)\]\(#(e-[a-z]+)\)/g)) {
    assert.ok(report.includes(`<a id="${reference[2]}">`), `Missing evidence group for ${id}`)
  }
  assert.ok(existsSync(resolve(dirname(reportPath), link.split('#')[0])), `Missing source document for ${id}`)
}
// Check local evidence/source links. Absolute links to the user's original TXT are optional.
let checkedLinks = 0
for (const [, target] of report.matchAll(/\]\(([^)]+)\)/g)) {
  if (target.startsWith('#') || target.startsWith('<') || /^[a-z]+:/i.test(target)) continue
  const [path, anchor] = target.split('#')
  const resolved = resolve(dirname(reportPath), path)
  assert.ok(existsSync(resolved), `Missing linked file: ${target}`)
  if (anchor && path.endsWith('FULL-SPEC.md')) assert.ok(spec.includes(`<a id="${anchor}">`), `Missing anchor ${target}`)
  checkedLinks++
}
// Original text is distributed into requirement blocks and context blocks without gaps.
const blocks = [...spec.matchAll(/<!-- source-lines: (\d+)-(\d+); id: ([\w-]+) -->([\s\S]*?)<!-- \/source-lines -->/g)]
  .map(m => ({ start: Number(m[1]), end: Number(m[2]), id: m[3], body: m[4] }))
  .sort((a, b) => a.start - b.start)
let next = 1
for (const block of blocks) {
  assert.equal(block.start, next, `Gap/overlap before source block ${block.id}`)
  assert.ok(block.end >= block.start)
  next = block.end + 1
}
assert.equal(next - 1, 4594, 'Source line coverage changed')
const originalIds = registryIds.filter(id => !id.startsWith('N-'))
assert.deepEqual(new Set(blocks.filter(b => originalIds.includes(b.id)).map(b => b.id)), new Set(originalIds))

const count = subset => subset.reduce((result, row) => { result[row[4]]++; return result }, { 'Готово': 0, 'Частично': 0, 'Не сделано': 0 })
const original = count(rows.filter(r => !r[1].startsWith('N-')))
const additions = count(rows.filter(r => r[1].startsWith('N-')))
assert.ok(report.includes(`| **Итого** | **234** | **${original['Готово']}** | **${original['Частично']}** | **${original['Не сделано']}** |`), 'Incorrect summary totals')
assert.ok(report.includes(`${original['Готово']} — готово, ${original['Частично']} — частично, ${original['Не сделано']} — не сделано`), 'Incorrect introduction totals')
const sourcePath = process.argv[2]
if (sourcePath) {
  const sourceBytes = readFileSync(sourcePath)
  const hash = createHash('sha256').update(sourceBytes).digest('hex').toUpperCase()
  assert.ok(report.includes(hash), 'Original TXT hash differs from audited source')
  const sourceLines = sourceBytes.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/)
  if (sourceLines.at(-1) === '') sourceLines.pop()
  assert.equal(sourceLines.length, 4594)
  for (const block of blocks) {
    const quoted = block.body.split(/\r?\n/).filter(line => line.startsWith('>')).map(line => line.replace(/^> ?/, '').trimEnd())
    assert.deepEqual(quoted, sourceLines.slice(block.start - 1, block.end).map(line => line.trimEnd()), `Source text mismatch: ${block.id}`)
  }
  console.log(`Original TXT verified: ${sourceLines.length} lines, SHA-256 ${hash}`)
}
console.log(JSON.stringify({ original, additions, uniqueAuditRows: actual.length, sourceBlocks: blocks.length, sourceLines: next - 1, checkedLinks }, null, 2))
