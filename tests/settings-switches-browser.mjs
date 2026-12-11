import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
// Disposable browser storage, no authentication, messages or Windows setting changes.
await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
const page=await context.newPage(),errors=[]
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
const go=path=>page.evaluate(hash=>location.hash=hash,'#'+path)
const checkSwitches=async()=>{
 const metrics=await page.getByRole('switch').evaluateAll(nodes=>nodes.map(node=>{
  const style=getComputedStyle(node),knob=getComputedStyle(node,'::after')
  return {name:node.getAttribute('aria-label')||Array.from(node.labels||[]).map(label=>label.textContent).join(' ').trim(),width:style.width,height:style.height,opacity:style.opacity,pointerEvents:style.pointerEvents,position:style.position,knobWidth:knob.width,checked:node.checked,transform:knob.transform,disabled:node.matches(':disabled')}
 }))
 assert.ok(metrics.length,'Expected visible switches')
 for(const metric of metrics){
  assert.ok(metric.name,'Every switch needs a stable accessible name')
  assert.equal(metric.width,'42px',metric.name);assert.equal(metric.height,'24px',metric.name)
  assert.equal(metric.knobWidth,'18px',metric.name);assert.equal(metric.position,'relative',metric.name)
  assert.equal(metric.pointerEvents,'auto',metric.name)
  assert.equal(metric.opacity,metric.disabled?'0.45':'1',metric.name)
  assert.equal(metric.transform,metric.checked?'matrix(1, 0, 0, 1, 18, 0)':'matrix(1, 0, 0, 1, 0, 0)',metric.name)
 }
 assert.equal(await page.locator('.schedule-switch-track,.desktop-background-option > i,.privacy-options label > i,.lock-auto-unlock-option > i').count(),0,'No second decorative track')
}
try {
 await mkdir('tests/artifacts',{recursive:true})
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000})
 const uid=await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const id=await createUserProfile({name:'Switch QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
  const settings=await db.settings.where('userId').equals(id).first()
  await db.settings.update(settings.id,{fontFamily:'Inter',lessonNotifications:false,breakNotifications:false,homeworkNotifications:false,newsNotifications:false,interfaceSounds:false,notificationSound:false,lessonBellSound:false})
  await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id)
  return id
 })
 await go('/settings?section=schedule&scheduleSection=notifications')
 const quiet=page.getByRole('switch',{name:'Тихі години',exact:true})
 await quiet.waitFor();await checkSwitches()
 await quiet.focus();await page.keyboard.press('Space');assert.equal(await quiet.isChecked(),true)
 assert.equal(await quiet.evaluate(n=>getComputedStyle(n).outlineStyle),'solid')
 await page.getByLabel('Від',{exact:true}).fill('21:15');await page.getByLabel('До',{exact:true}).fill('07:30')
 await page.locator('.schedule-settings-embedded').getByRole('button',{name:'Зберегти',exact:true}).click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');const settings=await db.settings.where('userId').equals(uid).first();return settings.lessonSounds.quietHours&&settings.lessonSounds.quietStart==='21:15'},uid)
 await page.reload();await quiet.waitFor();assert.equal(await quiet.isChecked(),true);await checkSwitches()
 await page.screenshot({path:'tests/artifacts/switches-schedule-dark.png'})
 await go('/settings?section=schedule&scheduleSection=appearance')
 await page.getByRole('switch',{name:/Номер уроку/}).waitFor();await checkSwitches()
 await go('/settings?section=schedule&scheduleSection=clock')
 await page.getByRole('switch',{name:'Показувати секунди',exact:true}).waitFor();await checkSwitches()
 await go('/settings?section=notifications')
 const sound=page.getByRole('switch',{name:'Звук сповіщень',exact:true})
 await sound.waitFor();await checkSwitches();await sound.click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.settings.where('userId').equals(uid).first()).notificationSound===true},uid)
 await page.waitForFunction(()=>document.querySelector('[aria-label="Звук сповіщень"]').checked)
 await go('/settings?section=appearance');await page.locator('[data-setting=motion]').waitFor();await checkSwitches()
 await go('/settings?section=general');await page.locator('[data-desktop-option=startAtLogin]').waitFor();await checkSwitches()
 assert.equal(await page.locator('[data-desktop-option=startAtLogin]').getByRole('switch').isDisabled(),true)
 await go('/settings?section=security');await page.locator('.ghost-mode-fields').waitFor()
 await page.locator('.ghost-mode-heading button').click();await checkSwitches()
 await go('/settings?section=data');await page.locator('.import-sections').waitFor()
 assert.equal(await page.locator('.import-sections').getByRole('checkbox').count(),5,'Multi-selection must stay checkboxes')
 assert.equal(await page.locator('.import-sections').getByRole('switch').count(),0)
 // Native defaultChecked + name still participates in the real lesson form.
 await go('/schedule');await page.locator('.page-header').getByRole('button',{name:'Додати урок',exact:true}).click()
 const form=page.getByRole('dialog').locator('form')
 await form.getByRole('button',{name:/Додатково/}).click()
 const meal=form.locator('input[name=meal]')
 await meal.waitFor();assert.equal(await meal.getAttribute('role'),'switch');await checkSwitches()
 await meal.check();assert.equal(await form.evaluate(node=>new FormData(node).get('meal')),'on')
 await meal.press('Space');assert.equal(await form.evaluate(node=>new FormData(node).has('meal')),false)
 await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'})
 // Privacy switches used to be hidden inputs with pointer-events:none.
 await go('/teachers');await page.locator('.teachers-toolbar').waitFor();await page.locator('.page-header').getByRole('button',{name:/Додати/}).click()
 const privacy=page.getByRole('dialog').locator('.privacy-options')
 await privacy.waitFor();await checkSwitches()
 const surname=privacy.getByRole('switch',{name:'Приховати прізвище',exact:true})
 await surname.click();assert.equal(await surname.isChecked(),true)
 await privacy.getByText('Приховати прізвище',{exact:true}).click();assert.equal(await surname.isChecked(),false)
 await surname.focus();await surname.press('Space');assert.equal(await surname.isChecked(),true)
 await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'})
 await go('/settings?section=schedule&scheduleSection=notifications');await quiet.waitFor()
 await page.setViewportSize({width:600,height:850});await checkSwitches()
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No narrow layout overflow')
 await page.screenshot({path:'tests/artifacts/switches-schedule-narrow.png'})
 await page.evaluate(()=>document.documentElement.dataset.theme='light');await checkSwitches()
 await page.screenshot({path:'tests/artifacts/switches-schedule-light.png'})
 await page.emulateMedia({forcedColors:'active'});await checkSwitches()
 assert.equal(await quiet.evaluate(n=>getComputedStyle(n).forcedColorAdjust),'none')
 assert.deepEqual(errors,[])
 console.log('PASS: unified switches, labels, keyboard, disabled controls, FormData, persistence, selection checkboxes, responsive and forced-color styles')
} finally {await browser.close()}
