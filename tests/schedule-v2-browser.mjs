import { waitForData } from './browserWait.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
page.setDefaultNavigationTimeout(90000)
const origin=process.env.STUDY_TEST_URL
await mkdir('tests/artifacts',{recursive:true})
try{
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.clock.setFixedTime(new Date(2026,8,7,8,10))
 const uid=await page.evaluate(async()=>{
  const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{generatePeriods}=await import('/src/services/scheduleModel.ts')
  const id=await createUserProfile({name:'Schedule QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:false});await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id)
  const settings=await db.settings.where('userId').equals(id).first();const subjects=await db.subjects.toArray();const periods=generatePeriods(id,settings.activeBellScheduleId,'08:00',8,40,[10,10,20,10,10,10,0]);await db.bellPeriods.where('templateId').equals(settings.activeBellScheduleId).delete();await db.bellPeriods.bulkAdd(periods)
  await db.scheduleLessons.bulkAdd(Array.from({length:5},(_,day)=>Array.from({length:3},(_,n)=>({id:`qa-${day+1}-${n+1}`,userId:id,scheduleId:'main-'+id,dayOfWeek:day+1,lessonNumber:n+1,subjectId:subjects[n].id,teacher:'Тестовий учитель',classroom:'12',online:true,onlineUrl:'https://example.com/lesson',color:'#2695d8',note:'private note must not export',isActive:true,bellPeriodId:periods[n].id}))).flat())
  return id
 })
 await page.goto(origin+'/#/schedule');await page.locator('.schedule-workspace').waitFor()
 const view=name=>({click:async()=>{await page.locator('.schedule-workspace .schedule-picker-trigger').click();await page.getByRole('menuitemradio',{name,exact:true}).click()}})
 await view('Тиждень').click();await page.locator('[data-schedule-view="week"]').waitFor();assert.equal(await page.locator('.schedule-day-picker').count(),0)
 assert.equal(await page.locator('.schedule-day-sheet').count(),5);assert.equal(await page.locator('.schedule-row-actions').count(),0)
 const headers=await page.locator('.schedule-day-sheet > header').evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().top)));assert.equal(new Set(headers).size,1,'All weekdays stay in one row')
 await page.screenshot({path:'tests/artifacts/schedule-v2-week-clean.png',fullPage:true})
 await page.reload();await page.locator('[data-schedule-view="week"]').waitFor()
 await page.locator('[data-lesson-id="qa-1-1"] .schedule-pencil').click();await page.getByRole('dialog').waitFor();await page.getByRole('dialog').locator('input[name="classroom"]').fill('42');await page.getByRole('dialog').getByRole('button',{name:'Зберегти',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'})
 assert.equal(await page.evaluate(async()=>{const {db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('qa-1-1')).classroom}),'42')
 await page.getByRole('button',{name:'Скасувати',exact:true}).click();await waitForData(page, async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('qa-1-1')).classroom==='12'})
 await page.getByRole('button',{name:'Повторити',exact:true}).click();await waitForData(page, async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('qa-1-1')).classroom==='42'})
 // Cross-day drop is insertion, not a silent overwrite.
 await page.locator('[data-lesson-id="qa-1-1"]').dragTo(page.locator('[data-lesson-id="qa-2-1"]'))
 await waitForData(page, async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('qa-1-1')).dayOfWeek===2})
 const moved=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return await db.scheduleLessons.where('userId').equals(uid).toArray()},uid);assert.equal(moved.length,15);assert.equal(moved.find(l=>l.id==='qa-2-1').lessonNumber,2)
 await page.getByRole('button',{name:'Скасувати',exact:true}).click();await waitForData(page, async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('qa-1-1')).dayOfWeek===1})
 await view('Таблиця').click();await page.locator('.schedule-week-table').waitFor();assert.equal(await page.locator('.schedule-day-picker').count(),0)
 await page.screenshot({path:'tests/artifacts/schedule-v2-table.png',fullPage:true})
 await view('Шкала часу').click();await page.locator('.schedule-now-line').waitFor()
 await view('День').click();await page.locator('.schedule-day-picker button').first().click()
 await page.locator('[data-lesson-id="qa-1-1"] .schedule-lesson-info h3').click();await page.getByRole('dialog').getByRole('heading',{name:/Матеріали до уроку/}).waitFor();await page.keyboard.press('Escape')
 await page.getByRole('button',{name:'Імпорт / експорт',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Серверні коди',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Підготувати копію для коду'}).click();await page.locator('.schedule-share-preview').waitFor();assert.equal(await page.getByRole('dialog').getByRole('button',{name:'Опублікувати копію на 30 днів'}).count(),1);await page.keyboard.press('Escape')
 // Round-trip and history all operate on synthetic IndexedDB only.
 const roundtrip=await page.evaluate(async uid=>{
   const{db}=await import('/src/database/db.ts'),{exportTimetable,importTimetable}=await import('/src/services/schedulePackages.ts'),{commitSchedule,scheduleDiff,replaySchedule}=await import('/src/services/scheduleHistory.ts'),{createUserProfile}=await import('/src/services/setup.ts')
   const pack=await exportTimetable(uid,{kind:'class',title:'QA class',teachers:true,rooms:true,links:false,calendar:true})
   if(JSON.stringify(pack).includes(uid)||JSON.stringify(pack).includes('private note'))throw Error('Private field exported')
   const newId=await createUserProfile({name:'QA Import',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
   await importTimetable(newId,pack,'replace');const imported=await db.scheduleLessons.where('userId').equals(newId).toArray(),bells=await db.bellPeriods.where('userId').equals(newId).toArray()
   if(imported.some(l=>!bells.some(p=>p.id===l.bellPeriodId)))throw Error('Unmapped bell')
   const before=JSON.stringify(imported);let rejected=false;try{await importTimetable(newId,pack,'merge')}catch{rejected=true}
   if(!rejected||JSON.stringify(await db.scheduleLessons.where('userId').equals(newId).toArray())!==before)throw Error('Unsafe conflicting merge')
   await replaySchedule(newId);if(await db.scheduleLessons.where('userId').equals(newId).count())throw Error('Import undo failed');await replaySchedule(newId,true)
   const row=await db.scheduleLessons.get('qa-1-1');await commitSchedule(uid,'QA conflict',scheduleDiff('scheduleLessons',[row],[{...row,classroom:'A'}]));await db.scheduleLessons.update(row.id,{classroom:'B'})
   let conflict=false;try{await replaySchedule(uid)}catch{conflict=true}if(!conflict||(await db.scheduleLessons.get(row.id)).classroom!=='B')throw Error('Undo overwrote external edit')
   const settings=await db.settings.where('userId').equals(uid).first();await commitSchedule(uid,'Settings',scheduleDiff('settings',[settings],[{...settings,showSaturday:true}]));await db.settings.update(settings.id,{theme:'light'});await replaySchedule(uid);const after=await db.settings.get(settings.id);if(after.theme!=='light'||after.showSaturday!==settings.showSaturday)throw Error('Undo damaged unrelated settings');await db.settings.update(settings.id,{theme:'dark'})
   return{count:imported.length,privateSafe:true,conflictSafe:true}
 },uid);assert.equal(roundtrip.count,15)
 await page.goto(origin+'/#/schedule?tab=bells');await page.locator('.schedule-bells-v2').waitFor()
 await page.getByRole('button',{name:'+ Шаблон',exact:true}).click();await page.locator('.schedule-bells-v2 select').nth(2).selectOption('short');await page.getByRole('button',{name:'Створити та застосувати'}).click()
 await waitForData(page, async uid=>{const{db}=await import('/src/database/db.ts');const s=await db.settings.where('userId').equals(uid).first();return(await db.bellSchedules.get(s.activeBellScheduleId))?.nameUk==='Скорочені уроки'},uid)
 await page.goto(origin+'/#/schedule?tab=calendar');await page.locator('.calendar-time-body').waitFor();await page.screenshot({path:'tests/artifacts/schedule-v2-calendar.png',fullPage:true})

 // Calendar entries are in the correct date/time column; long homework is only expanded on demand.
 await page.evaluate(async uid=>{const {db}=await import('/src/database/db.ts');const l=await db.scheduleLessons.get('qa-1-1');
 await db.homework.add({id:'qa-hw-long',userId:uid,subjectId:l.subjectId,assignedDate:'2026-09-07',dueDate:'2026-09-07',description:'Довге завдання '.repeat(100),status:'todo',attachments:[],personalNote:''});
 await db.schoolEvents.bulkAdd([{id:'qa-event-time',userId:uid,title:'Зустріч з учителем',startDate:'2026-09-07',endDate:'2026-09-07',startTime:'08:10',endTime:'08:50',type:'school',createdAt:new Date().toISOString()},{id:'qa-vacation',userId:uid,title:'Осінні канікули',startDate:'2026-09-09',endDate:'2026-09-11',type:'vacation',createdAt:new Date().toISOString()}]);},uid)
 await page.locator('.calendar-time-column[data-calendar-date="2026-09-07"] .is-event').waitFor()
 if(await page.locator('.achievement-toast-close').isVisible())await page.locator('.achievement-toast-close').click()
 assert.equal(await page.locator('.calendar-time-column[data-calendar-date="2026-09-09"] .is-lesson').count(),0)
 assert.ok(await page.locator('.calendar-time-column[data-calendar-date="2026-09-07"] .is-lesson').first().evaluate(n=>parseFloat(n.style.width.match(/[0-9.]+/)[0])<=50),'Overlapping lesson and event share the column')
 assert.equal(await page.locator('.schedule-calendar-agenda').count(),0)
 const hw=page.locator('.calendar-all-day-cell[data-calendar-date="2026-09-07"] .homework-chip');await hw.click();await page.getByRole('dialog').locator('.calendar-homework-text').waitFor();await page.keyboard.press('Escape')
 await page.locator('.calendar-time-column .is-lesson').first().click()
 assert.ok(await page.locator('.lesson-details-body').evaluate(n=>parseFloat(getComputedStyle(n).paddingLeft)>=16))
 await page.screenshot({path:'tests/artifacts/schedule-v2-lesson-dialog.png',fullPage:true});await page.keyboard.press('Escape')
 const calendarView=async name=>{await page.locator('.calendar-tools .schedule-picker-trigger').click();await page.getByRole('menuitemradio',{name,exact:true}).click()}
 await calendarView('Місяць');await page.locator('.calendar-month-grid').waitFor();assert.ok(await page.locator('.calendar-month-day[data-calendar-date="2026-09-07"] .lesson-chip').count()>0)
 await page.screenshot({path:'tests/artifacts/schedule-v2-calendar-month.png',fullPage:true})
 await calendarView('Тиждень');await page.screenshot({path:'tests/artifacts/schedule-v2-calendar.png',fullPage:true})
 // Section switching retains drafts; leaving the settings screen without saving does not write.
 await page.getByRole('button',{name:'Налаштування',exact:true}).click()
 const scheduleCategory=async name=>{await page.locator('.settings-navigation').getByRole('button',{name:'Розклад',exact:true}).click();await page.locator('.schedule-category-tiles').getByRole('button',{name}).click()}
 await scheduleCategory(/Дзвінки й нагадування/)
 const reminder=page.getByRole('switch',{name:/Перед початком уроку/});const oldReminder=await reminder.isChecked();await reminder.setChecked(!oldReminder)
 await scheduleCategory(/Картки й таймер/)
 await page.screenshot({path:'tests/artifacts/schedule-v2-settings.png',fullPage:true})
 await scheduleCategory(/Дзвінки й нагадування/);assert.equal(await reminder.isChecked(),!oldReminder)
 await page.locator('.settings-back').click()
 assert.equal(await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return !!(await db.settings.where('userId').equals(uid).first()).lessonNotifications},uid),oldReminder)

 // Enlarged interface: categories remain usable, saving is explicit.
 await page.evaluate(()=>document.documentElement.style.fontSize='20px')
 await page.setViewportSize({width:850,height:800})
 await page.goto(origin+'/#/settings?section=schedule&scheduleSection=general')
 await page.locator('.schedule-settings-embedded').getByLabel('Максимум уроків').fill('11')
 await scheduleCategory(/Харчування/)
 await page.getByRole('button',{name:'Додати харчування',exact:true}).click()
 await page.getByLabel('Назва харчування',{exact:true}).fill('Обід QA')
 await page.locator('.schedule-settings-embedded').getByRole('button',{name:'Зберегти',exact:true}).click()
 await waitForData(page, async uid=>{const{db}=await import('/src/database/db.ts');const s=await db.settings.where('userId').equals(uid).first();return s.schedulePreferences.maxLessons===11&&s.schedulePreferences.meals.some(m=>m.title==='Обід QA')},uid)
 await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'))
 await page.setViewportSize({width:1440,height:1000})
 await page.goto(origin+'/#/schedule?tab=calendar')
 // Escape closes only the top event editor; the management window stays open.
 await page.locator('.calendar-tools .schedule-actions-menu summary').click();await page.getByRole('button',{name:'Події та канікули',exact:true}).click()
 await page.getByRole('button',{name:'Додати подію',exact:true}).click();assert.equal(await page.getByRole('dialog').count(),2);await page.keyboard.press('Escape')
 await page.waitForFunction(()=>document.querySelectorAll('[role="dialog"]').length===1);assert.ok(await page.evaluate(()=>document.body.classList.contains('modal-open')));await page.keyboard.press('Escape')
 await page.setViewportSize({width:390,height:844});await calendarView('День')
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Calendar stays within mobile viewport')
 await page.screenshot({path:'tests/artifacts/schedule-v2-calendar-mobile.png',fullPage:true})
 await page.setViewportSize({width:1440,height:1000})
 await page.goto(origin+'/#/schedule');await view('Тиждень').click();await page.setViewportSize({width:390,height:844});await view('Компактно').click();await page.locator('[data-schedule-view="compact"]').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile no document overflow')
 await page.screenshot({path:'tests/artifacts/schedule-v2-mobile.png',fullPage:true});await page.setViewportSize({width:1440,height:1000});await page.locator('[data-schedule-view="week"]').waitFor()
 assert.deepEqual(errors,[]);console.log('PASS schedule browser: views, clean week, pencil, drag, undo/redo, details, privacy, round-trip, conflicts, bells, calendar, responsive preferences')
}catch(e){await page.screenshot({path:'tests/artifacts/schedule-v2-failure.png',fullPage:true}).catch(()=>{});console.error('Page errors',errors);throw e}finally{await browser.close()}
