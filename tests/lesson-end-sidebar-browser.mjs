import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5173'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}),context=await browser.newContext({viewport:{width:1366,height:768},timezoneId:'Europe/Kyiv',reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
// No actual OS notifications or user profile changes: intercept delivery in this isolated browser.
await context.addInitScript(()=>{window.__notices=[];window.Notification=class {static permission='granted';constructor(title,options){window.__notices.push({title,...options})}close(){}}})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
const go=path=>page.evaluate(path=>location.hash='#'+path,path)
const run=()=>page.evaluate(async()=>{const{runLocalNotifications}=await import('/src/services/notifications.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');await Promise.all([runLocalNotifications(useAppStore.getState().userId,'ru'),runLocalNotifications(useAppStore.getState().userId,'ru')])})
const notices=()=>page.evaluate(()=>window.__notices.filter(n=>n.title.startsWith('До конца')))
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-09-28T05:54:00Z'))
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{createTestProfile}=await import('/src/services/testProfile.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const owner=await createUserProfile({name:'End reminders QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(owner);const uid=await createTestProfile(owner,'ru');await useAppStore.getState().selectUser(uid);return uid})
 await go('/settings?section=schedule&scheduleSection=notifications');const prefs=page.locator('.lesson-end-reminders');await prefs.waitFor()
 assert.equal(await prefs.getByRole('button',{pressed:true}).count(),0)
 for(const n of [20,10,5])await prefs.getByRole('button',{name:`${n} мин`,exact:true}).click()
 await prefs.getByRole('textbox').fill('7');await prefs.getByRole('button',{name:'Добавить',exact:true}).click();await prefs.getByRole('button',{name:'7 мин',exact:true}).click()
 await prefs.getByRole('textbox').fill('0');await prefs.getByRole('button',{name:'Добавить',exact:true}).click();await prefs.getByRole('alert').waitFor();await prefs.getByRole('textbox').fill('')
 await page.locator('.schedule-settings-footer').getByRole('button',{name:/Зберегти/}).click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return JSON.stringify((await db.settings.where('userId').equals(uid).first()).lessonEndReminderMinutes)==='[20,10,5]'},uid)
 await prefs.screenshot({path:'tests/artifacts/lesson-end-reminder-settings.png'})
 for(const time of ['05:55:00','06:05:00','06:10:00']){await page.clock.setFixedTime(new Date(`2026-09-28T${time}Z`));await run();await run()}
 assert.deepEqual((await notices()).map(n=>n.title),['До конца урока — 20 мин','До конца урока — 10 мин','До конца урока — 5 мин'])
 await page.reload({waitUntil:'domcontentloaded'});await page.getByText('Кто сегодня учится?',{exact:true}).waitFor();await page.evaluate(async uid=>{const{useAppStore}=await import('/src/store/useAppStore.ts');await useAppStore.getState().selectUser(uid)},uid);await go('/settings?section=schedule&scheduleSection=notifications');await prefs.waitFor();await run();assert.equal((await notices()).length,0,'Reload cannot replay an already delivered reminder')
 // The next 45-minute lesson ends at 10:10. Quiet mode records history without delivering.
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{lessonSounds:{start:'bell',end:'bell',break:'soft',volume:50,quiet:true,quietHours:false,quietStart:'22:00',quietEnd:'07:00'}})},uid)
 await page.clock.setFixedTime(new Date('2026-09-28T06:50:00Z'));await run();assert.equal((await notices()).length,0)
 const count=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return db.notificationHistory.where('userId').equals(uid).filter(n=>n.title.startsWith('До конца')).count()},uid);assert.equal(count,4)
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');const s=await db.settings.get('settings-'+uid);await db.settings.update(s.id,{lessonSounds:{...s.lessonSounds,quiet:false}});window.studyFlowDesktop={background:{notify:async n=>{window.__notices.push(n);return{shown:true}}}}},uid)
 await page.clock.setFixedTime(new Date('2026-09-28T07:00:00Z'));await run();await run();assert.equal((await notices()).length,1,'Desktop bridge receives one end reminder');await page.evaluate(()=>delete window.studyFlowDesktop)
 // The 5-minute reminder was due at 07:05. The shared scheduler deliberately
 // tolerates delays below 90s, so test expiry at that boundary, not at 45s.
 await page.clock.setFixedTime(new Date('2026-09-28T07:06:30Z'));await run();assert.equal((await notices()).length,1,'Expired reminders are not replayed after the 90-second delivery window')
 // Turn every interval off through the actual form, not by bypassing persistence.
 await go('/subjects');await page.locator('.subjects-page').waitFor();await go('/settings?section=schedule&scheduleSection=notifications');await prefs.waitFor()
 for(const n of [20,10,5])await prefs.getByRole('button',{name:`${n} мин`,exact:true}).click()
 await page.locator('.schedule-settings-footer').getByRole('button',{name:/Зберегти/}).click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return (await db.settings.get('settings-'+uid)).lessonEndReminderMinutes.length===0},uid)
 await page.clock.setFixedTime(new Date('2026-09-28T07:55:00Z'));await run();assert.equal((await notices()).length,1,'Disabling all intervals stops reminders without needing start/break notifications')
 await go('/subjects');const subject=page.locator('.subject-card-wrap').first();await subject.waitFor()
 const pencil=await subject.locator('.subject-edit').boundingBox(),trash=await subject.locator('.subject-remove').boundingBox();assert.ok(trash.x-pencil.x-pencil.width>=12);await subject.screenshot({path:'tests/artifacts/subject-action-spacing.png'})
 await page.locator('.sidebar-head-toggle').click();await page.locator('.sidebar-collapsed').waitFor()
 const rail=page.locator('#main-sidebar'),settings=rail.locator('a[href="#/settings"]'),profile=rail.locator('#sidebar-profile-toggle')
 const assertRail=async()=>{for(const control of [settings,profile]){const b=await control.boundingBox();assert.ok(b.y>=0&&b.y+b.height<=await page.evaluate(()=>innerHeight),'Settings and profile remain visible')}assert.equal(await rail.evaluate(e=>e.scrollWidth>e.clientWidth+1),false)}
 await assertRail();await rail.getByRole('link',{name:'Предметы',exact:true}).hover();await page.getByRole('tooltip').filter({hasText:'Предметы'}).waitFor()
 await profile.click();const menu=page.getByRole('dialog',{name:'Меню профиля'});await menu.waitFor();const m=await menu.boundingBox();assert.ok(m.width>=280);assert.ok(m.x>=0&&m.y>=0);assert.equal(await menu.locator('button').first().evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Shift+Tab');assert.equal(await menu.locator('button').last().evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Tab');assert.equal(await menu.locator('button').first().evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'})
 await page.mouse.move(600,60);await page.screenshot({path:'tests/artifacts/sidebar-compact-768.png'})
 await page.setViewportSize({width:1024,height:600});await assertRail();await page.screenshot({path:'tests/artifacts/sidebar-compact-600.png'})
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{sidebarAutoHide:true})},uid)
 await page.locator('.sidebar-auto-hide').waitFor();await page.mouse.move(500,200);await page.locator('.top-search').focus();await page.waitForFunction(()=>document.querySelector('#main-sidebar').getBoundingClientRect().right<=0)
 await page.locator('.sidebar-reveal-handle').hover();await rail.getByRole('link',{name:'Главная',exact:true}).click();await page.mouse.move(500,200);await page.waitForFunction(()=>document.querySelector('#main-sidebar').getBoundingClientRect().right<=0)
 await page.keyboard.press('Tab');await page.locator('.sidebar-reveal-handle').focus();await page.waitForFunction(()=>document.querySelector('#main-sidebar').getBoundingClientRect().left>=0)
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{sidebarAutoHide:false,sidebarPosition:'right'})},uid)
 await page.locator('.sidebar-position-right').waitFor();await assertRail();await profile.click();await menu.waitFor();const r=await menu.boundingBox();assert.ok(r.x>=0&&r.x+r.width<=1024);await page.keyboard.press('Escape')
 await page.setViewportSize({width:390,height:844});await go('/settings?section=schedule&scheduleSection=notifications');await prefs.waitFor();await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1);await prefs.screenshot({path:'tests/artifacts/lesson-end-reminders-mobile.png'})
 assert.deepEqual(errors,[]);console.log('PASS: selectable/custom end reminders, persistence, browser and desktop delivery, duplicate/sleep/quiet safeguards, subject action spacing, compact rail at 768/600px, hints, profile menu, autohide, right rail, mobile')
}catch(e){await page.screenshot({path:'tests/artifacts/lesson-end-sidebar-failure.png'});console.error(errors);throw e}finally{await context.close();await browser.close()}
