import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DASHBOARD_COLUMNS,
  DASHBOARD_ITEM_IDS,
  DEFAULT_DASHBOARD_PLACEMENTS,
  dashboardDisplayMode,
  dashboardHiddenSections,
  dashboardSectionOrder,
  hasSavedDashboardLayout,
  resolveDashboardLayout,
} from '../src/services/dashboardLayout.ts'

test('new and legacy profiles use compact flow unless actual placements were saved', () => {
  for (const settings of [undefined, {}, { dashboardLayoutVersion: 2 }, { dashboardPlacements: {} }, { dashboardLayoutMode: 'custom' }]) {
    assert.equal(dashboardDisplayMode(settings), 'compact')
  }
  assert.equal(hasSavedDashboardLayout({ unknown: DEFAULT_DASHBOARD_PLACEMENTS.date }), false)
  assert.equal(hasSavedDashboardLayout({ date: { x: NaN, y: 0, w: 3, h: 1 } }), false)
  assert.equal(hasSavedDashboardLayout({ date: { x: 0, y: 0, w: 3, h: 0 } }), false)
})

test('compact view is reversible and never mutates a custom layout', () => {
  const placements = Object.freeze({ date: Object.freeze({ x: 2, y: 1, w: 3, h: 3 }) })
  assert.equal(dashboardDisplayMode({ dashboardPlacements: placements }), 'custom')
  assert.equal(dashboardDisplayMode({ dashboardPlacements: placements, dashboardLayoutMode: 'compact' }), 'compact')
  assert.equal(dashboardDisplayMode({ dashboardPlacements: placements, dashboardLayoutMode: 'custom' }), 'custom')
  assert.deepEqual(placements, { date: { x: 2, y: 1, w: 3, h: 3 } })
})

function assertNoOverlaps(layout) {
  const items = Object.entries(layout)
  for (let i = 0; i < items.length; i++) {
    const [id, left] = items[i]
    assert.ok(left.x >= 0 && left.x + left.w <= DASHBOARD_COLUMNS, id + ' stays within columns')
    assert.ok(left.y >= 0 && left.h > 0, id + ' has valid vertical bounds')
    for (const [otherId, right] of items.slice(i + 1)) {
      const overlap = left.x < right.x + right.w && left.x + left.w > right.x &&
        left.y < right.y + right.h && left.y + left.h > right.y
      assert.equal(overlap, false, id + ' must not overlap ' + otherId)
    }
  }
}

test('resizing a top widget cannot pull the next card back over it', () => {
  const input = {
    date: { x: 0, y: 0, w: 3, h: 3 },
    lesson: { x: 0, y: 3, w: 6, h: 3 },
  }
  const layout = resolveDashboardLayout(['date', 'lesson'], input)
  assertNoOverlaps(layout)
  assert.deepEqual(layout, input)
})

test('an intentional gap is preserved across rendering and repeated saves', () => {
  const ids = ['date', 'lesson']
  const input = {
    date: { x: 0, y: 0, w: 3, h: 1 },
    lesson: { x: 0, y: 6, w: 6, h: 3 },
  }
  let layout = resolveDashboardLayout(ids, input)
  for (let i = 0; i < 20; i++) {
    assert.deepEqual(layout, input)
    layout = resolveDashboardLayout(ids, layout)
  }
})

test('collision resolution is stable after moving a card below all blockers', () => {
  const ids = ['date', 'time', 'lesson', 'continue', 'today']
  const layout = resolveDashboardLayout(ids, {
    date: { x: 0, y: 0, w: 6, h: 3 },
    time: { x: 6, y: 0, w: 6, h: 4 },
    lesson: { x: 0, y: 1, w: 12, h: 2 },
    continue: { x: 0, y: 2, w: 6, h: 3 },
    today: { x: 0, y: 2, w: 12, h: 4 },
  })
  assertNoOverlaps(layout)
  assert.equal(layout.lesson.y, 4)
  assert.deepEqual(resolveDashboardLayout(ids, layout), layout)
})

test('new default positions are compact without requiring runtime compaction', () => {
  assert.equal(DEFAULT_DASHBOARD_PLACEMENTS.lesson.y, 1)
  assert.equal(DEFAULT_DASHBOARD_PLACEMENTS.continue.y, 1)
  assertNoOverlaps(DEFAULT_DASHBOARD_PLACEMENTS)
  assert.deepEqual(resolveDashboardLayout(DASHBOARD_ITEM_IDS), DEFAULT_DASHBOARD_PLACEMENTS)
})

test('hidden cards do not reserve space or appear in the resolved result', () => {
  const input = {
    date: { x: 0, y: 0, w: 3, h: 4 },
    lesson: { x: 0, y: 1, w: 6, h: 3 },
  }
  assert.deepEqual(resolveDashboardLayout(['lesson'], input), { lesson: input.lesson })
  assert.deepEqual(resolveDashboardLayout([], input), {})
})

test('resolving does not mutate persisted or default placements', () => {
  const date = Object.freeze({ x: 0, y: 0, w: 3, h: 4 })
  const lesson = Object.freeze({ x: 0, y: 1, w: 6, h: 2 })
  const input = Object.freeze({ date, lesson })
  const defaults = structuredClone(DEFAULT_DASHBOARD_PLACEMENTS)
  const result = resolveDashboardLayout(['date', 'lesson'], input)
  assert.equal(input.lesson.y, 1)
  assert.equal(result.lesson.y, 4)
  assert.notEqual(result.date, input.date)
  assert.deepEqual(DEFAULT_DASHBOARD_PLACEMENTS, defaults)
})

test('unsnapped fractional placements remain stable and do not overlap', () => {
  const ids = ['date', 'lesson']
  const input = {
    date: { x: 0.25, y: 0, w: 3.5, h: 1.5 },
    lesson: { x: 0.25, y: 1.25, w: 6.5, h: 2.5 },
  }
  const layout = resolveDashboardLayout(ids, input)
  assertNoOverlaps(layout)
  assert.equal(layout.lesson.y, 1.5)
  assert.equal(layout.lesson.x, 0.25)
  assert.deepEqual(resolveDashboardLayout(ids, layout), layout)
})

test('subsets of the default layout never drift on a second pass', () => {
  for (const ids of [
    DASHBOARD_ITEM_IDS.filter(id => id !== 'continue'),
    DASHBOARD_ITEM_IDS.filter(id => !['date', 'time', 'weather', 'streak'].includes(id)),
    ['date', 'weather', 'lesson', 'homework'],
  ]) {
    const layout = resolveDashboardLayout(ids)
    assertNoOverlaps(layout)
    assert.deepEqual(resolveDashboardLayout(ids, layout), layout)
  }
})

test('deterministic varied layouts remain collision-free and idempotent', () => {
  let seed = 20260906
  const random = limit => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % limit
  }
  for (let sample = 0; sample < 250; sample++) {
    const input = Object.fromEntries(DASHBOARD_ITEM_IDS.map(id => {
      const w = 2 + random(11)
      return [id, { x: random(13 - w), y: random(10), w, h: 1 + random(6) }]
    }))
    const before = structuredClone(input)
    const layout = resolveDashboardLayout(DASHBOARD_ITEM_IDS, input)
    assertNoOverlaps(layout)
    assert.deepEqual(resolveDashboardLayout(DASHBOARD_ITEM_IDS, layout), layout, 'sample ' + sample)
    assert.deepEqual(input, before)
  }
})

test('legacy material sections fold into one hub without mutating saved preferences', () => {
  const order = Object.freeze(['lesson', 'recent', 'today', 'stats', 'favorites']);
  const result = dashboardSectionOrder(order);
  assert.equal(result.filter(id => id === 'stats').length, 1);
  assert.equal(result.includes('recent') || result.includes('favorites'), false);
  assert.equal(result[1], 'stats');
  assert.deepEqual(dashboardSectionOrder(result), result);
  assert.deepEqual(dashboardHiddenSections(['stats', 'recent']), []);
  assert.deepEqual(dashboardHiddenSections(['stats', 'recent', 'favorites', 'lesson']), ['stats', 'lesson']);
  assert.deepEqual(order, ['lesson', 'recent', 'today', 'stats', 'favorites']);
})

test('short legacy lesson and stats cards receive a safe minimum without mutating them', () => {
  const legacy = Object.freeze({ lesson: Object.freeze({ x: 0, y: 1, w: 6, h: 2 }), stats: Object.freeze({ x: 0, y: 8, w: 12, h: 2 }) });
  const result = resolveDashboardLayout(['lesson', 'stats'], legacy);
  assert.equal(result.lesson.h, 3);
  assert.equal(result.stats.h, 4);
  assert.equal(legacy.lesson.h, 2);
  assert.deepEqual(resolveDashboardLayout(['lesson', 'stats'], result), result);
})
