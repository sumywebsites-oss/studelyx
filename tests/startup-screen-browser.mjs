import assert from 'node:assert/strict'
import {mkdir, readFile} from 'node:fs/promises'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const origin = process.env.STUDY_TEST_URL || 'http://127.0.0.1:5197'
const browser = await chromium.launch({headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context = await browser.newContext({viewport: {width: 1440, height: 950}, reducedMotion: 'reduce'})
await context.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())
let releaseInterface
const interfaceGate = new Promise(resolve => {releaseInterface = resolve})
await context.route('**/src/routes/DesktopRoutes.tsx*', async route => {await interfaceGate;await route.continue()})
await context.route('**/src/database/db.ts*', async route => {
  const response = await route.fetch(), source = await response.text(), anchor = 'async function seedDatabase() {'
  assert.ok(source.includes(anchor), 'gating the real seed function, not replacing the app')
  await route.fulfill({response, body: source.replace(anchor, anchor + `
    await window.__qaSeedGate;
    if (sessionStorage.getItem('qa-boot-fail')) throw new Error('QA startup failure');
  `)})
})
await context.addInitScript(() => {
  window.__qaSeedGate = sessionStorage.getItem('qa-boot-ready') ? Promise.resolve() : new Promise(resolve => {window.__qaReleaseSeed = resolve})
  if (!localStorage.getItem('study8-app')) localStorage.setItem('study8-app', JSON.stringify({version: 2, state: {language: 'ru', theme: 'dark'}}))
})
const page = await context.newPage(), errors = []
page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.dismiss()); page.setDefaultTimeout(30000)
const step = key => page.locator(`.startup-progress [data-stage="${key}"]`)
try {
  await mkdir('tests/artifacts', {recursive: true})
  await page.clock.install()
  await page.goto(origin, {waitUntil: 'domcontentloaded', timeout: 90000})
  await page.locator('.startup-screen').waitFor()
  assert.equal(await step('data').getAttribute('data-state'), 'loading')
  assert.equal(await step('interface').getAttribute('data-state'), 'loading')
  assert.equal(await step('profile').getAttribute('data-state'), 'waiting')
  assert.equal(await page.locator('[role=progressbar]').count(), 0, 'no invented percentage')
  await page.locator('.startup-logo-mount img').evaluate(img => img.decode())
  assert.ok(await page.locator('.startup-screen').evaluate(n => [...n.querySelectorAll('*')].every(el => getComputedStyle(el).animationName === 'none')), 'system reduced motion disables decoration')
  await page.screenshot({path: 'tests/artifacts/startup-dark.png'})
  await page.evaluate(() => window.__qaReleaseSeed())
  await page.waitForFunction(() => document.querySelector('[data-stage=data]')?.dataset.state === 'done')
  assert.equal(await step('interface').getAttribute('data-state'), 'loading')
  await page.getByRole('status').filter({hasText: 'Собираем учебное пространство'}).waitFor()
  await page.clock.fastForward(13000)
  await page.locator('.startup-delay button').waitFor()
  assert.equal(await step('interface').getAttribute('data-state'), 'loading', 'elapsed time never completes a stage')
  await page.evaluate(async () => {const {useAppStore} = await import('/src/store/useAppStore.ts');await useAppStore.getState().setTheme('light')})
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  await page.waitForFunction(() => {
    const probe = document.createElement('div'); probe.style.background = 'var(--bg)'; document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor; probe.remove();
    return getComputedStyle(document.querySelector('.startup-screen')).backgroundColor === color;
  })
  await page.screenshot({path: 'tests/artifacts/startup-light.png'})
  await page.setViewportSize({width: 360, height: 740})
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'narrow startup has no overflow')
  await page.screenshot({path: 'tests/artifacts/startup-mobile.png'})
  await page.emulateMedia({reducedMotion: 'no-preference'})
  assert.notEqual(await page.locator('.startup-track > i').evaluate(n => getComputedStyle(n).animationName), 'none')
  await page.evaluate(() => document.documentElement.dataset.reduceMotion = 'true')
  assert.equal(await page.locator('.startup-track > i').evaluate(n => getComputedStyle(n).animationName), 'none', 'app reduction also works')
  await page.emulateMedia({reducedMotion: 'reduce'})
  releaseInterface()
  await page.locator('.onboarding-page').waitFor()
  assert.equal(await page.locator('.startup-screen').count(), 0, 'completion immediately opens the app')
  const uid = await page.evaluate(async () => {
    const {createUserProfile} = await import('/src/services/setup.ts'), {useAppStore} = await import('/src/store/useAppStore.ts')
    const uid = await createUserProfile({name: 'Startup QA', language: 'ru', theme: 'dark', grade: 8, includeBooks: false, includeSources: false})
    await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
    sessionStorage.setItem('qa-boot-ready', '1');sessionStorage.setItem('qa-boot-fail', '1')
    return uid
  })
  await page.setViewportSize({width: 1440, height: 950})
  await page.reload({waitUntil: 'domcontentloaded'})
  await page.locator('.startup-error').waitFor()
  await page.getByText('Технические подробности', {exact: true}).click()
  await page.locator('.startup-error pre').getByText('QA startup failure', {exact: true}).waitFor()
  const download = page.waitForEvent('download')
  await page.getByRole('button', {name: 'Сохранить диагностику', exact: true}).click()
  assert.ok(JSON.parse(await readFile(await (await download).path(), 'utf8')).some(row => row.message.includes('QA startup failure')))
  await page.getByText('Дополнительное восстановление', {exact: true}).click()
  await page.getByRole('button', {name: 'Сбросить локальные данные', exact: true}).click()
  assert.equal(await page.evaluate(async uid => {const {db} = await import('/src/database/db.ts');return !!await db.users.get(uid)}, uid), true, 'cancelled reset leaves the profile untouched')
  await page.screenshot({path: 'tests/artifacts/startup-error.png'})
  await page.evaluate(() => sessionStorage.removeItem('qa-boot-fail'))
  await page.getByRole('button', {name: 'Попробовать снова', exact: true}).click()
  await page.locator('.top-search').waitFor()
  assert.equal(await page.evaluate(async () => {const {useAppStore} = await import('/src/store/useAppStore.ts');return useAppStore.getState().userId}), uid, 'default profile still resolves')
  await page.evaluate(async () => {const {useAppStore} = await import('/src/store/useAppStore.ts');useAppStore.getState().setProfileLaunchMode('ask')})
  await page.reload({waitUntil: 'domcontentloaded'})
  await page.locator('.profile-select-page').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS startup: real gated stages, no timer progress/delay, themes, mobile, system/app reduced motion, error/logs, cancelled reset, retry, default profile and profile chooser')
} finally {releaseInterface();await browser.close()}
