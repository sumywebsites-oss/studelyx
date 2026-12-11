import assert from 'node:assert/strict'
import test from 'node:test'
import { atlasCapitalZones, atlasCities, formatAtlasTime, nextAtlasOffsetChange, signedHours } from '../src/data/atlasTimeZones.ts'
import { atlasCountries } from '../src/data/worldAtlas.ts'

test('every atlas capital and selected city has a working clock and localized name', () => {
  const codes = new Set(atlasCountries.map(country => country.code))
  assert.deepEqual(new Set(Object.keys(atlasCapitalZones)), codes)
  const now = new Date('2025-07-01T12:00:00Z')
  for (const zone of Object.values(atlasCapitalZones)) assert.ok(formatAtlasTime(now, zone, 'uk'), zone)
  for (const [country, cities] of Object.entries(atlasCities)) {
    assert.ok(codes.has(country))
    assert.equal(new Set(cities.map(city => city.zone)).size, cities.length)
    for (const city of cities) for (const locale of ['uk', 'ru', 'en']) {
      assert.ok(city.name[locale])
      assert.ok(formatAtlasTime(now, city.zone, locale), city.zone)
    }
  }
})

test('offset comparisons preserve fractional hours, signs, and international date changes', () => {
  const now = new Date('2025-12-31T10:30:00Z')
  const east = formatAtlasTime(now, 'Pacific/Chatham', 'en')
  const west = formatAtlasTime(now, 'Pacific/Honolulu', 'en')
  assert.equal(east.time, '00:15')
  assert.equal(east.day, 'January 1, 2026')
  assert.equal(west.day, 'December 31, 2025')
  assert.equal(east.zone, 'UTC+13:45')
  assert.equal(west.zone, 'UTC−10:00')
  assert.equal(signedHours(east.difference - west.difference), '+23:45')
  assert.equal(signedHours(west.difference - east.difference), '−23:45')
  assert.equal(signedHours(-30), '−00:30')
  assert.equal(formatAtlasTime(now, Intl.DateTimeFormat().resolvedOptions().timeZone, 'en').difference, 0)
  assert.equal(formatAtlasTime(now, 'Europe/Unknown', 'uk'), null)
})

test('clock changes use each location’s rules, including exact boundaries and half-hour changes', () => {
  const transition = (instant, zone) => {
    const now = new Date(instant)
    return nextAtlasOffsetChange(now, zone, formatAtlasTime(now, zone, 'en').offset)
  }
  const before = transition('2025-03-09T06:59:59Z', 'America/New_York')
  assert.equal(before.at.toISOString(), '2025-03-09T07:00:00.000Z')
  assert.equal(before.offset, -240)
  const after = transition('2025-03-09T07:00:00Z', 'America/New_York')
  assert.equal(after.at.toISOString(), '2025-11-02T06:00:00.000Z')
  assert.equal(after.offset, -300)
  assert.equal(transition('2025-01-01T00:00:00Z', 'America/Phoenix'), null)
  const half = transition('2025-04-01T00:00:00Z', 'Australia/Lord_Howe')
  assert.equal(half.at.toISOString(), '2025-04-05T15:00:00.000Z')
  assert.equal(half.offset, 630)
})
