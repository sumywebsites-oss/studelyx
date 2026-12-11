import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const origin = process.env.STUDY_TEST_URL || 'http://127.0.0.1:5198'
const browser = await chromium.launch({ headless:true, executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH, args:['--mute-audio'] })
const context = await browser.newContext({ viewport:{width:1380,height:1050}, reducedMotion:'reduce' })
await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
const page = await context.newPage(), errors = []
page.on('pageerror', error => errors.push(error.message)); page.setDefaultTimeout(25000)
const goto = async route => page.evaluate(route => { location.hash = '#' + route }, route)
const settingsRoute = '/settings?section=schedule&scheduleSection=auto-open'
let uid
const prefs = () => page.evaluate(async uid => (await import('/src/services/lessonAutoOpen.ts')).readAutoOpenSettings(uid), uid)
const setting = page.locator('.lesson-auto-open-settings')
const enable = setting.getByRole('switch',{name:'Автоматизация включена',exact:true})
const dialog = page.getByRole('dialog',{name:'Автоматизация уроков · предупреждение'})
const accept = async remember => {
  await dialog.getByRole('checkbox',{name:'Принимаю риски автоматизации'}).check()
  if(remember) await dialog.getByRole('checkbox',{name:'Больше не показывать',exact:true}).check()
  await dialog.getByRole('button',{name:'Подтвердить и включить',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
}
try {
  await mkdir('tests/artifacts',{recursive:true})
  await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000}); await page.locator('.onboarding-page').waitFor()
  uid = await page.evaluate(async () => {
    const {createUserProfile} = await import('/src/services/setup.ts'), {db} = await import('/src/database/db.ts'), {useAppStore} = await import('/src/store/useAppStore.ts')
    const uid=await createUserProfile({name:'Quick actions QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false})
    await db.settings.update('settings-'+uid,{interfaceSounds:false,seasonalEffects:false,lessonNotifications:false,homeworkNotifications:false})
    useAppStore.getState().setDefaultUserId(uid);await useAppStore.getState().selectUser(uid);return uid
  })
  await page.locator('.dashboard-page:not(.dashboard-embedded-preview)').waitFor();await goto(settingsRoute);await enable.waitFor()
  assert.equal((await prefs()).enabled,false);await enable.click();await dialog.waitFor()
  assert.equal(await dialog.getByRole('button',{name:'Подтвердить и включить'}).isDisabled(),true)
  assert.equal(await dialog.getByRole('checkbox',{name:'Больше не показывать',exact:true}).isDisabled(),true)
  await dialog.screenshot({path:'tests/artifacts/automation-risk-dialog.png'})
  await page.setViewportSize({width:390,height:844});await dialog.screenshot({path:'tests/artifacts/automation-risk-dialog-mobile.png'})
  assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal((await prefs()).enabled,false);assert.equal((await prefs()).riskAcknowledgement,undefined)
  await page.setViewportSize({width:1380,height:1050});await enable.click();await accept(false)
  assert.equal((await prefs()).enabled,true);assert.equal((await prefs()).riskNoticeHidden,false)
  await enable.click();await enable.click();await dialog.waitFor();await accept(true)
  assert.equal((await prefs()).riskNoticeHidden,true)
  await page.reload();await enable.waitFor();assert.equal(await enable.isChecked(),true)
  await enable.click();await enable.click();assert.equal(await enable.isChecked(),true);assert.equal(await dialog.count(),0)
  await setting.getByRole('button',{name:'Прочитать предупреждение'}).click();await dialog.getByRole('button',{name:'Отмена',exact:true}).click();assert.equal((await prefs()).riskNoticeHidden,true)
  await setting.getByRole('button',{name:'Снова показывать'}).click();assert.equal((await prefs()).riskNoticeHidden,false)
  await setting.getByRole('button',{name:'Отозвать согласие'}).click();assert.equal((await prefs()).riskAcknowledgement,undefined);assert.equal((await prefs()).enabled,false)
  await enable.click();await accept(true);assert.equal((await prefs()).riskNoticeHidden,true)
  // Another profile cannot inherit consent or the no-repeat preference.
  const second = await page.evaluate(async () => {
    const {createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
    const id=await createUserProfile({name:'Second quick actions QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(id);return id
  })
  await goto(settingsRoute);await enable.waitFor();await enable.click();await dialog.waitFor();assert.equal(await dialog.getByRole('checkbox',{name:'Принимаю риски автоматизации'}).isChecked(),false);await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(async id=>(await import('/src/services/lessonAutoOpen.ts')).readAutoOpenSettings(id).riskNoticeHidden,second),false)
  await page.evaluate(async id=>(await import('/src/store/useAppStore.ts')).useAppStore.getState().selectUser(id),uid)
  await goto('/homework/focus');await page.locator('.focus-start-page').waitFor();await page.getByText('Нет незавершённых заданий. Добавь задание в разделе ДЗ, затем вернись сюда.').waitFor()
  await page.screenshot({path:'tests/artifacts/quick-actions-focus-empty.png'})
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'tests/artifacts/quick-actions-focus-empty-mobile.png'})
  assert.equal(await page.locator('.focus-start-page').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
  await page.setViewportSize({width:1380,height:1050})
  assert.equal(await page.evaluate(async()=> (await import('/src/database/db.ts')).db.focusSessions.count()),0)
  await page.evaluate(async userId=>{const {db}=await import('/src/database/db.ts');await db.homework.add({id:'quick-task',userId,subjectId:'algebra',title:'Задание для фокуса',description:'QA',status:'pending',assignedDate:'2026-10-13',dueDate:'2026-10-20',attachments:[],links:[]})},uid)
  await page.getByRole('button',{name:'Собрать очередь · 1',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Начать выполнение',exact:true}).click();await page.locator('.focus-page[data-phase=working]').waitFor()
  const sessionId=await page.evaluate(async()=> (await (await import('/src/database/db.ts')).db.focusSessions.toArray())[0].id)
  await page.getByRole('button',{name:'Перерыв',exact:true}).click();await page.locator('.focus-page[data-phase=break]').waitFor()
  await goto('/statistics');await page.getByRole('heading',{name:'Расширенная статистика',exact:true}).waitFor()
  await goto('/homework/focus');await page.locator('.focus-page[data-phase=break]').waitFor()
  assert.deepEqual(await page.evaluate(async()=> (await (await import('/src/database/db.ts')).db.focusSessions.toArray()).map(s=>s.id)),[sessionId])
  await page.screenshot({path:'tests/artifacts/quick-actions-focus.png'})
  assert.deepEqual(errors,[])
  console.log('PASS quick-action routes, empty/new/existing Focus without duplicate sessions or automatic resume; modal consent, Escape/cancel, opt-in remember/reload/reset/revoke/profile isolation; desktop and mobile layout. No real lesson joined.')
} catch(error) { await page.screenshot({path:'tests/artifacts/quick-actions-failure.png'});console.error(errors);throw error }
finally { await context.close();await browser.close() }
