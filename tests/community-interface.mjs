// Isolated browser context, synthetic local data, all non-local network blocked.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const context = await browser.newContext({ viewport: { width: 1366, height: 1000 }, reducedMotion: 'reduce' })
const origin = 'http://127.0.0.1:5187', page = await context.newPage(), errors = []
page.on('pageerror', error => errors.push(error.message))
await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
await context.route(origin + '/', route => route.fulfill({ contentType: 'text/html', body: `<html><head><link rel="stylesheet" href="/src/index.css"></head><body><div id="root"></div><script type="module">
import RefreshRuntime from '/@react-refresh'; RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$=()=>{}; window.$RefreshSig$=()=>(type)=>type; window.__vite_plugin_react_preamble_installed__=true;
window.__communityUi={createCount:0,publishCount:0,failName:true,selected:null}; document.documentElement.dataset.theme='dark';
const {renderCommunityPreview}=await import('/tests/community-preview.tsx'); renderCommunityPreview(document.getElementById('root'),id=>{window.__communityUi.selected=id});
</script></body></html>` }))
async function stub(path, contents) {
  await context.route(origin + path + '*', route => route.request().url().includes('fixture-original') ? route.continue() : route.fulfill({ contentType: 'application/javascript', body: `export * from '${path}?fixture-original';\n${contents}` }))
}
await stub('/src/services/accountAuth.ts', `export const signInWithAccountProvider=async()=>({account:{id:'fixture-cloud',name:'Тестовий профіль',email:'fixture@example.test'},profiles:[]})`)
await stub('/src/services/sync.ts', `export const linkReadyAccountToProfile=async()=>{};`)
await stub('/src/services/socialBackend.ts', `export const socialUsernameCall=async()=>({username:'community_fixture_ok'});`)
await stub('/src/services/setup.ts', `import {createUserProfile as originalCreate} from '/src/services/setup.ts?fixture-original'; export const createUserProfile=async data=>{window.__communityUi.createCount++;return originalCreate({...data,includeBooks:false,includeSources:false})}`)
await stub('/src/services/userDirectory.ts', `
export const assertUsernameAvailable=async name=>{if(window.__communityUi.failName)throw Object.assign(new Error('Соціальний сервіс недоступний — це не означає, що ім’я зайняте.'),{code:'unavailable'});return name};
export const publishLocalProfile=async data=>{window.__communityUi.publishCount++;window.__communityUi.profileId=data.id;if(window.__communityUi.publishCount===1)throw new Error('Тест: сервер тимчасово недоступний. Повторіть збереження.');return data};`)
try {
  await page.goto(origin); await page.locator('.onboarding-step-0').waitFor({ timeout: 30000 })
  await page.getByLabel('Я ознайомився з розділом «Приватність і правила спільноти»').check()
  await page.getByRole('button', { name: 'GitHub', exact: true }).click()
  await page.locator('input[name="profile-username"]').fill('community_fixture')
  await page.getByText('Соціальний сервіс недоступний — це не означає, що ім’я зайняте.').waitFor()
  assert.equal(await page.locator('.onboarding-username-input.status-taken').count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Продовжити', exact: true }).isDisabled(), true)
  await page.evaluate(() => { window.__communityUi.failName = false })
  await page.locator('input[name="profile-username"]').fill('community_fixture_ok')
  await page.getByText('Ім’я вільне', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Продовжити', exact: true }).click()
  await page.locator('.onboarding-step-2').waitFor()
  await page.getByRole('button', { name: 'Продовжити', exact: true }).click()
  await page.locator('.onboarding-step-3').waitFor()
  await page.getByRole('button', { name: 'Створити мій Studelyx', exact: true }).click()
  await page.getByRole('alert').waitFor()
  assert.equal(await page.evaluate(() => window.__communityUi.createCount), 1)
  assert.equal(await page.getByRole('button', { name: 'Назад', exact: true }).isDisabled(), true)
  await mkdir('tests/artifacts', { recursive: true })
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.onboarding-card')).transform === 'none')
  await page.screenshot({ path: 'tests/artifacts/community-retry-desktop.png', fullPage: true })
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    for (const selector of ['.onboarding-card h1', '.onboarding-card [role="alert"]', '.onboarding-actions']) {
      const box = await page.locator(selector).boundingBox()
      assert(box && box.x >= 0 && box.x + box.width <= width, 'Visible content: ' + JSON.stringify({ width, selector, box }))
    }
  }
  await page.screenshot({ path: 'tests/artifacts/community-retry-mobile.png', fullPage: true })
  await page.getByRole('button', { name: 'Створити мій Studelyx', exact: true }).click()
  await page.waitForFunction(() => !!window.__communityUi.selected)
  const state = await page.evaluate(() => window.__communityUi)
  assert.equal(state.createCount, 1); assert.equal(state.publishCount, 2); assert.equal(state.selected, state.profileId)
  assert.equal(await page.evaluate(async () => (await import('/src/database/db.ts')).db.users.count()), 1)
  assert.deepEqual(errors, [])
  console.log('PASS: real onboarding UI: outage not labelled taken, available username advances, last-step error is visible, retry reuses one local profile, desktop/390/320px fit. OAuth and publishing mocked; all external network blocked.')
} catch (error) { console.error('Isolated UI errors:', errors); throw error }
finally { await context.close(); await browser.close() }
