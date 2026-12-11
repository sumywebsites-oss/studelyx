import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5173'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--mute-audio']})
const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'Europe/Kyiv',reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
const fixed=async time=>{await page.clock.setFixedTime(new Date(time));await page.evaluate(()=>window.dispatchEvent(new Event('studelyx:background-tick')))}
const card=page.locator('.dashboard-page .current-card'),bell=card.getByRole('button',{name:'Изменить время урока',exact:true}),materials=card.getByRole('button',{name:'Материалы и задания к уроку',exact:true})
const fit=async label=>{
 const metrics=await card.evaluate(e=>{
   const rect=e.getBoundingClientRect(),selectors=['.current-topline','.current-lesson-title-button','.current-body > div > p','.lesson-clock','[role=timer]','.current-lesson-join']
   return {width:rect.width,height:rect.height,overflowY:e.scrollHeight-e.clientHeight,overflowX:e.scrollWidth-e.clientWidth,scrollTop:e.scrollTop,
     clipped:selectors.flatMap(s=>[...e.querySelectorAll(s)].filter(n=>n.getClientRects().length).filter(n=>{const r=n.getBoundingClientRect();return r.top<rect.top||r.bottom>rect.bottom+.5||r.left<rect.left||r.right>rect.right+.5}).map(()=>s))}
 });assert.ok(metrics.overflowY<=1&&metrics.overflowX<=1&&metrics.scrollTop===0&&!metrics.clipped.length,label+': '+JSON.stringify(metrics));return metrics
}
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-09-28T05:40:32Z'))
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{generatePeriods}=await import('/src/services/scheduleModel.ts')
  const uid=await createUserProfile({name:'Small custom tile QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});useAppStore.getState().setDefaultUserId(uid);await useAppStore.getState().selectUser(uid)
  const s=await db.settings.get('settings-'+uid),bells=generatePeriods(uid,s.activeBellScheduleId,'08:30',2,45,[10,0])
  await db.bellPeriods.where('userId').equals(uid).delete();await db.bellPeriods.bulkAdd(bells)
  await db.scheduleLessons.where('userId').equals(uid).delete();await db.scheduleLessons.bulkAdd(bells.map((bell,i)=>({id:'tile-lesson-'+i,userId:uid,scheduleId:'main-'+uid,dayOfWeek:1,lessonNumber:i+1,subjectId:'algebra',teacher:'Учитель с длинным именем и фамилией',classroom:'21',note:'Материалы маленькой карточки',online:false,onlineUrl:'',isActive:true,bellPeriodId:bell.id,color:'#729fe1'})))
  await db.subjects.update('algebra',{nameRu:'Всемирная история и гражданское образование'})
  await db.settings.update(s.id,{interfaceSounds:false,seasonalEffects:false,lessonBellSound:false,lessonBellAnimation:true,reducedMotion:true,dashboardLayoutMode:'custom',dashboardHiddenWidgets:['date','time','weather','streak'],dashboardHiddenSections:['continue','today','academic','homework','stats','recent','favorites'],dashboardPlacements:{lesson:{x:0,y:0,w:3.6,h:3.7}},dashboardCanvas:{mode:'free',headerWidgets:[],layerOrder:['lesson'],styles:{}}});return uid
 })
 const settings=()=>page.evaluate(async uid=>(await import('/src/database/db.ts')).db.settings.get('settings-'+uid),uid)
 const change=async patch=>{await page.evaluate(async({uid,patch})=>(await import('/src/database/db.ts')).db.settings.update('settings-'+uid,patch),{uid,patch});await waitForData(page,async({uid,patch})=>{const s=await(await import('/src/database/db.ts')).db.settings.get('settings-'+uid);return Object.entries(patch).every(([k,v])=>JSON.stringify(s[k])===JSON.stringify(v))},{uid,patch});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}
 await materials.waitFor();await page.waitForFunction(()=>document.querySelector('.current-card [role=timer] strong')?.textContent==='34:28')
 const saved=(await settings()).dashboardPlacements
 console.log('Screenshot-sized tile',await fit('custom 3.6 × 3.7'))
 await card.screenshot({path:'tests/artifacts/lesson-small-custom-tile.png'})
 await materials.focus();await page.keyboard.press('Enter')
 const dialog=page.getByRole('dialog',{name:'Материалы и задания к уроку',exact:true});await dialog.waitFor()
 assert.equal(await dialog.locator('..').evaluate(e=>e.parentElement===document.body),true,'Panel is outside clipped tile')
 assert.ok((await dialog.boundingBox()).width>(await card.boundingBox()).width+100)
 await dialog.getByText('Учитель с длинным именем и фамилией',{exact:true}).waitFor()
 await dialog.getByText('Материалы маленькой карточки',{exact:true}).waitFor();await dialog.getByRole('button',{name:'Ко всем урокам сегодня',exact:true}).click()
 await dialog.screenshot({path:'tests/artifacts/lesson-small-custom-materials.png'})
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await materials.evaluate(e=>e===document.activeElement),true);await fit('after materials close')
 await bell.click();const timing=page.getByRole('dialog',{name:'Изменить время урока',exact:true});await timing.locator('.lesson-timing-form').waitFor()
 await timing.getByRole('button',{name:'+5 хв',exact:true}).click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleExceptions.where('userId').equals(uid).first())?.endTime==='09:20'},uid)
 await timing.getByRole('button',{name:'Повернути план',exact:true}).click();await timing.getByRole('status').filter({hasText:'План відновлено'}).waitFor()
 await timing.screenshot({path:'tests/artifacts/lesson-small-custom-timing.png'})
 await page.keyboard.press('Escape');await timing.waitFor({state:'hidden'});await fit('after timing close')
 assert.deepEqual((await settings()).dashboardPlacements,saved,'Opening panels never changes saved geometry')
 await change({lessonTimerMode:'both'});await page.waitForFunction(()=>document.querySelectorAll('.current-card [role=timer]').length===2);await fit('two clocks')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');await db.scheduleLessons.update('tile-lesson-0',{online:true,onlineUrl:'https://example.invalid/lesson'})})
 const join=card.getByRole('button',{name:'Присоединиться',exact:true});await join.waitFor();await fit('online with both clocks');await join.click()
 await page.getByRole('dialog',{name:'Подключение к уроку'}).waitFor();await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});await fit('after prejoin close')
 for(const w of [6,3,2]){
  await change({dashboardPlacements:{lesson:{x:0,y:0,w,h:3}}});console.log('Minimum-height tile',w,await fit('w'+w+' h3 both online'))
 }
 await page.setViewportSize({width:1050,height:900});console.log('Narrow desktop tile',await fit('1050px desktop smallest tile'))
 await page.setViewportSize({width:1440,height:1000});await change({dashboardPlacements:{lesson:{x:0,y:0,w:3.6,h:3.7}},lessonTimerMode:'remaining'})
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');await db.scheduleLessons.update('tile-lesson-0',{online:false,onlineUrl:''})});await join.waitFor({state:'hidden'})
 // Test a broad custom font without touching the user's installed font file.
 await card.evaluate(e=>e.style.fontFamily='monospace');await fit('custom monospace font');await card.evaluate(e=>e.style.removeProperty('font-family'))
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('studelyx:lesson-bell',{detail:{text:'Урок начался',reducedMotion:true}})));await fit('bell signal does not shift content')
 for(const [date,state] of [['2026-09-28T05:25:00Z','before'],['2026-09-28T06:20:00Z','break'],['2026-09-28T08:00:00Z','finished'],['2026-10-03T08:00:00Z','empty']]){
  await fixed(date);await page.waitForFunction(state=>document.querySelector('.current-card')?.classList.contains('state-'+state),state);await fit('state at '+date)
  if(state==='break'){
   assert.equal(await page.getByRole('dialog').count(),0,'Pending end does not steal focus with an automatic popup')
   await bell.click();await timing.getByRole('group',{name:'Підтвердити завершення уроку'}).waitFor();await page.keyboard.press('Escape');await timing.waitFor({state:'hidden'})
  }
 }
 await fixed('2026-09-28T05:40:32Z');await page.waitForFunction(()=>document.querySelector('.current-card')?.classList.contains('state-lesson'))
 await page.setViewportSize({width:390,height:900});await fit('mobile auto-height');await materials.click();await dialog.waitFor();assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.keyboard.press('Escape')
 await page.setViewportSize({width:1440,height:1000});await change({dashboardPlacements:{lesson:{x:0,y:0,w:6,h:7}}});await fit('expanded saved tile');assert.equal(await card.locator('.current-lesson-meta').isVisible(),true)
 // A stack reserves some tile height for its own navigation bar.
 await change({dashboardHiddenSections:['today','academic','homework','stats','recent','favorites'],dashboardPlacements:{lesson:{x:0,y:0,w:3.6,h:4},continue:{x:0,y:0,w:3.6,h:4}},dashboardCanvas:{mode:'free',headerWidgets:[],layerOrder:['lesson'],styles:{},collections:[{id:'test-stack',kind:'stack',name:'Учёба',items:['lesson','continue'],activeItem:'lesson'}]}})
 await page.locator('.dashboard-stack').waitFor();await fit('lesson inside stack');await materials.click();await dialog.waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
 assert.ok(await page.locator('.dashboard-stack-content').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'Stack does not add an inner clipped scroll area')
 // The actual editor preview uses the same container rules, also when scaled.
 await page.evaluate(()=>{location.hash='#/settings?section=appearance'})
 await page.locator('.appearance-popover-tabs').getByRole('tab',{name:'Редактор',exact:true}).click();await page.locator('.home-studio').waitFor()
 await fit('live editor preview');await page.locator('.home-studio-stage').evaluate(e=>e.style.transform='scale(.55)');await fit('scaled editor preview')
 await page.evaluate(()=>{location.hash='#/'});await page.locator('.dashboard-page:not(.dashboard-embedded-preview)').waitFor()
 await change({dashboardLayoutMode:'compact'});await materials.click();await card.locator('.current-inline-details').waitFor();assert.equal(await page.getByRole('dialog').count(),0,'Standard auto-height card keeps inline details');await materials.click()
 assert.deepEqual(errors,[]);console.log('PASS: saved small geometry, clipped-content regression, portalled materials/timing, focus return, join preparation, narrow/both clocks, all lesson states and end confirmation, stack/editor preview, mobile and normal layout')
}catch(e){await page.screenshot({path:'tests/artifacts/lesson-small-custom-failure.png'});console.error(errors);throw e}finally{await context.close();await browser.close()}
