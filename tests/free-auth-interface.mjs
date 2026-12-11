// Isolated UI test with synthetic data, mocked OAuth and all external network blocked.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const origin = process.env.STUDY_TEST_URL || 'http://127.0.0.1:5187'
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
await context.route('**/src/services/accountAuth.ts*', route => route.fulfill({ contentType: 'application/javascript', body: `
  export const signInWithAccountProvider = provider => new Promise((resolve, reject) => {
    window.__authTestProvider = provider; window.__authTestReject = reject;
  });
` }))
const page = await context.newPage(), errors = []
page.on('pageerror', error => errors.push(error.message))
await mkdir('tests/artifacts', { recursive: true })

async function checkProvider(scope, provider) {
  const button = scope.getByRole('button', { name: provider, exact: true })
  assert.equal(await button.count(), 1)
  await button.focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => typeof window.__authTestReject === 'function')
  assert.equal(await page.evaluate(() => window.__authTestProvider), provider.toLowerCase())
  assert.equal(await button.isDisabled(), true, 'Provider button is disabled during sign-in')
  for (const other of ['GitHub']) assert.equal(await scope.getByRole('button', { name: other, exact: true }).isDisabled(), true)
  const message = `Тест: вхід ${provider} скасовано`
  await page.evaluate(text => { window.__authTestReject(new Error(text)); delete window.__authTestReject }, message)
  await scope.getByText(message, { exact: true }).waitFor()
  assert.equal(await button.isDisabled(), false, 'Cancellation re-enables sign-in')
}

try {
  await page.goto(origin)
  const onboarding = page.locator('.onboarding-card')
  await onboarding.waitFor()
  for (const name of ['Facebook', 'Microsoft', 'X']) assert.equal(await page.getByRole('button', { name, exact: true }).count(), 0)
  for (const index of [0, 1]) {
    await page.getByRole('tab').nth(index).click()
    const policy = onboarding.locator('.onboarding-policy-acceptance input')
    if (await policy.count() && !(await policy.isChecked())) await policy.check()
    for (const provider of ['GitHub', 'Discord']) await checkProvider(onboarding, provider)
  }
  assert.equal(await page.evaluate(async () => (await import('/src/database/db.ts')).db.users.count()), 0, 'No local profiles created by cancelled sign-ins')
  await page.screenshot({ path: 'tests/artifacts/free-auth-desktop.png', fullPage: true })
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Onboarding fits ${width}px`)
    for (const provider of ['GitHub', 'Discord']) {
      const box = await onboarding.getByRole('button', { name: provider, exact: true }).boundingBox()
      assert.ok(box && box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= width)
    }
  }
  await page.screenshot({ path: 'tests/artifacts/free-auth-mobile.png', fullPage: true })
  await page.evaluate(async () => {
    const { createUserProfile } = await import('/src/services/setup.ts')
    const { renderFreeAuthPreview } = await import('/tests/free-auth-preview.tsx')
    const id = await createUserProfile({ name: 'Тест входу', grade: 8, language: 'uk', theme: 'dark', includeSources: false, includeBooks: false })
    document.getElementById('root').style.display = 'none'
    const element = document.createElement('main')
    element.style.cssText = 'max-width:760px;margin:12px auto;padding:0 12px;'
    document.body.append(element)
    renderFreeAuthPreview(element, id)
  })
  const settings = page.locator('.cloud-sync-card')
  await settings.getByRole('button', { name: 'GitHub', exact: true }).waitFor()
  for (const name of ['Facebook', 'Microsoft', 'X']) assert.equal(await settings.getByRole('button', { name, exact: true }).count(), 0)
  assert.equal(await settings.locator('input[type=tel]').count(), 0)
  assert.equal(await settings.getByText(/SMS|номер.*відновлення/).count(), 0)
  for (const provider of ['GitHub', 'Discord']) await checkProvider(settings, provider)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Cloud sync fits 320px')
  assert.equal(await page.evaluate(async () => (await import('/src/database/db.ts')).db.syncAccounts.count()), 0, 'Cancelled sign-in never links cloud account')
  await page.screenshot({ path: 'tests/artifacts/free-auth-settings-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tests/artifacts/free-auth-settings-desktop.png', fullPage: true })
  assert.deepEqual(errors, [])
  console.log('PASS: only configured free providers, no paid SMS; GitHub and Discord on registration, login and sync settings; keyboard activation, busy state, cancellation/error recovery, no unwanted profiles/account links, desktop and 390/320px layout. OAuth mocked; no live sign-in verified.')
} finally { await context.close(); await browser.close() }
