// Isolated browser with synthetic account state; no real emails or OAuth.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const origin = process.env.STUDY_TEST_URL || 'http://127.0.0.1:5187'
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
await context.route('**/src/services/accountEmail.ts*', route => route.fulfill({ contentType: 'application/javascript', body: `
  window.__emailActions = []; window.__resetCalls = [];
  window.__emailState = { email: 'initial@example.test', verified: false, hasPassword: false, providers: ['github.com'] };
  export const resetCloudPassword = (email, language) => new Promise((resolve, reject) => { window.__resetCalls.push({email, language}); window.__finishReset = resolve; window.__failReset = reject; });
  export const watchAccountSession = callback => { window.__accountSessionChanged = callback; queueMicrotask(callback); return () => { delete window.__accountSessionChanged }; };
  export const loadAccountEmail = async (uid, language) => { if (window.__wrongAccount) throw new Error('Войдите именно в облачный аккаунт этого профиля.'); return structuredClone(window.__emailState); };
  export const requestAccountEmail = async (uid, email, language) => { window.__emailActions.push({type: 'verify', uid, email}); };
  export const addAccountEmailPassword = async (uid, password, confirmation, language) => {
    if (password !== confirmation) throw new Error('Пароли не совпадают.');
    window.__emailActions.push({type: 'password', uid}); window.__emailState.hasPassword = true; return structuredClone(window.__emailState);
  };
  export const confirmAccountSession = async (uid, provider) => { window.__emailActions.push({type: 'reauth', uid, provider}); };
` }))
const page = await context.newPage(), errors = []
page.on('pageerror', error => errors.push(error.message))
await mkdir('tests/artifacts', { recursive: true })
try {
  await page.goto(origin)
  await page.locator('.onboarding-card').waitFor()
  await page.getByRole('tab').nth(1).click()
  await page.getByRole('button', { name: 'Забули пароль?', exact: true }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Email', { exact: true }).fill('person@example.test')
  await dialog.getByRole('button', { name: 'Скасувати', exact: true }).click()
  assert.equal(await page.evaluate(() => window.__resetCalls.length), 0, 'Cancel sends no email')
  await page.getByRole('button', { name: 'Забули пароль?', exact: true }).click()
  await dialog.getByLabel('Email', { exact: true }).fill('person@example.test')
  await dialog.getByRole('button', { name: 'Надіслати лист', exact: true }).click()
  assert.equal(await dialog.getByRole('button', { name: 'Надсилаємо…', exact: true }).isDisabled(), true)
  await page.keyboard.press('Escape')
  assert.equal(await dialog.count(), 1, 'Pending request cannot be closed and resubmitted')
  await page.evaluate(() => window.__finishReset())
  await dialog.getByRole('status').waitFor()
  assert.match(await dialog.innerText(), /Якщо.*доступне відновлення/)
  assert.equal(await page.evaluate(() => window.__resetCalls.length), 1)
  await page.setViewportSize({ width: 320, height: 900 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: 'tests/artifacts/email-reset-mobile.png', fullPage: true })
  await dialog.getByRole('button', { name: 'Готово', exact: true }).click()
  assert.equal(await page.evaluate(async () => (await import('/src/database/db.ts')).db.users.count()), 0)
  await page.evaluate(async () => {
    document.getElementById('root').style.display = 'none'
    const { renderAccountEmailPreview } = await import('/tests/free-auth-preview.tsx')
    const host = document.createElement('main'); host.id = 'email-preview'; host.className = 'card'; host.style.cssText = 'max-width:760px;margin:12px auto;padding:16px;'
    document.body.append(host)
    window.__unmountEmail = renderAccountEmailPreview(host, 'test-owner', 'ru')
  })
  const panel = page.getByRole('region', { name: 'Email и восстановление' })
  await panel.getByText('Почта не подтверждена', { exact: true }).waitFor()
  assert.equal(await panel.getByRole('button', { name: 'Добавить вход по email', exact: true }).count(), 0)
  await panel.getByLabel('Email', { exact: true }).fill('verified@example.test')
  await panel.getByRole('button', { name: 'Подтвердить почту письмом', exact: true }).click()
  await panel.getByText(/Письмо отправлено/).waitFor()
  assert.equal(await page.evaluate(() => window.__emailState.email), 'initial@example.test')
  assert.deepEqual(await page.evaluate(() => window.__emailActions), [{ type: 'verify', uid: 'test-owner', email: 'verified@example.test' }])
  await page.evaluate(() => { window.__emailState.email = 'verified@example.test'; window.__emailState.verified = true })
  await panel.getByRole('button', { name: 'Проверить подтверждение', exact: true }).click()
  await panel.getByText('Почта подтверждена', { exact: true }).waitFor()
  await panel.getByLabel('Новый пароль', { exact: true }).fill('Test-only-password!')
  await panel.getByLabel('Повторите пароль', { exact: true }).fill('Mismatch-test-password!')
  await panel.getByRole('button', { name: 'Добавить вход по email', exact: true }).click()
  await panel.getByRole('alert').filter({ hasText: 'Пароли не совпадают.' }).waitFor()
  assert.equal(await panel.getByLabel('Новый пароль', { exact: true }).inputValue(), '', 'Passwords cleared after error')
  await panel.locator('summary').click()
  await panel.getByRole('button', { name: 'GitHub', exact: true }).click()
  await panel.getByText(/Вход подтверждён/).waitFor()
  await panel.getByLabel('Новый пароль', { exact: true }).fill('Test-only-password!')
  await panel.getByLabel('Повторите пароль', { exact: true }).fill('Test-only-password!')
  await panel.getByRole('button', { name: 'Добавить вход по email', exact: true }).click()
  await panel.getByText('Вход по email включён', { exact: true }).waitFor()
  assert.equal(await panel.locator('input[type=password]').first().inputValue(), '')
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Email UI fits ${width}px`)
  }
  await page.screenshot({ path: 'tests/artifacts/email-account-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 1000 })
  await page.screenshot({ path: 'tests/artifacts/email-account-mobile.png', fullPage: true })
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: 'tests/artifacts/email-account-light.png', fullPage: true })
  await page.evaluate(() => { window.__wrongAccount = true; window.__accountSessionChanged() })
  await panel.getByRole('alert').filter({ hasText: 'Войдите именно' }).waitFor()
  assert.equal(await panel.locator('input').count(), 0, 'Session switch clears old account form')
  await page.evaluate(async () => {
    window.__unmountEmail(); document.getElementById('email-preview').remove()
    const { renderCloudRestorePreview } = await import('/tests/free-auth-preview.tsx')
    const host = document.createElement('main'); document.body.append(host); renderCloudRestorePreview(host)
  })
  await page.getByRole('button', { name: 'Увійти на новому пристрої', exact: true }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'GitHub', exact: true }).waitFor()
  for (const name of ['Facebook', 'Microsoft', 'X']) assert.equal(await dialog.getByRole('button', { name, exact: true }).count(), 0)
  assert.equal(await dialog.getByRole('button', { name: 'Discord', exact: true }).count(), 1)
  await dialog.getByRole('button', { name: 'Забули пароль?', exact: true }).click()
  await page.getByRole('dialog', { name: 'Відновлення доступу' }).waitFor()
  await page.getByRole('dialog').getByRole('button', { name: 'Скасувати', exact: true }).click()
  await page.getByRole('dialog', { name: 'Хмарний профіль Studelyx' }).waitFor()
  assert.equal(await page.evaluate(async () => (await import('/src/database/db.ts')).db.syncAccounts.count()), 0, 'UI does not create or reassign cloud profiles')
  assert.deepEqual(errors, [])
  console.log('PASS: reset cancel/busy/privacy, email verification/password states, errors, reauthentication, cleared secrets/session, cloud restore, 320/390/1440 layout. Mocked Auth; no external network.')
} finally { await context.close(); await browser.close() }
