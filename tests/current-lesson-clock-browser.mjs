import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5173'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--mute-audio']})
const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'Europe/Kyiv',reducedMotion:'no-preference'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
const fixed=async time=>{await page.clock.setFixedTime(new Date('2026-09-28T'+time+'Z'));await page.evaluate(()=>window.dispatchEvent(new Event('studelyx:background-tick')))}
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-09-28T05:29:58Z'))
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{
   const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{generatePeriods}=await import('/src/services/scheduleModel.ts')
   const uid=await createUserProfile({name:'Large clock QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(uid)
   const settings=await db.settings.get('settings-'+uid),bells=generatePeriods(uid,settings.activeBellScheduleId,'08:30',2,45,[10,0])
   await db.bellPeriods.where('userId').equals(uid).delete();await db.bellPeriods.bulkAdd(bells)
   await db.scheduleLessons.where('userId').equals(uid).delete();await db.scheduleLessons.bulkAdd(bells.map((bell,i)=>({id:'clock-lesson-'+i,userId:uid,scheduleId:'main-'+uid,dayOfWeek:1,lessonNumber:i+1,subjectId:'algebra',teacher:'Учитель с длинным именем и фамилией',classroom:'',online:false,onlineUrl:'',isActive:true,bellPeriodId:bell.id,color:'#729fe1'})))
   await db.subjects.update('algebra',{nameRu:'Всемирная история'});await db.settings.update(settings.id,{interfaceSounds:false,seasonalEffects:false,lessonBellSound:false,lessonBellAnimation:true,reducedMotion:false});return uid
 })
 const card=page.locator('.current-card'),bell=card.getByRole('button',{name:'Изменить время урока',exact:true})
 await bell.waitFor();assert.equal(await bell.locator('svg.lucide-bell').count(),1);assert.equal(await bell.locator('svg.lucide-timer').count(),0)
 await fixed('05:29:59');await page.waitForFunction(()=>document.querySelector('.current-card [role=timer] strong')?.textContent==='00:01')
 await fixed('05:30:00');await card.locator('.lesson-bell-message').filter({hasText:'Урок начался'}).waitFor();await bell.locator('.lesson-bell-ringing').waitFor()
 assert.equal(await bell.locator('svg').evaluate(e=>getComputedStyle(e).animationName),'lesson-bell')
 const large=await card.locator('.lesson-clock').boundingBox(),progress=await card.getByRole('progressbar').boundingBox(),body=await card.locator('.current-body').boundingBox()
 assert.ok(Math.abs(large.width-body.width)<2,'Offline lesson timer fills the row');assert.ok(progress.height>=8);assert.ok(Math.abs(progress.width-large.width)<2)
 assert.ok(await card.getByRole('timer').locator('strong').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=33)
 await fixed('05:40:32');await page.waitForFunction(()=>document.querySelector('.current-card [role=timer] strong')?.textContent==='34:28');assert.equal(await card.getByRole('progressbar').getAttribute('aria-valuenow'),'23')
 await card.locator('.lesson-bell-message').waitFor({state:'hidden',timeout:6000})
 await card.screenshot({path:'tests/artifacts/lesson-large-clock-bell.png'})
 await bell.click();await card.locator('.lesson-timing-form').waitFor();await card.getByRole('button',{name:'+5 хв',exact:true}).click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleExceptions.where('userId').equals(uid).first())?.endTime==='09:20'},uid)
 await card.getByRole('button',{name:'Повернути план',exact:true}).click();await card.getByRole('status').filter({hasText:'План відновлено'}).waitFor();await bell.click()
 // Join-enabled lessons retain their compact timer and device preparation flow.
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');await db.scheduleLessons.update('clock-lesson-0',{online:true,onlineUrl:'https://example.invalid/lesson'})})
 await card.getByRole('button',{name:'Присоединиться',exact:true}).waitFor();assert.equal(await card.evaluate(e=>e.classList.contains('current-card--timer-focus')),false)
 assert.ok((await card.locator('.lesson-clock').boundingBox()).width<large.width)
 await card.getByRole('button',{name:'Присоединиться',exact:true}).click();await page.getByRole('dialog',{name:'Подключение к уроку'}).waitFor();await page.keyboard.press('Escape')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');await db.scheduleLessons.update('clock-lesson-0',{online:false,onlineUrl:''})})
 await page.waitForFunction(()=>document.querySelector('.current-card')?.classList.contains('current-card--timer-focus'))
 for(const width of [1050,720,390]){await page.setViewportSize({width,height:900});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1);const b=await card.locator('.current-body').boundingBox(),p=await card.getByRole('progressbar').boundingBox();assert.ok(Math.abs(b.width-p.width)<2);assert.equal(await card.evaluate(e=>e.scrollWidth>e.clientWidth+1),false)}
 await card.screenshot({path:'tests/artifacts/lesson-large-clock-mobile.png'})
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{lessonTimerMode:'both'})},uid)
 await page.waitForFunction(()=>document.querySelectorAll('.current-card [role=timer]').length===2);assert.equal(await card.evaluate(e=>e.scrollWidth>e.clientWidth+1),false)
 await page.setViewportSize({width:1440,height:1000});await card.evaluate(e=>e.style.width='280px');assert.equal(await card.locator('.lesson-clock').evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'Small custom card fits both clocks');await card.evaluate(e=>e.style.removeProperty('width'))
 await fixed('06:14:59');await page.waitForFunction(()=>document.querySelector('.current-card .countdown strong')?.textContent==='44:59')
 await fixed('06:15:00');await card.locator('.lesson-bell-message').filter({hasText:'Перемена'}).waitFor();await bell.locator('.lesson-bell-ringing').waitFor()
 await bell.locator('.lesson-bell-ringing').waitFor({state:'hidden',timeout:6000});assert.equal(await bell.locator('svg.lucide-bell').count(),1,'Bell remains after the signal expires')
 await page.emulateMedia({reducedMotion:'reduce'});await bell.hover();assert.equal(await bell.locator('svg').evaluate(e=>getComputedStyle(e).animationName),'none')
 await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{lessonBellAnimation:false})},uid)
 await page.waitForFunction(()=>document.querySelector('.current-lesson-bell')?.dataset.bellMotion==='false');await bell.hover();assert.equal(await bell.locator('svg').evaluate(e=>getComputedStyle(e).animationName),'none')
 await fixed('06:24:59');await page.waitForFunction(()=>document.querySelector('.current-card [role=timer] strong')?.textContent==='00:01');await fixed('06:25:00');await page.waitForFunction(()=>document.querySelector('.current-card')?.classList.contains('state-lesson'));assert.equal(await card.locator('.lesson-bell-message').count(),0)
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{showCountdown:false})},uid);await page.waitForFunction(()=>!document.querySelector('.current-card [role=timer]'));assert.equal(await bell.count(),1)
 assert.deepEqual(errors,[]);console.log('PASS: large offline timer and 8px progress, permanent animated bell, real start/end transitions, timing edits, online preparation preserved, narrow/both clocks, reduced motion/animation off and countdown off')
}catch(e){await page.screenshot({path:'tests/artifacts/lesson-large-clock-failure.png'});console.error(errors);throw e}finally{await context.close();await browser.close()}
