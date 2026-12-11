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
    const userId = await createUserProfile({ name: 'Atlas live test', grade: 8, language: 'uk', theme: 'dark', includeSources: false, includeBooks: false })
    useAppStore.getState().setDefaultUserId(userId)
    await useAppStore.getState().selectUser(userId)
  })
  await page.goto(origin + '/#/answers?tab=cheatsheets&sheet=world-atlas')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('heading', { name: 'Інтерактивний атлас світу' }).waitFor()

  const terrainTile = page.waitForResponse(response => response.url().includes('tile.opentopomap.org') && response.ok(), { timeout: 20_000 })
  const canvas = await dialog.locator('.atlas-map-shell .maplibregl-canvas').elementHandle()
  const chooseAtlasView = async (name) => { await dialog.locator('.atlas-layer-picker summary').click(); await dialog.locator('.atlas-layer-menu').getByRole('button', { name, exact: true }).click() }
  await chooseAtlasView('Ландшафт')
  assert.match((await terrainTile).headers()['content-type'] ?? '', /image/)
  await dialog.locator('.mode-terrain .maplibregl-canvas').waitFor()
  assert.ok(await canvas.evaluate((node) => node === document.querySelector('.atlas-map-shell .maplibregl-canvas')))
  assert.notEqual(await dialog.locator('.atlas-country-label[data-code="UA"]').evaluate((node) => getComputedStyle(node).display), 'none')
  await page.waitForTimeout(2_000)
  await page.screenshot({ path: 'tests/artifacts/atlas-terrain-live.png' })

  const satelliteTile = page.waitForResponse(response => response.url().includes('gibs.earthdata.nasa.gov') && response.ok(), { timeout: 20_000 })
  await chooseAtlasView('Супутник')
  assert.match((await satelliteTile).headers()['content-type'] ?? '', /image/)
  await dialog.locator('.mode-satellite .maplibregl-canvas').waitFor()
  await page.waitForTimeout(2_000)
  await page.screenshot({ path: 'tests/artifacts/atlas-satellite-live.png' })

  await chooseAtlasView('3D Земля')
  await dialog.locator('.mode-globe .maplibregl-canvas').waitFor()
  assert.equal(await dialog.locator('.mode-globe .maplibregl-ctrl-compass').count(), 1)
  await page.waitForTimeout(2_000)
  await page.screenshot({ path: 'tests/artifacts/atlas-globe-live.png' })
  console.log('PASS: one persistent MapLibre canvas, country overlay, live OpenTopoMap terrain, NASA GIBS satellite and 3D globe.')
} finally {
  await context.close()
  await browser.close()
}
