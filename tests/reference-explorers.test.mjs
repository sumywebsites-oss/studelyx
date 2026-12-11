import test from 'node:test'
import assert from 'node:assert/strict'
import { convertReferenceNumber, numberBases } from '../src/services/referenceNumbers.ts'
import { atlasCapitalZones, formatAtlasTime } from '../src/data/atlasTimeZones.ts'
import { atlasCountries } from '../src/data/worldAtlas.ts'
import { currencyNotes, explorerSheets } from '../src/data/referenceExplorers.ts'
import { cheatSheets } from '../src/data/cheatSheets.ts'

test('number systems: exact conversion for each base including zero and leading zeros', () => {
  for (const [input, base] of [['11111111', 2], ['377', 8], ['255', 10], ['ff', 16]]) {
    const result = convertReferenceNumber(input, base)
    assert.equal(result.ok, true)
    assert.deepEqual(result.values, { 2: '11111111', 8: '377', 10: '255', 16: 'FF' })
    assert.equal(result.terms.reduce((sum, term) => sum + BigInt(term.value), 0n), result.value)
  }
  for (const base of numberBases) assert.equal(convertReferenceNumber(' 000 ', base).values[base], '0')
})
test('number systems: reject fractions, signs, prefixes, invalid digits and excessive input', () => {
  for (const [input, base, error] of [['', 10, 'empty'], ['   ', 10, 'empty'], ['102', 2, 'digit'], ['8', 8, 'digit'], ['F', 10, 'digit'], ['G', 16, 'digit'], ['1.5', 10, 'digit'], ['-2', 10, 'digit'], ['0xFF', 16, 'digit'], ['1 0', 2, 'digit'], ['NaN', 10, 'digit'], ['1e3', 10, 'digit'], ['2', 3, 'base'], ['9'.repeat(65), 10, 'length']]) {
    assert.deepEqual(convertReferenceNumber(input, base), { ok: false, error })
  }
})
test('number systems: no Number precision loss; explain every position', () => {
  const input = 'F'.repeat(64), result = convertReferenceNumber(input, 16)
  assert.equal(result.values[2], '1'.repeat(256))
  assert.equal(result.value, 2n ** 256n - 1n)
  assert.equal(convertReferenceNumber(result.values[10], 10).ok, false, 'decimal input exceeds the stated 64-digit bound')
  assert.equal(convertReferenceNumber('9007199254740993', 10).value, 9007199254740993n)
  assert.equal(result.terms.length, 64)
  assert.equal(result.terms[0].power, 63)
  assert.equal(result.terms.at(-1).power, 0)
})
test('atlas: all 82 curated capitals have supported IANA zones, not inferred fixed offsets', () => {
  assert.equal(atlasCountries.length, 82)
  assert.deepEqual(Object.keys(atlasCapitalZones).sort(), atlasCountries.map(c => c.code).sort())
  for (const country of atlasCountries) assert.ok(formatAtlasTime(new Date('2025-07-01T12:00:00Z'), atlasCapitalZones[country.code], 'uk'), country.code)
})
test('atlas: DST, half/quarter-hour offsets and date rollover', () => {
  assert.equal(formatAtlasTime(new Date('2025-01-01T12:00:00Z'), atlasCapitalZones.US, 'en').time, '07:00')
  assert.equal(formatAtlasTime(new Date('2025-07-01T12:00:00Z'), atlasCapitalZones.US, 'en').time, '08:00')
  assert.equal(formatAtlasTime(new Date('2025-07-01T12:00:00Z'), atlasCapitalZones.IN, 'en').time, '17:30')
  assert.equal(formatAtlasTime(new Date('2025-07-01T12:00:00Z'), atlasCapitalZones.NP, 'en').time, '17:45')
  const japan = formatAtlasTime(new Date('2025-12-31T18:00:00Z'), atlasCapitalZones.JP, 'en')
  assert.equal(japan.time, '03:00'); assert.match(japan.day, /January 1, 2026/)
  assert.equal(formatAtlasTime(new Date(), 'Nowhere/Missing', 'en'), null)
  assert.equal(formatAtlasTime(new Date(), undefined, 'en'), null)
  assert.equal(formatAtlasTime(new Date('invalid'), 'Europe/Kyiv', 'en'), null)
})
test('reference explorers: draft metadata; unfinished explorers are not exposed in the main catalog', () => {
  assert.equal(new Set(cheatSheets.map(sheet => sheet.id)).size, cheatSheets.length)
  for (const sheet of explorerSheets) {
    assert.ok(!cheatSheets.includes(sheet), 'draft is not exposed before its own acceptance pass')
    for (const lang of ['uk', 'ru', 'en']) assert.ok(sheet.title[lang] && sheet.description[lang])
  }

})
test('currency catalog: requested denominations, exact designs and both official image URLs', () => {
  assert.deepEqual(currencyNotes.map(note => [note.currency, note.denomination]), [['UAH', 200], ['USD', 50], ['USD', 100]])
  assert.equal(new Set(currencyNotes.flatMap(note => Object.values(note.images))).size, 6)
  for (const note of currencyNotes) {
    for (const url of [note.source, ...Object.values(note.images)]) {
      assert.equal(new URL(url).protocol, 'https:')
      assert.ok(['bank.gov.ua', 'www.uscurrency.gov'].includes(new URL(url).hostname))
    }
    for (const key of ['country', 'currencyName', 'design', 'front', 'back']) for (const lang of ['uk', 'ru', 'en']) assert.ok(note[key][lang])
  }
  assert.match(currencyNotes[0].design.en, /2019.*2021/)
  assert.equal(currencyNotes[1].back.en, 'United States Capitol')
  assert.equal(currencyNotes[2].back.en, 'Independence Hall')
})
