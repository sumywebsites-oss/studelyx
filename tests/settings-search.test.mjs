import {test} from 'node:test'
import assert from 'node:assert/strict'
import {searchSettings, settingSearchTargets, settingTargetUrl} from '../src/services/settingsSearch.ts'

test('settings search finds concrete parameters in Ukrainian and Russian', () => {
  for (const [query, id] of [['Тихі години','quiet-hours'],['тихие часы','quiet-hours'],['качество шрифта','readability'],['ім’я профілю','profile-name'],['email','email'],['анімації','editor-animations'],['переходы страниц','editor-animations'],['громкость звонков','bell-sounds']]) {
    assert.ok(searchSettings(query).some(result => result.id === id), query)
  }
  assert.deepEqual(searchSettings('  '), [])
  assert.deepEqual(searchSettings('nonexistent setting'), [])
})

test('search routes to the owning section and inner tab without duplicate forms', () => {
  const url = id => new URL(settingTargetUrl(settingSearchTargets.find(target => target.id === id)), 'https://example.test')
  assert.equal(url('quiet-hours').searchParams.get('section'), 'notifications')
  assert.equal(url('readability').searchParams.get('appearancePanel'), 'display')
  for (const [id, provider] of [['telegram','telegram'],['teams','teams'],['email','account'],['sync','account'],['discord-presence','discord']]) {
    assert.equal(url(id).searchParams.get('section'), 'connections')
    assert.equal(url(id).searchParams.get('connection'), provider)
  }
  assert.equal(url('support').searchParams.get('support'), '1')
  assert.equal(url('schedule-transfer').searchParams.get('scheduleSection'), 'transfer')
  assert.equal(url('school-year').searchParams.get('scheduleSection'), 'year')
  assert.equal(url('lesson-auto-open').searchParams.get('scheduleSection'), 'auto-open')
  assert.ok(searchSettings('автозаход').some(target=>target.id==='lesson-auto-open'))
  assert.equal(new Set(settingSearchTargets.map(target => target.id)).size, settingSearchTargets.length)
})
