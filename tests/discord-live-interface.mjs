// Opt-in smoke test against the real Worker/Discord redirect. Separate, signed-out
// browser only; never submits a Discord login, consent, or reads personal sessions.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

if (process.env.STUDY_DISCORD_LIVE_CHECK !== '1') throw new Error('Set STUDY_DISCORD_LIVE_CHECK=1 for the approved live redirect check.')
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
const origin = 'http://127.0.0.1:5187'
const worker = 'https://studelyx-discord-login.studelyx-discord-login.workers.dev'
await context.route('**/*', route => {
  const url = new URL(route.request().url())
  return url.origin === origin || url.origin === worker || (url.protocol === 'https:' && (url.hostname === 'discord.com' || url.hostname.endsWith('.discord.com') || url.hostname.endsWith('.discordapp.com') || url.hostname.endsWith('.discordapp.net')))
    ? route.continue() : route.abort()
})
const page = await context.newPage()
let stage = 'local login screen'
try {
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 30000 })
  const card = page.locator('.onboarding-card')
  await card.waitFor({ timeout: 20000 })
  for (const name of ['Facebook', 'Microsoft', 'X']) assert.equal(await card.getByRole('button', { name, exact: true }).count(), 0)
  for (const index of [0, 1]) {
    await page.getByRole('tab').nth(index).click()
    assert.equal(await card.getByRole('button', { name: 'Discord', exact: true }).count(), 1)
    assert.equal(await card.getByRole('button', { name: 'GitHub', exact: true }).count(), 1)
  }
  await mkdir('tests/artifacts', { recursive: true })
  await page.screenshot({ path: 'tests/artifacts/discord-live-desktop.png', fullPage: true })
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const box = await card.getByRole('button', { name: 'Discord', exact: true }).boundingBox()
    assert(box && box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= width)
  }
  await page.screenshot({ path: 'tests/artifacts/discord-live-mobile.png', fullPage: true })
  stage = 'real Discord redirect'
  const popupPromise = page.waitForEvent('popup', { timeout: 20000 })
  const redirectPromise = context.waitForEvent('response', { predicate: response => {
    const url = new URL(response.url())
    return url.origin === worker && url.searchParams.get('action') === 'authorize'
  }, timeout: 25000 })
  await card.getByRole('button', { name: 'Discord', exact: true }).click()
  const popup = await popupPromise
  const response = await redirectPromise
  assert.equal(response.status(), 303)
  await popup.waitForURL(url => url.origin === 'https://discord.com', { waitUntil: 'domcontentloaded', timeout: 30000 })
  assert.equal(new URL(popup.url()).origin, 'https://discord.com')
  // Deliberately stop before entering credentials or authorizing access.
  stage = 'popup cancellation'
  await popup.close()
  await card.getByText(/Вікно Discord закрито/).waitFor({ timeout: 10000 })
  assert.equal(await card.getByRole('button', { name: 'Discord', exact: true }).isEnabled(), true)
  console.log('PASS: Discord/GitHub buttons on registration and login, 1440/390/320px layout, real Worker 303 navigation to discord.com, popup close and re-enabled login. No Discord user authenticated, no Firebase sign-in, no account linkage tested.')
} catch {
  console.error('Live interface check failed at: ' + stage + '. Auth URLs and session details suppressed.')
  process.exitCode = 1
} finally { await context.close(); await browser.close() }
