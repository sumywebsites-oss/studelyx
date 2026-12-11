import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--mute-audio']})
const context=await browser.newContext({viewport:{width:1360,height:1000},timezoneId:'Europe/Kyiv',reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
await context.addInitScript(()=>{
 window.__notices={calls:[],fail:true,listeners:[],state:{runInBackground:true,hidden:false,profileReady:true,paused:false,pausedUntil:0,language:'ru',syncStatus:{phase:'idle',message:'',at:0}}}
 const n=window.__notices
 window.studyFlowDesktop={isDesktop:true,background:{getState:async()=>n.state,update:async()=>n.state,setContext:async()=>n.state,setTrayTheme:async()=>{},onAction:()=>()=>{},onTick:()=>()=>{},onState:fn=>{n.listeners.push(fn);return()=>{n.listeners=n.listeners.filter(f=>f!==fn)}},notify:async value=>{n.calls.push(value);return n.fail?{shown:false,reason:'failed'}:{shown:true,delivery:'shown'}}}}
})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);page.on('dialog',d=>d.accept())
const at=async time=>{await page.clock.setFixedTime(new Date('2026-09-28T'+time+'Z'));await page.evaluate(()=>window.dispatchEvent(new Event('studelyx:background-tick')))}
try{
 await mkdir('tests/artifacts',{recursive:true});await at('05:29:00');await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{generatePeriods}=await import('/src/services/scheduleModel.ts')
  const uid=await createUserProfile({name:'Notification status QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false}),s=await db.settings.get('settings-'+uid),bells=generatePeriods(uid,s.activeBellScheduleId,'08:30',2,45,[10])
  await db.bellPeriods.where('userId').equals(uid).delete();await db.bellPeriods.bulkAdd(bells);await db.scheduleLessons.where('userId').equals(uid).delete();await db.scheduleLessons.bulkAdd(bells.map((b,i)=>({id:'notice-lesson-'+i,userId:uid,scheduleId:'main-'+uid,dayOfWeek:1,lessonNumber:i+1,subjectId:i?'biology':'algebra',teacher:'QA teacher',classroom:'21',online:false,onlineUrl:'',isActive:true,bellPeriodId:b.id,color:'#729fe1'})))
  await db.settings.update(s.id,{seasonalEffects:false,interfaceSounds:false,lessonNotifications:false,homeworkNotifications:false,lessonEndReminderMinutes:[],breakNotifications:false,newsNotifications:false,notificationSound:false,lessonBellSound:false,reducedMotion:true,dashboardLayoutMode:'compact'})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid);return uid
 })
 console.log('Profile ready');await page.locator('.dashboard-page').waitFor();await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');await db.notificationHistory.clear()})
 // Minimized taskbar state, no focus or native OS notifications are touched.
 await page.evaluate(()=>{const n=window.__notices;n.state.hidden=true;n.listeners.forEach(fn=>fn(n.state));Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'))})
 console.log('Minimized');await at('05:30:55')
 const run=()=>page.evaluate(async uid=>{const{runLocalNotifications}=await import('/src/services/notifications.ts');await runLocalNotifications(uid,'ru')},uid)
 await page.evaluate(async uid=>(await import('/src/database/db.ts')).db.settings.update('settings-'+uid,{lessonNotifications:true}),uid);await run()
 let result=await page.evaluate(async uid=>({receipt:localStorage.getItem('study8-notified-'+uid+'-2026-09-28-notice-lesson-0-0'),entries:(await(await import('/src/database/db.ts')).db.notificationHistory.toArray()).filter(e=>e.sourceKey.includes('study8-notified')),calls:window.__notices.calls}),uid)
 console.log('Delivery attempted');assert.equal(result.receipt,null,'Failed OS delivery stays retryable');assert.equal(result.entries.length,1);assert.ok(result.calls.some(c=>c.key.includes('study8-notified')),'55-second delay still delivered')
 await page.evaluate(()=>window.__notices.fail=false);await run();const count=await page.evaluate(()=>window.__notices.calls.length);await run();assert.equal(await page.evaluate(()=>window.__notices.calls.length),count,'Success is not resent')
 assert.equal(await page.evaluate(async()=>(await(await import('/src/database/db.ts')).db.notificationHistory.toArray()).filter(e=>e.sourceKey.includes('study8-notified')).length),1,'Retry does not duplicate inbox')
 await page.evaluate(async uid=>{await(await import('/src/database/db.ts')).db.settings.update('settings-'+uid,{lessonNotifications:false});const n=window.__notices;n.state.hidden=false;n.listeners.forEach(fn=>fn(n.state));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'))},uid)
 console.log('Delivery retry passed');await at('05:40:00');await page.locator('.telegram-notification-toast').waitFor({state:'hidden'})
 // Quick actions preserve timetable, change only today's occurrence, and can be undone.
 await page.locator('.current-lesson-bell').click();let panel=page.locator('.lesson-quick-status').first();await panel.getByRole('button',{name:'Асинхронно',exact:true}).click()
 await waitForData(page,async uid=>(await(await import('/src/database/db.ts')).db.scheduleExceptions.where('userId').equals(uid).first())?.asynchronous,uid)
 await page.locator('.current-card').getByRole('heading',{name:'Алгебра',exact:true}).waitFor({state:'hidden'})
 await page.keyboard.press('Escape');await page.locator('.today-row[data-lesson-id="notice-lesson-0"]').click();await page.locator('.today-lesson-details').getByRole('button',{name:'Вернуть по расписанию',exact:true}).click()
 await waitForData(page,async uid=>(await(await import('/src/database/db.ts')).db.scheduleExceptions.where('userId').equals(uid).count())===0,uid)
 await page.locator('.today-row[data-lesson-id="notice-lesson-0"]').click();await page.locator('.current-lesson-bell').click();await page.locator('.lesson-quick-status').first().getByRole('button',{name:'Уже закончился',exact:true}).click()
 await waitForData(page,async uid=>(await(await import('/src/database/db.ts')).db.scheduleExceptions.where('userId').equals(uid).first())?.actualEndConfirmed,uid)
 await page.locator('.current-card h2').filter({hasText:/перемена|перерва/i}).waitFor();await page.keyboard.press('Escape')
 const invariants=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts'),{resolveLessonsForDate}=await import('/src/services/schedule.ts');const [lessons,bells,ex]=await Promise.all([db.scheduleLessons.where('userId').equals(uid).toArray(),db.bellPeriods.where('userId').equals(uid).toArray(),db.scheduleExceptions.where('userId').equals(uid).toArray()]);return{plan:bells.find(b=>b.lessonNumber===1).endTime,tomorrow:resolveLessonsForDate(new Date(2026,9,5,8,40),lessons,bells,[],ex,[])[0].endTime}},uid)
 assert.deepEqual(invariants,{plan:'09:15',tomorrow:'09:15'})
 // Bursts are queued, not overwritten; long content has its own scrolling area.
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.notificationHistory.clear();await db.notificationHistory.bulkAdd([0,1,2].map(i=>({id:'qa-toast-'+i,userId:uid,type:'system',title:'Сообщение '+i,body:i===0?'Очень длинный текст. '.repeat(160):'Короткий текст',sourceKey:'qa-'+i,createdAt:new Date().toISOString(),read:false})))},uid)
 const toast=page.locator('.notification-toast-readable');await toast.getByText('Сообщение 0',{exact:true}).waitFor();await toast.hover();assert.equal(await toast.getAttribute('data-paused'),'true')
 await page.setViewportSize({width:390,height:844});await toast.screenshot({path:'tests/artifacts/notification-readable-mobile.png'});assert.equal(await toast.evaluate(el=>el.scrollWidth>el.clientWidth+1),false)
 await toast.getByRole('button',{name:'Закрыть уведомление',exact:true}).click();await toast.getByText('Сообщение 1',{exact:true}).waitFor();await toast.getByRole('button',{name:'Закрыть уведомление',exact:true}).click();await toast.getByText('Сообщение 2',{exact:true}).waitFor();await toast.getByRole('button',{name:'Закрыть уведомление',exact:true}).click();await toast.waitFor({state:'hidden'})
 await page.getByRole('button',{name:'История уведомлений',exact:true}).click();const center=page.locator('.notification-center-dialog');await center.waitFor();await center.getByRole('button',{name:'Системные',exact:true}).click();assert.equal(await center.locator('article').count(),3)
 const first=center.locator('article').filter({hasText:'Сообщение 0'});await first.getByRole('button',{name:'Полный текст',exact:true}).click();assert.equal(await first.locator('small').evaluate(el=>getComputedStyle(el).display),'block');await center.screenshot({path:'tests/artifacts/notification-center-mobile.png'})
 assert.equal(await center.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);await first.getByRole('button',{name:'Отметить прочитанным',exact:true}).click();await center.getByRole('button',{name:'Непрочитанные',exact:true}).click();assert.equal(await center.locator('article').count(),2);await page.keyboard.press('Escape');await center.waitFor({state:'hidden'});assert.equal(await toast.count(),0,'Read/filter updates never replay a toast')
 await page.reload();await page.locator('.dashboard-page').waitFor();assert.equal(await toast.count(),0,'Historical entries never replay after reload')
 assert.deepEqual(errors,[]);console.log('PASS: delayed minimized delivery, native failure retry/receipt and no duplicate history; async/restore/early finish scoped to today; burst queue, long mobile content, pause, full text, unread filters, no read/reload replay. Native notifications mocked.')
}catch(e){await page.screenshot({path:'tests/artifacts/notification-status-failure.png'});console.error(errors);throw e}finally{await context.close();await browser.close()}
