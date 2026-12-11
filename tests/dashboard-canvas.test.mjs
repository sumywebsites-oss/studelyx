import assert from 'node:assert/strict'
import test from 'node:test'
import { DASHBOARD_ITEM_IDS, DEFAULT_DASHBOARD_PLACEMENTS } from '../src/services/dashboardLayout.ts'
import { dashboardDocumentFromSettings, dashboardItemVisualStyle, moveDashboardLayer, normalizeDashboardCanvas, normalizeDashboardItemStyle, resolveDashboardCanvas } from '../src/services/dashboardCanvas.ts'

test('v2 layouts migrate to a grid scene without mutating coordinates', () => {
  const settings = { dashboardPlacements: structuredClone(DEFAULT_DASHBOARD_PLACEMENTS) }
  const before = structuredClone(settings)
  const document = dashboardDocumentFromSettings(settings)
  assert.deepEqual(document.placements, settings.dashboardPlacements)
  assert.equal(document.canvas.mode, 'grid')
  assert.deepEqual(settings, before)
  assert.deepEqual(document.canvas.layerOrder, DASHBOARD_ITEM_IDS)
})

test('free mode keeps overlapping fractional positions across repeated saves', () => {
  const input = { date: { x: 2.37, y: 1.19, w: 3, h: 1 }, time: { x: 2.37, y: 1.19, w: 3, h: 1 } }
  const canvas = normalizeDashboardCanvas({ mode: 'free' })
  for (let i = 0; i < 30; i++) assert.deepEqual(resolveDashboardCanvas(['date', 'time'], input, canvas), input)
  assert.notDeepEqual(resolveDashboardCanvas(['date', 'time'], input, normalizeDashboardCanvas()), input)
})

test('grid resolves a moved widget around a locked anchor', () => {
  const input = { date: { x: 0, y: 1, w: 3, h: 1 }, time: { x: 0, y: 0, w: 3, h: 3 } }
  const canvas = normalizeDashboardCanvas({ styles: { date: { locked: true } } })
  const result = resolveDashboardCanvas(['time', 'date'], input, canvas)
  assert.deepEqual(result.date, input.date)
  assert.ok(result.time.y >= result.date.y + result.date.h)
  assert.deepEqual(resolveDashboardCanvas(['time', 'date'], result, canvas), result)
})

test('appearance values and colors are bounded, grid suppresses but retains rotation', () => {
  const style = normalizeDashboardItemStyle({ rotation: 999, background: 'url(https://invalid.example)', backgroundOpacity: -20, borderOpacity: 150, contentOpacity: NaN, blur: Infinity, glow: 999 })
  assert.equal(style.rotation, 15)
  assert.equal(style.background, '')
  assert.equal(style.backgroundOpacity, 0)
  assert.equal(style.borderOpacity, 100)
  assert.equal(style.contentOpacity, 100)
  assert.equal(style.blur, 0)
  assert.equal(style.glow, 30)
  const canvas = normalizeDashboardCanvas({ mode: 'free', styles: { date: style } })
  assert.equal(dashboardItemVisualStyle('date', canvas)['--dashboard-rotation'], '15deg')
  assert.equal(dashboardItemVisualStyle('date', { ...canvas, mode: 'grid' })['--dashboard-rotation'], '0deg')
  assert.equal(canvas.styles.date.rotation, 15)
})

test('layer actions are immutable, unique and bounded', () => {
  const base = normalizeDashboardCanvas({ layerOrder: ['date', 'date', 'unknown'] })
  const before = structuredClone(base)
  const front = moveDashboardLayer(base, 'date', 'front')
  assert.equal(front.layerOrder.at(-1), 'date')
  assert.equal(moveDashboardLayer(front, 'date', 'up').layerOrder.at(-1), 'date')
  assert.equal(moveDashboardLayer(front, 'date', 'back').layerOrder[0], 'date')
  assert.equal(new Set(front.layerOrder).size, DASHBOARD_ITEM_IDS.length)
  assert.deepEqual(base, before)
})
