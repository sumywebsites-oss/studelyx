import { waitForData } from './browserWait.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort())
const page = await context.newPage()
const errors = []
page.on('pageerror', error => errors.push(error.message))
const pendingRequests = new Set()
page.on('request', request => pendingRequests.add(new URL(request.url()).pathname))
page.on('requestfinished', request => pendingRequests.delete(new URL(request.url()).pathname))
page.on('requestfailed', request => pendingRequests.delete(new URL(request.url()).pathname))
page.setDefaultNavigationTimeout(60000)
const origin = process.env.STUDY_TEST_URL ?? 'http://127.0.0.1:5187'
await mkdir('tests/artifacts', { recursive: true })

async function assertContinueCardContentFits() {
  const bounds = await page.locator('[data-dashboard-item="continue"]').evaluate(node => {
    const outer = node.getBoundingClientRect()
    const content = node.querySelector('.continue-body').getBoundingClientRect()
    const title = node.querySelector('.continue-body h2').getBoundingClientRect()
    return { bottom: outer.bottom, contentBottom: content.bottom, titleBottom: title.bottom }
  })
  assert.ok(bounds.contentBottom <= bounds.bottom + 1, 'Book information must fit inside Continue reading')
  assert.ok(bounds.titleBottom <= bounds.bottom + 1, 'Book title must not be clipped below the card')
}

async function canvasAppearance(root) {
  return page.locator(root).evaluate(node => {
    const selectors = ['.dashboard-date', '.dashboard-clock', '.current-card', '.continue-card', '.continue-body', '.continue-body h2', '.material-hub-stats'];
    return Object.fromEntries(selectors.map(selector => {
      const element = node.querySelector(selector);
      const style = getComputedStyle(element);
      return [selector, Object.fromEntries(['display', 'fontSize', 'fontWeight', 'lineHeight', 'padding', 'margin', 'color', 'backgroundColor', 'borderRadius', 'gridTemplateColumns', 'width', 'height'].map(key => [key, style[key]]))];
    }));
  });
}

function assertCanvasAppearance(actual, expected) {
  for (const [selector, values] of Object.entries(expected)) for (const [property, value] of Object.entries(values)) {
    if (['width', 'height', 'gridTemplateColumns'].includes(property) && value !== 'none') {
      const wanted = value.split(' ').map(parseFloat), got = actual[selector][property].split(' ').map(parseFloat);
      assert.equal(got.length, wanted.length);
      // Browser layout quantizes fractional CSS pixels; tolerate less than a tenth of a pixel.
      got.forEach((number, index) => assert.ok(Math.abs(number - wanted[index]) < .1, `${selector} ${property}: ${number} vs ${wanted[index]}`));
    } else assert.equal(actual[selector][property], value, `${selector} ${property}`);
  }
}

async function assertCompactHome() {
  await page.locator('.dashboard-page[data-dashboard-mode="compact"]').waitFor()
  assert.equal(await page.locator('.dashboard-freeform-layout').count(), 0, 'No editor coordinates on the ordinary Home')
  const heading = page.locator('.dashboard-greeting h1')
  const headerBounds = await page.locator('.dashboard-greeting').boundingBox()
  assert.ok(headerBounds.height < 150, 'Header must not reserve an empty column-layout flex basis on tablets')
  assert.ok(await heading.evaluate(node => parseFloat(getComputedStyle(node).fontSize) <= 34), 'Greeting stays compact')
  for (const id of ['date', 'time']) {
    const widget = page.locator(`.dashboard-greeting [data-dashboard-item="${id}"]`)
    assert.equal(await widget.count(), 1, id + ' stays with the greeting')
    const rect = await widget.boundingBox()
    assert.ok(rect.width < 190 && rect.height < 70, id + ' does not expand into a full-width card')
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Compact Home has no horizontal overflow')
  const emptyHomework = await page.locator('.dashboard-flow-item .homework-preview').boundingBox()
  assert.ok(emptyHomework.height < 150, 'Empty homework does not keep a tall fixed placeholder')
  const items = await page.locator('.dashboard-flow-item').evaluateAll(nodes => nodes.map(node => {
    const rect = node.getBoundingClientRect()
    return { id: node.dataset.dashboardItem, x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom }
  }))
  for (let i = 0; i < items.length; i++) {
    for (const other of items.slice(i + 1)) {
      const item = items[i]
      assert.equal(item.x < other.right - 1 && item.right > other.x + 1 && item.y < other.bottom - 1 && item.bottom > other.y + 1, false, item.id + ' does not overlap ' + other.id)
    }
  }
}

try {
  await page.goto(origin, { waitUntil: 'domcontentloaded' })
  // Keep the test clock monotonic, including the later populated-lesson fixture.
  await page.clock.setFixedTime(new Date(2026,8,7,8,51,0))
  console.log('Browser loaded the test application')
  const testUserId = await page.evaluate(async () => {
    const { createUserProfile } = await import('/src/services/setup.ts')
    const { useAppStore } = await import('/src/store/useAppStore.ts')
    const userId = await createUserProfile({ name: 'Тест редактора', grade: 8, language: 'uk', theme: 'dark', includeSources: false, includeBooks: true })
    useAppStore.getState().setDefaultUserId(userId)
    await useAppStore.getState().selectUser(userId)
    return userId
  })

  await page.goto(origin + '/#/')
  await assertCompactHome()
  await assertContinueCardContentFits()
  await page.screenshot({ path: 'tests/artifacts/dashboard-compact-home.png', fullPage: true })
  await page.locator('.dashboard-greeting .dashboard-date').click()
  await page.locator('.dashboard-calendar-modal').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.streak-menu-trigger').click()
  await page.locator('.streak-popover').waitFor()
  assert.ok(await page.locator('.streak-popover').evaluate(node => {
    const rect = node.getBoundingClientRect()
    return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('.streak-popover') !== null
  }), 'Streak popover is not clipped by a widget')
  await page.keyboard.press('Escape')

  // Legacy separate cards migrate visually to one hub, even if Recent was hidden.
  await page.evaluate(async (userId) => {
    const { db } = await import('/src/database/db.ts')
    const settings = await db.settings.where('userId').equals(userId).first()
    await db.settings.update(settings.id, { dashboardLayoutVersion: undefined, dashboardPlacements: {}, dashboardHiddenSections: ['recent'] })
  }, testUserId)
  await page.reload()
  await assertCompactHome()
  assert.equal(await page.locator('[data-dashboard-item="recent"]').count(), 0)
  assert.equal(await page.locator('[data-dashboard-item="favorites"]').count(), 0)
  assert.equal(await page.locator('[data-dashboard-item="stats"] [data-material-list]').count(), 2)
  const flowBounds = await page.locator('.dashboard-flow-layout').boundingBox()
  const statsBounds = await page.locator('[data-dashboard-item="stats"]').boundingBox()
  assert.ok(Math.abs(statsBounds.x - flowBounds.x) <= 1, 'One combined hub leaves no empty left column')
  assert.ok(statsBounds.width >= flowBounds.width - 1, 'Combined hub fills the row')
  for (const width of [900, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await assertCompactHome()
    await assertContinueCardContentFits()
    await page.screenshot({ path: `tests/artifacts/dashboard-compact-${width}.png`, fullPage: true })
  }
  await page.evaluate(async (userId) => {
    const { db } = await import('/src/database/db.ts')
    const settings = await db.settings.where('userId').equals(userId).first()
    await db.settings.update(settings.id, { dashboardHiddenSections: ['recent', 'continue'], dashboardHiddenWidgets: ['weather'] })
  }, testUserId)
  await page.reload()
  await assertCompactHome()
  assert.equal(await page.locator('[data-dashboard-item="continue"]').count(), 0)
  assert.equal(await page.locator('[data-dashboard-item="weather"]').count(), 0)
  await page.evaluate(async (userId) => {
    const { db } = await import('/src/database/db.ts')
    const settings = await db.settings.where('userId').equals(userId).first()
    await db.settings.update(settings.id, { dashboardHiddenSections: [], dashboardHiddenWidgets: [] })
  }, testUserId)
  await page.setViewportSize({ width: 1440, height: 1000 })
  console.log('Compact default, legacy profile, hidden cards, calendar, streak and responsive layout checked')
  // This regression fixture deliberately keeps every widget on the canvas.
  // Default header docking and adding widgets to it have their own browser test.
  await page.evaluate(async userId => { const {db}=await import('/src/database/db.ts'); const s=await db.settings.where('userId').equals(userId).first(); await db.settings.update(s.id,{dashboardCanvas:{mode:'grid',layerOrder:[],styles:{},headerWidgets:[]}}) },testUserId)

  await page.goto(origin + '/#/settings?section=appearance')
  await page.locator('.appearance-popover-tabs').getByRole('tab', { name: 'Редактор', exact: true }).click()
  const editor = page.locator('.home-studio')
  await editor.waitFor()
  console.log('Home editor opened')
  assert.equal(await editor.locator('.home-studio-stage .home-studio-item').count(), 10)
  assert.equal(await editor.locator('.home-studio-item-icon, .home-studio-item-content').count(), 0, 'No placeholder tiles in editing mode')
  await editor.locator('.home-studio-live-content .continue-body h2').waitFor()
  assert.equal(await editor.locator('.home-studio-live-content [data-material-list]').count(), 2)
  assert.equal(await editor.locator('.home-studio-live-content').getAttribute('inert'), '', 'Editing cannot activate live links')
  await editor.locator('.home-studio-elements section button').filter({ hasText: 'Мої матеріали' }).click();
  await editor.locator('.home-studio-property-hide').click();
  assert.equal(await editor.locator('.home-studio-live-content [data-dashboard-item="stats"]').count(), 0, 'The combined hub hides as one unit');
  await editor.locator('.home-studio-hidden button').filter({ hasText: 'Мої матеріали' }).click();
  await editor.locator('.home-studio-live-content [data-dashboard-item="stats"]').waitFor();
  assert.equal(await editor.locator('.home-studio-live-content [data-dashboard-item="recent"], .home-studio-live-content [data-dashboard-item="favorites"]').count(), 0, 'Restoring the hub never resurrects legacy duplicate tiles');
  assert.equal(await page.getByText(/функція в розробці/i).count(), 0)
  assert.equal(await page.locator('.unified-layout-editor-tabs [aria-selected="true"]').innerText(), 'Головний екран')

  await editor.locator('.home-studio-elements section button').filter({ hasText: 'Дата' }).click()
  const fields = editor.locator('.home-studio-number input')
  assert.equal(await fields.nth(0).inputValue(), '1')
  await fields.nth(0).fill('2')
  await page.getByRole('button', { name: 'Скасувати дію', exact: true }).click()
  assert.equal(await fields.nth(0).inputValue(), '1', 'Undo restores the previous placement')
  await page.getByRole('button', { name: 'Повторити дію', exact: true }).click()
  assert.equal(await fields.nth(0).inputValue(), '2', 'Redo reapplies the placement')
  await editor.getByRole('button', { name: 'Скасувати', exact: true }).click()
  assert.equal(await editor.getByRole('button', { name: 'Зберегти', exact: true }).isDisabled(), true, 'Cancel restores the saved layout')
  await editor.locator('.home-studio-elements section button').filter({ hasText: 'Дата' }).click()
  assert.equal(await fields.nth(0).inputValue(), '1')
  await fields.nth(0).fill('2')
  await fields.nth(3).fill('3')

  await editor.locator('.home-studio-elements section button').filter({ hasText: 'Погода' }).click()
  await editor.locator('.home-studio-property-hide').click()
  assert.equal(await editor.locator('.home-studio-stage .home-studio-item').filter({ hasText: 'Погода' }).count(), 0)
  assert.equal(await editor.locator('.home-studio-hidden button').filter({ hasText: 'Погода' }).count(), 1)

  await editor.getByRole('button', { name: 'Перегляд', exact: true }).click()
  assert.equal(await editor.locator('.home-studio-elements').count(), 0)
  assert.equal(await editor.locator('.home-studio-inspector').count(), 0)
  await editor.getByRole('button', { name: 'Редактор', exact: true }).click()
  await page.screenshot({ path: 'tests/artifacts/dashboard-editor-desktop.png' })
  const readSavedLayout = () => page.evaluate(async (userId) => {
    const { db } = await import('/src/database/db.ts')
    const settings = await db.settings.where('userId').equals(userId).first()
    return { placements: settings.dashboardPlacements ?? null, version: settings.dashboardLayoutVersion ?? null }
  }, testUserId)
  const layoutBeforeFailedWrites = await readSavedLayout()

  // Inject failures only into the synthetic browser's layout write. No user data is used.
  await page.evaluate(async () => {
    const { db } = await import('/src/database/db.ts')
    window.__originalLayoutUpdate = db.settings.update.bind(db.settings)
    window.__layoutWriteCount = 0
    db.settings.update = async (...args) => {
      if (args[1]?.dashboardPlacements) {
        window.__layoutWriteCount++
        throw new Error('Synthetic layout save failure')
      }
      return window.__originalLayoutUpdate(...args)
    }
  })
  await editor.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await editor.getByRole('alert').waitFor()
  assert.match(await editor.getByRole('alert').innerText(), /зміни залишилися в редакторі/)
  assert.equal(await editor.getByRole('button', { name: 'Зберегти', exact: true }).isDisabled(), false)
  assert.equal(await editor.getByRole('button', { name: 'Скасувати дію', exact: true }).isDisabled(), false, 'Failed save preserves undo history')
  assert.equal(await editor.locator('.home-studio-hidden button').filter({ hasText: 'Погода' }).count(), 1, 'Failed save preserves the draft')
  assert.deepEqual(await readSavedLayout(), layoutBeforeFailedWrites, 'Rejected write does not replace saved settings')

  await page.evaluate(async () => {
    const { db } = await import('/src/database/db.ts')
    db.settings.update = async (...args) => {
      if (args[1]?.dashboardPlacements) {
        window.__layoutWriteCount++
        return 0
      }
      return window.__originalLayoutUpdate(...args)
    }
  })
  await editor.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await page.waitForFunction(() => window.__layoutWriteCount === 2)
  await editor.getByRole('alert').waitFor()
  assert.equal(await editor.getByRole('button', { name: 'Зберегти', exact: true }).isDisabled(), false, 'Missing settings row is not reported as saved')
  assert.deepEqual(await readSavedLayout(), layoutBeforeFailedWrites)

  await page.evaluate(async () => {
    const { db } = await import('/src/database/db.ts')
    db.settings.update = (...args) => {
      if (!args[1]?.dashboardPlacements) return window.__originalLayoutUpdate(...args)
      window.__layoutWriteCount++
      return new Promise((resolve, reject) => {
        window.__releaseLayoutWrite = () => window.__originalLayoutUpdate(...args).then(resolve, reject)
      })
    }
  })
  await editor.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await editor.getByRole('button', { name: 'Збереження…', exact: true }).waitFor()
  assert.equal(await editor.getByRole('button', { name: 'Збереження…', exact: true }).isDisabled(), true)
  assert.equal(await editor.getByRole('button', { name: 'Скасувати', exact: true }).isDisabled(), true)
  assert.equal(await editor.getByRole('button', { name: 'Скасувати дію', exact: true }).isDisabled(), true)
  assert.equal(await editor.locator('.home-studio-workspace').evaluate(node => node.inert), true)
  assert.equal(await editor.getByRole('alert').count(), 0)
  assert.equal(await page.getByText('Головний екран збережено', { exact: true }).count(), 0, 'No success message before the write completes')
  assert.equal(await page.evaluate(() => window.__layoutWriteCount), 3)
  assert.deepEqual(await readSavedLayout(), layoutBeforeFailedWrites, 'Pending write leaves the saved snapshot unchanged')
  await page.evaluate(() => window.__releaseLayoutWrite())
  console.log('Rejected, missing-row and delayed layout writes checked')
  await page.waitForFunction(() => document.querySelector('.home-studio')?.getAttribute('aria-busy') === 'false')
  const savedLayout = await readSavedLayout()
  assert.equal(savedLayout.version, 3)
  assert.equal(savedLayout.placements.date.x, 1)
  assert.equal(savedLayout.placements.date.h, 3)
  assert.equal(await editor.getByRole('button', { name: 'Зберегти', exact: true }).isDisabled(), true, 'Successful save clears the dirty flag')
  const editingAppearance = await canvasAppearance('.home-studio-live-content');
  await editor.getByRole('button', { name: 'Перегляд', exact: true }).click();
  assert.deepEqual(await canvasAppearance('.home-studio-live-preview'), editingAppearance, 'Editor and preview render identical widget styles and dimensions');

  await page.goto(origin + '/#/')
  const layout = page.locator('.dashboard-freeform-layout[data-layout-version="3"]')
  await layout.waitFor()
  assertCanvasAppearance(await canvasAppearance('.dashboard-page'), editingAppearance);
  assert.equal(await layout.locator('[data-dashboard-item="weather"]').count(), 0)
  assert.equal(await layout.locator('[data-dashboard-item="date"]').evaluate(node => node.style.left), 'calc(8.33333% + 4px)')
  assert.equal(await layout.locator('[data-dashboard-item="stats"]').count(), 1)
  for (const id of ['recent', 'favorites']) assert.equal(await layout.locator(`[data-dashboard-item="${id}"]`).count(), 0)
  const positions = await layout.locator('[data-dashboard-item]').evaluateAll(nodes => nodes.map(node => {
    const rect = node.getBoundingClientRect()
    return { id: node.dataset.dashboardItem, x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom }
  }))
  for (let i = 0; i < positions.length; i++) {
    for (const other of positions.slice(i + 1)) {
      const item = positions[i]
      const overlap = item.x < other.right && item.right > other.x && item.y < other.bottom && item.bottom > other.y
      assert.equal(overlap, false, `${item.id} must not overlap ${other.id} after saving a taller Date widget`)
    }
  }
  await page.reload()
  await layout.waitFor()
  const reloadedPositions = await layout.locator('[data-dashboard-item]').evaluateAll(nodes => nodes.map(node => ({ id: node.dataset.dashboardItem, top: node.style.top })))
  const savedPositions = await page.evaluate(async (userId) => {
    const { db } = await import('/src/database/db.ts')
    return (await db.settings.where('userId').equals(userId).first()).dashboardPlacements
  }, testUserId)
  for (const item of reloadedPositions) assert.equal(item.top, `${savedPositions[item.id].y * 76 + 4}px`, `${item.id} preserves its saved row on reload`)
  await assertContinueCardContentFits()
  await page.screenshot({ path: 'tests/artifacts/dashboard-editor-home.png', fullPage: true })

  // Switching presentation must not reset a saved layout or learning progress.
  const readProtectedData = () => page.evaluate(async (userId) => {
    const { db } = await import('/src/database/db.ts')
    const settings = await db.settings.where('userId').equals(userId).first()
    return {
      placements: settings.dashboardPlacements, hiddenWidgets: settings.dashboardHiddenWidgets,
      currentStreak: settings.currentStreak, visitDates: settings.visitDates,
      books: await db.books.where('userId').equals(userId).toArray(),
      homework: await db.homework.where('userId').equals(userId).toArray(),
      lessons: await db.scheduleLessons.where('userId').equals(userId).toArray(),
    }
  }, testUserId)
  const protectedData = await readProtectedData()
  await page.getByRole('button', { name: 'Компактно', exact: true }).click()
  await assertCompactHome()
  await page.reload()
  await assertCompactHome()
  assert.deepEqual(await readProtectedData(), protectedData, 'Compact view and reload preserve saved coordinates and progress')
  await page.getByRole('button', { name: 'Мій макет', exact: true }).click()
  await layout.waitFor()
  assert.deepEqual(await readProtectedData(), protectedData, 'Returning to custom restores the same saved data')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await layout.waitFor()
  assert.equal(await layout.locator('[data-dashboard-item="weather"]').count(), 0)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'The saved Home layout has no page-wide mobile overflow')
  assert.notEqual(await layout.locator('[data-dashboard-item="date"]').evaluate(node => getComputedStyle(node).position), 'absolute')
  await assertContinueCardContentFits()
  await page.screenshot({ path: 'tests/artifacts/dashboard-editor-mobile.png', fullPage: true })

  // Studio v3: free placement, layers, rotation, live preview and recovery.
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(origin + '/#/settings?section=appearance')
  await page.locator('.appearance-popover-tabs').getByRole('tab', { name: 'Редактор', exact: true }).click()
  await editor.waitFor()
  const chooseItem = name => editor.locator('.home-studio-elements section button').filter({ hasText: name }).click()
  const readCanvas = () => page.evaluate(async userId => {
    const { db } = await import('/src/database/db.ts')
    const settings = await db.settings.where('userId').equals(userId).first()
    return { canvas: settings.dashboardCanvas, history: settings.dashboardLayoutHistory, placements: settings.dashboardPlacements }
  }, testUserId)
  const canvasBeforeEditing = await readCanvas()
  await page.getByTitle('На весь екран', { exact: true }).click()
  await editor.getByRole('combobox', { name: 'Режим розміщення' }).selectOption('free')
  await chooseItem('Дата')
  await fields.nth(0).fill('3.25')
  await fields.nth(1).fill('2.5')
  await editor.getByRole('spinbutton', { name: 'Поворот', exact: true }).fill('8')
  await editor.getByRole('button', { name: 'Glass', exact: true }).click()
  await editor.getByRole('button', { name: 'На передній план', exact: true }).click()
  await editor.getByRole('button', { name: 'Заблокувати', exact: true }).click()
  assert.equal(await fields.nth(0).isDisabled(), true)
  const dateItem = editor.locator('[data-item-id="date"]')
  const lockedPosition = await dateItem.getAttribute('style')
  await dateItem.focus()
  await dateItem.press('ArrowRight')
  assert.equal(await dateItem.getAttribute('style'), lockedPosition, 'A locked widget ignores keyboard movement')
  assert.equal(await editor.locator('[data-item-id="date"] .home-studio-resize').count(), 0)
  await editor.getByRole('button', { name: 'Розблокувати', exact: true }).click()

  await editor.getByRole('combobox', { name: 'Масштаб полотна' }).selectOption('0.75')
  await dateItem.scrollIntoViewIfNeeded()
  const box = await dateItem.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 16, box.y + box.height / 2 + 12, { steps: 3 })
  await page.mouse.up()
  const movedX = Number(await fields.nth(0).inputValue())
  const movedY = Number(await fields.nth(1).inputValue())
  const renderedCanvasWidth = await editor.locator('.home-studio-stage').evaluate(node => node.getBoundingClientRect().width)
  assert.ok(Math.abs(movedX - (3.25 + 16 / (renderedCanvasWidth / 12))) < .03, 'Dragging accounts for canvas zoom and fractional columns')
  assert.ok(Math.abs(movedY - (2.5 + 12 / (76 * .75))) < .03, 'Dragging accounts for canvas zoom and row height')
  await editor.getByRole('button', { name: 'Заблокувати', exact: true }).click()
  await chooseItem('Час')
  await fields.nth(0).fill(String(movedX))
  await fields.nth(1).fill(String(movedY))
  assert.equal(await editor.locator('[data-item-id="time"]').evaluate(node => node.style.left), await dateItem.evaluate(node => node.style.left), 'Free mode allows deliberate overlap')
  await chooseItem('Дата')
  const beforeFullscreenToggle = await fields.nth(0).inputValue()
  await page.getByTitle('Вийти з повноекранного режиму', { exact: true }).click()
  assert.equal(await fields.nth(0).inputValue(), beforeFullscreenToggle, 'Leaving fullscreen preserves selection and draft')
  await page.getByTitle('На весь екран', { exact: true }).click()
  assert.equal(await editor.getByRole('spinbutton', { name: 'Поворот', exact: true }).inputValue(), '8', 'Entering fullscreen preserves rotation')
  await page.screenshot({ path: 'tests/artifacts/dashboard-studio-v3.png', fullPage: true })
  await editor.getByRole('button', { name: 'Перегляд', exact: true }).click()
  const livePreview = editor.locator('.home-studio-live-preview')
  await livePreview.locator('.continue-body h2').waitFor()
  assert.equal(await livePreview.evaluate(node => node.inert), true, 'Live preview cannot navigate or edit learning data')
  assert.equal(await livePreview.locator('[data-canvas-mode="free"]').count(), 1)
  assert.equal(await livePreview.locator('[data-dashboard-item="date"]').evaluate(node => node.style.getPropertyValue('--dashboard-rotation')), '8deg')
  assert.equal(await livePreview.locator('[data-dashboard-item="date"]').evaluate(node => node.style.getPropertyValue('--dashboard-bg-opacity')), '55%')
  assert.deepEqual(await readCanvas(), canvasBeforeEditing, 'Preview does not apply the draft to the saved Home')
  await page.screenshot({ path: 'tests/artifacts/dashboard-studio-v3-preview.png', fullPage: true })
  await editor.getByRole('button', { name: 'Редактор', exact: true }).click()
  await page.waitForFunction(userId => JSON.parse(localStorage.getItem(`studelyx-home-editor-draft-v3:${userId}`) || '{}').canvas?.mode === 'free', testUserId)
  await page.reload()
  await page.locator('.appearance-popover-tabs').getByRole('tab', { name: 'Редактор', exact: true }).click()
  await editor.getByRole('button', { name: 'Відновити чернетку', exact: true }).click()
  assert.equal(await editor.getByRole('combobox', { name: 'Режим розміщення' }).inputValue(), 'free')
  await chooseItem('Дата')
  assert.equal(await editor.getByRole('spinbutton', { name: 'Поворот', exact: true }).inputValue(), '8')
  assert.equal(await fields.nth(0).isDisabled(), true, 'Recovered draft keeps the lock')
  assert.deepEqual(await readCanvas(), canvasBeforeEditing, 'Restoring a draft still requires Apply')
  await editor.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.home-studio')?.getAttribute('aria-busy') === 'false' && document.querySelector('.home-studio-footer .primary-button')?.disabled)
  const canvasAfterSave = await readCanvas()
  assert.equal(canvasAfterSave.canvas.mode, 'free')
  assert.equal(canvasAfterSave.canvas.styles.date.rotation, 8)
  assert.equal(canvasAfterSave.canvas.styles.date.locked, true)
  assert.equal(canvasAfterSave.canvas.layerOrder.at(-1), 'date')
  assert.equal(canvasAfterSave.history[0].layout.canvas.mode, 'grid')
  assert.equal(await page.evaluate(userId => localStorage.getItem(`studelyx-home-editor-draft-v3:${userId}`), testUserId), null, 'Applied draft is removed')

  await page.goto(origin + '/#/')
  await page.locator('.dashboard-freeform-layout[data-canvas-mode="free"]').waitFor()
  assert.equal(await page.locator('[data-dashboard-item="date"]').evaluate(node => node.style.zIndex), '12')
  assert.equal(await page.locator('[data-dashboard-item="time"]').evaluate(node => node.style.top), await page.locator('[data-dashboard-item="date"]').evaluate(node => node.style.top))
  await page.reload()
  await page.locator('.dashboard-freeform-layout[data-canvas-mode="free"]').waitFor()
  assert.deepEqual(await readCanvas(), canvasAfterSave, 'Free scene and revision history survive reload without drift')
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(await page.locator('[data-dashboard-item="date"]').evaluate(node => getComputedStyle(node).transform), 'none', 'Mobile disables rotation without deleting the saved angle')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Rotated free layout does not overflow mobile')

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(origin + '/#/settings?section=appearance')
  await page.locator('.appearance-popover-tabs').getByRole('tab', { name: 'Редактор', exact: true }).click()
  await editor.getByRole('button', { name: /^Останній робочий/ }).click()
  assert.equal(await editor.getByRole('combobox', { name: 'Режим розміщення' }).inputValue(), 'grid')
  assert.equal((await readCanvas()).canvas.mode, 'free', 'History restoration does not silently overwrite the active layout')
  await editor.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.home-studio')?.getAttribute('aria-busy') === 'false' && document.querySelector('.home-studio-footer .primary-button')?.disabled)
  assert.equal((await readCanvas()).canvas.mode, 'grid')
  assert.deepEqual(await readProtectedData(), protectedData, 'Returning to the last working scene preserves learning data and old positions')
  console.log('Studio v3 free coordinates, layers, lock, zoom drag, live preview, draft recovery, revision restore and responsive fallback checked')

  // Real lesson data catches the clipping missed by an empty-day screenshot.
  await page.clock.setFixedTime(new Date(2026, 8, 7, 8, 52, 0));
  await page.evaluate(async userId => {
    const { db } = await import('/src/database/db.ts');
    const settings = await db.settings.where('userId').equals(userId).first();
    const { DEFAULT_DASHBOARD_PLACEMENTS } = await import('/src/services/dashboardLayout.ts');
    await db.settings.update(settings.id, { activeBellScheduleId: 'qa-bells', dashboardPlacements: { ...DEFAULT_DASHBOARD_PLACEMENTS, lesson: { x: 0, y: 1, w: 6, h: 2 } }, dashboardCanvas: undefined, dashboardHiddenWidgets: [], dashboardHiddenSections: [], dashboardLayoutMode: 'custom' });
    await db.bellSchedules.put({ id: 'qa-bells', userId, nameUk: 'Тестові дзвінки', nameRu: 'Тестовые звонки', active: true });
    await db.bellPeriods.bulkPut([{ id: 'qa-period-one-custom', userId, templateId: 'qa-bells', lessonNumber: 1, startTime: '08:50', endTime: '09:30' }, { id: 'qa-period-two-custom', userId, templateId: 'qa-bells', lessonNumber: 2, startTime: '09:40', endTime: '10:20' }]);
    const subject = (await db.subjects.toArray())[0];
    const lesson = { userId, scheduleId: `main-${userId}`, subjectId: subject.id, teacher: 'Тестовий учитель', classroom: '12', color: '#7669f3', note: 'Взяти підручник', online: true, onlineUrl: 'https://example.com/lesson', meal: true, mealNote: 'Їдальня', isActive: true };
    await db.scheduleLessons.bulkPut([{ ...lesson, id: 'qa-mon-one', dayOfWeek: 1, lessonNumber: 1, bellPeriodId: 'qa-period-one-custom' }, { ...lesson, id: 'qa-mon-two', dayOfWeek: 1, lessonNumber: 2, bellPeriodId: 'qa-period-two-custom' }, { ...lesson, id: 'qa-tue-four', dayOfWeek: 2, lessonNumber: 4, bellPeriodId: '' }]);
    const book = await db.books.where('userId').equals(userId).first();
    await db.favorites.put({ id: 'qa-favorite', userId, entityType: 'book', entityId: book.id, title: 'Збережений підручник', createdAt: new Date().toISOString() });
    await db.history.put({ id: 'qa-book-history', userId, type: 'book', entityId: book.id, title: 'Прочитаний підручник', createdAt: new Date().toISOString() });
  }, testUserId);
  await page.goto(origin + '/#/');
  await page.locator('[data-dashboard-item="lesson"] .state-lesson .countdown').waitFor();
  assert.equal(await page.locator('[data-material-list="recent"]').getByText('Прочитаний підручник').count(), 1);
  assert.equal(await page.locator('[data-material-list="recent"]').getByText('Відкрито налаштування').count(), 0, 'Recent materials exclude settings/navigation events');
  const timerBounds = await page.locator('[data-dashboard-item="lesson"]').evaluate(node => {
    const outer = node.getBoundingClientRect();
    return [...node.querySelectorAll('.countdown, .current-lesson-join')].map(child => { const box = child.getBoundingClientRect(); return { fits: box.bottom <= outer.bottom && box.right <= outer.right && box.top >= outer.top }; });
  });
  assert.ok(timerBounds.length === 2 && timerBounds.every(item => item.fits), 'Countdown and join link fit the minimum lesson card');
  await page.screenshot({ path: 'tests/artifacts/dashboard-live-material-hub.png', fullPage: true });

  await page.goto(origin + '/#/schedule');
  const schedule = page.locator('.schedule-lessons-panel');
  await schedule.locator('[data-lesson-id="qa-mon-one"]').waitFor();
  assert.equal(await schedule.getAttribute('data-schedule-view'), 'day');
  assert.equal(await schedule.locator('[data-schedule-day]').count(), 1);
  assert.equal(await schedule.locator('.is-current').getAttribute('data-lesson-id'), 'qa-mon-one');
  assert.equal(await schedule.locator('[data-lesson-id="qa-mon-one"] a[href="https://example.com/lesson"]').count(), 1);
  const scheduleSnapshot = () => page.evaluate(async userId => { const { db } = await import('/src/database/db.ts'); return { lessons: await db.scheduleLessons.where('userId').equals(userId).sortBy('id'), periods: await db.bellPeriods.where('userId').equals(userId).sortBy('id') }; }, testUserId);
  const originalSchedule = await scheduleSnapshot();
  await page.screenshot({ path: 'tests/artifacts/schedule-v2-day.png', fullPage: true });
  await page.evaluate(async () => {
    const { db } = await import('/src/database/db.ts'); window.__scheduleUpdate = db.settings.update.bind(db.settings);
    db.settings.update = (...args) => args[1]?.scheduleViewMode ? Promise.reject(new Error('Synthetic view write failure')) : window.__scheduleUpdate(...args);
  });
  await schedule.locator('.schedule-picker-trigger').click();
  await schedule.getByRole('menuitemradio', { name: 'Тиждень', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'Synthetic view write failure' }).waitFor();
  assert.equal(await schedule.getAttribute('data-schedule-view'), 'day', 'Failed view persistence leaves the current view intact');
  await page.evaluate(async () => { const { db } = await import('/src/database/db.ts'); db.settings.update = window.__scheduleUpdate; });
  await schedule.locator('.schedule-picker-trigger').click();
  await schedule.getByRole('menuitemradio', { name: 'Тиждень', exact: true }).click();
  await page.locator('[data-schedule-view="week"]').waitFor();
  await page.reload();
  await page.locator('[data-schedule-view="week"]').waitFor();
  assert.equal(await schedule.locator('[data-schedule-day]').count(), 5, 'Week view persists across reload');
  await schedule.locator('[data-schedule-day="2"] .schedule-day-add').click();
  assert.equal(await page.locator('.modal-card select[name="dayOfWeek"]').inputValue(), '2', 'Add belongs to the clicked column, not an old selected day');
  assert.equal(await page.locator('.modal-card input[name="lessonNumber"]').inputValue(), '5', 'Gaps do not cause duplicate lesson numbers');
  await page.keyboard.press('Escape');
  assert.deepEqual(await scheduleSnapshot(), originalSchedule, 'View navigation and cancelled Add do not change lessons or bells');
  await page.screenshot({ path: 'tests/artifacts/schedule-v2-week.png', fullPage: true });
  await schedule.locator('.schedule-picker-trigger').click();
  await schedule.getByRole('menuitemradio', { name: 'День', exact: true }).click();
  await page.locator('[data-schedule-view="day"]').waitFor();
  await schedule.locator('.schedule-day-picker button').filter({ hasText: 'Понеділок' }).click();
  await schedule.locator('[data-lesson-id="qa-mon-two"]').scrollIntoViewIfNeeded();
  await schedule.locator('[data-lesson-id="qa-mon-one"]').dragTo(schedule.locator('[data-lesson-id="qa-mon-two"]'));
  await waitForData(page, async () => { const { db } = await import('/src/database/db.ts'); return (await db.scheduleLessons.get('qa-mon-one')).lessonNumber === 2; });
  // Dexie can expose optimistic rows before the journal transaction commits.
  await waitForData(page, async userId => { const { db } = await import('/src/database/db.ts'); return (await db.table('scheduleEdits').where('userId').equals(userId).toArray()).filter(e=>e.label==='Перенесення уроку').length===1 },testUserId);
  await schedule.locator('[data-lesson-id="qa-mon-one"] .schedule-lesson-clock small').filter({hasText:'№ 2'}).waitFor();
  await page.reload();await schedule.locator('[data-lesson-id="qa-mon-one"]').waitFor();
  let changedSchedule = await scheduleSnapshot();
  assert.equal(changedSchedule.lessons.find(item => item.id === 'qa-mon-one').bellPeriodId, 'qa-period-two-custom');
  await schedule.locator('[data-lesson-id="qa-mon-one"]').dragTo(schedule.locator('[data-lesson-id="qa-mon-two"]'));
  await waitForData(page, async () => { const { db } = await import('/src/database/db.ts'); return (await db.scheduleLessons.get('qa-mon-one')).lessonNumber === 1; });
  await waitForData(page, async userId => { const { db } = await import('/src/database/db.ts'); return (await db.table('scheduleEdits').where('userId').equals(userId).toArray()).filter(e=>e.label==='Перенесення уроку').length===2 },testUserId);
  await schedule.locator('[data-lesson-id="qa-mon-one"] .schedule-lesson-clock small').filter({hasText:'№ 1'}).waitFor();
  await page.reload();await schedule.locator('[data-lesson-id="qa-mon-one"]').waitFor();
  assert.deepEqual(await scheduleSnapshot(), originalSchedule, 'Dragging swaps both number and actual bell ID, reversing the insertion move');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Day timetable has no horizontal overflow on mobile');
  await page.screenshot({ path: 'tests/artifacts/schedule-v2-mobile.png', fullPage: true });
  console.log('Live canvas parity, unified material hub, populated lesson bounds, schedule day/week persistence, safe view failure, correct Add day, reorder and mobile checked');

  assert.deepEqual(errors, [])
  console.log('PASS: Compact Home keeps header widgets small, reflows hidden sections and supports reversible custom layouts; editor save failures, undo, coordinates, content bounds and mobile rendering remain covered.')
} catch (error) {
  console.error('Browser errors:', errors, 'Pending request paths:', [...pendingRequests])
  await page.screenshot({ path: 'tests/artifacts/dashboard-editor-failure.png', fullPage: true })
  throw error
} finally {
  await context.close()
  await browser.close()
}
