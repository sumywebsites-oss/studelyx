import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1050},reducedMotion:'reduce',timezoneId:'Europe/Kyiv'})
await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const page=await context.newPage(),origin=process.env.STUDY_TEST_URL,errors=[]
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000);page.setDefaultNavigationTimeout(90000)
await mkdir('tests/artifacts',{recursive:true})
const shown=async()=>await page.locator('.hw-list-card').evaluateAll(ns=>ns.map(n=>n.dataset.homeworkId).sort())
const waitShown=async ids=>{await page.waitForFunction(ids=>JSON.stringify([...document.querySelectorAll('.hw-list-card')].map(n=>n.dataset.homeworkId).sort())===JSON.stringify([...ids].sort()),ids);assert.deepEqual(await shown(),[...ids].sort())}
try {
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.clock.setFixedTime(new Date('2026-09-09T07:00:00Z'))
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>=3})
 const fixture=await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Homework stage 4 QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:false})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
  const subjects=await db.subjects.toArray(),a=subjects[0].id,b=subjects[1].id,c=subjects[2].id
  const row=(id,props={})=>({id,userId:uid,subjectId:a,description:'Розв’язати завдання та підготувати пояснення. '+id,assignedDate:'2026-09-01',dueDate:'2026-09-10',status:'pending',attachments:[],personalNote:'',...props})
  await db.homework.bulkAdd([
   row('h4-today',{dueDate:'2026-09-09'}),row('h4-tomorrow'),row('h4-work',{subjectId:b,kind:'classwork',status:'progress'}),
   row('h4-legacy',{status:'todo',dueDate:'2026-09-07',pages:'12–15, 18',paragraphs:'4–6',exercise:'23, 25'}),
   row('h4-hidden',{subjectId:b,dueDate:'2026-09-08',debtDisposition:'hidden'}),row('h4-done',{status:'done'}),row('h4-submitted',{debtDisposition:'submitted'}),
   row('h4-archived',{status:'archived',debtDisposition:'submitted'}),row('h4-none',{status:'none'}),row('h4-cancel',{debtDisposition:'cancelled'}),row('h4-not-required',{debtDisposition:'not-required'}),
   row('h4-nextweek',{subjectId:c,dueDate:'2026-09-14'}),row('h4-teams',{origin:'microsoft-teams',externalDueDateTime:'2026-09-09T21:30:00Z',dueDate:'2026-09-09'}),
   row('h4-foreign',{userId:'another-synthetic-profile'})
  ])
  return{uid,a,b,c}
 })
 await page.goto(origin+'/#/homework')
 await page.waitForFunction(()=>document.querySelector('.homework-overview [data-filter=all] strong')?.textContent==='13')
 const view=()=>page.getByRole('combobox',{name:'Показати завдання',exact:true})
 const expected={all:13,active:7,pending:6,progress:1,overdue:1,today:1,tomorrow:3,week:6,done:2,archived:1}
 for(const [key,count]of Object.entries(expected)){
  assert.match(await view().locator('option[value="'+key+'"]').textContent(),new RegExp('· '+count+'$'))
  await view().selectOption(key)
  await page.waitForFunction(n=>document.querySelectorAll('.hw-list-card').length===n,count)
 }
 await view().selectOption('progress');await waitShown(['h4-work']);await page.reload();await waitShown(['h4-work'])
 await page.getByRole('combobox',{name:'Фільтр за предметом'}).selectOption(fixture.a);await waitShown([])
 await page.getByRole('combobox',{name:'Фільтр за предметом'}).selectOption(fixture.b);await waitShown(['h4-work'])
 await page.locator('.homework-overview [data-filter=active]').click()
 await page.waitForFunction(()=>document.querySelector('.homework-filter-bar select')?.value==='')
 assert.equal(await page.getByRole('combobox',{name:'Фільтр за предметом'}).inputValue(),'')
 await page.locator('.homework-date-shortcuts [data-filter=tomorrow]').click();await waitShown(['h4-tomorrow','h4-work','h4-teams'])
 await page.getByRole('combobox',{name:'Тип роботи',exact:true}).selectOption('classwork');await waitShown(['h4-work'])
 await page.locator('.homework-filter-result .text-link').click();await view().selectOption('week')
 await waitShown(['h4-today','h4-tomorrow','h4-work','h4-legacy','h4-hidden','h4-teams'])
 await page.screenshot({path:'tests/artifacts/homework-stage4-filters.png',fullPage:true})
 await page.setViewportSize({width:390,height:844});assert.ok(await page.locator('.homework-page').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
 await page.screenshot({path:'tests/artifacts/homework-stage4-filters-mobile.png',fullPage:true});await page.setViewportSize({width:1440,height:1050})
 console.log('Homework filters, URL state and mobile passed')
 // Period views change when the local calendar date changes; no data migration is needed.
 await page.clock.setFixedTime(new Date('2026-09-09T21:00:05Z'))
 await page.waitForFunction(()=>document.querySelector('.homework-view-select option[value=tomorrow]')?.textContent.endsWith('· 0'))
 assert.match(await view().locator('option[value=today]').textContent(),/· 3$/)
 await page.clock.setFixedTime(new Date('2026-09-09T07:00:00Z'))
 // The same widget fills a saved short tile and grows its content without rewriting coordinates.
 const layout=await page.evaluate(async uid=>{
  const{db}=await import('/src/database/db.ts'),{DEFAULT_DASHBOARD_PLACEMENTS}=await import('/src/services/dashboardLayout.ts')
  const s=await db.settings.where('userId').equals(uid).first(),placements={...DEFAULT_DASHBOARD_PLACEMENTS,homework:{x:0,y:0,w:6,h:2}}
  await db.settings.update(s.id,{dashboardLayoutMode:'custom',dashboardPlacements:placements,dashboardSectionSizes:{},dashboardHiddenWidgets:['date','time','weather','streak'],dashboardHiddenSections:['lesson','continue','today','academic','stats','recent','favorites']})
  return{sId:s.id,placements}
 },fixture.uid)
 await page.goto(origin+'/#/')
 const card=()=>page.locator('.dashboard-homework')
 const fits=async()=>assert.ok(await card().evaluate(n=>n.scrollHeight<=n.clientHeight+2&&n.scrollWidth<=n.clientWidth+2),'widget shell does not clip controls')
 const setSize=async(w,h)=>{await page.evaluate(async({sId,w,h})=>{const{db}=await import('/src/database/db.ts');const s=await db.settings.get(sId);await db.settings.update(sId,{dashboardPlacements:{...s.dashboardPlacements,homework:{x:0,y:0,w,h}}})},{sId:layout.sId,w,h})}
 await card().locator('.dh-total strong').filter({hasText:'7'}).waitFor()
 await page.waitForFunction(()=>document.querySelector('.dashboard-homework')?.dataset.homeworkSize==='small');await fits()
 await page.screenshot({path:'tests/artifacts/homework-widget-small.png',fullPage:true})
 await card().locator('.dh-debts').click();await waitShown(['h4-legacy']);assert.equal(await view().inputValue(),'overdue')
 await page.goto(origin+'/#/');await setSize(6,4)
 await page.waitForFunction(()=>document.querySelector('.dashboard-homework')?.dataset.homeworkSize==='normal');await fits()
 assert.equal(await card().locator('[data-homework-count=pending] b').innerText(),'6')
 assert.equal(await card().locator('[data-homework-count=progress] b').innerText(),'1')
 await card().locator('[data-homework-count=progress]').click();await waitShown(['h4-work'])
 await page.goto(origin+'/#/');await card().locator('.dh-subjects a').first().click()
 assert.equal(new URLSearchParams(page.url().split('?')[1]).get('subject'),fixture.a)
 await waitShown(['h4-legacy','h4-today','h4-tomorrow','h4-teams'])
 await page.goto(origin+'/#/');await setSize(7,6)
 await page.waitForFunction(()=>document.querySelector('.dashboard-homework')?.dataset.homeworkSize==='large');await fits()
 assert.equal(await card().locator('progress').getAttribute('value'),'2')
 assert.equal(await card().locator('progress').getAttribute('max'),'9')
 assert.match(await card().locator('.dh-task').innerText(),/12–15, 18/)
 await page.screenshot({path:'tests/artifacts/homework-widget-large.png',fullPage:true})
 const before=await page.evaluate(async id=>{const{db}=await import('/src/database/db.ts');return JSON.stringify((await db.settings.get(id)).dashboardPlacements)},layout.sId)
 await page.reload();await page.waitForFunction(()=>document.querySelector('.dashboard-homework')?.dataset.homeworkSize==='large')
 assert.equal(await page.evaluate(async id=>{const{db}=await import('/src/database/db.ts');return JSON.stringify((await db.settings.get(id)).dashboardPlacements)},layout.sId),before)
 // Real assignments must look the same on the editor canvas, in preview and at Home.
 const widgetAppearance=()=>card().evaluate(n=>({size:n.dataset.homeworkSize,text:n.innerText,width:parseFloat(getComputedStyle(n).width),height:parseFloat(getComputedStyle(n).height)}))
 const homeAppearance=await widgetAppearance()
 await page.goto(origin+'/#/settings?section=appearance')
 await page.locator('.appearance-popover-tabs').getByRole('tab',{name:'Редактор',exact:true}).click()
 await page.waitForFunction(()=>document.querySelector('.home-studio .dashboard-homework')?.dataset.homeworkSize==='large')
 const sameWidget=async()=>{const actual=await widgetAppearance();assert.equal(actual.size,homeAppearance.size);assert.equal(actual.text,homeAppearance.text);for(const key of ['width','height'])assert.ok(Math.abs(actual[key]-homeAppearance[key])<.1,'editor widget '+key+' matches Home')}
 await sameWidget()
 assert.equal(await page.locator('.home-studio-live-content').getAttribute('inert'),'')
 assert.equal(await card().getByRole('button',{name:'Почати виконання',exact:true}).isDisabled(),true)
 await page.locator('.home-studio').getByRole('button',{name:'Перегляд',exact:true}).click();await sameWidget()
 assert.equal(await card().getByRole('button',{name:'Почати виконання',exact:true}).isDisabled(),true)
 await page.screenshot({path:'tests/artifacts/homework-widget-editor-preview.png',fullPage:true})
 await page.goto(origin+'/#/');await card().locator('.dh-task').waitFor()
 assert.equal(await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return db.focusSessions.where('userId').equals(uid).count()},fixture.uid),0)
 await page.evaluate(()=>{for(const [name,value] of Object.entries({'--surface':'#484056','--surface-2':'#534a62','--line':'#81708f','--text':'#f8f4ff','--text-2':'#d3c8de','--accent':'#c78499','--accent-2':'#edb0bc'}))document.documentElement.style.setProperty(name,value)})
 await fits();await page.screenshot({path:'tests/artifacts/homework-widget-purple.png',fullPage:true})
 await page.evaluate(()=>{for(const name of ['--surface','--surface-2','--line','--text','--text-2','--accent','--accent-2'])document.documentElement.style.removeProperty(name)})
 // Failed Focus writes leave all assignments untouched and a readable error.
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');window.h4Add=db.focusSessions.add.bind(db.focusSessions);db.focusSessions.add=async()=>{throw Error('QA focus write failure')}})
 await card().getByRole('button',{name:'Почати виконання',exact:true}).click();await card().getByRole('alert').waitFor()
 assert.equal(await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return(await db.homework.get('h4-legacy')).status}),'todo')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');db.focusSessions.add=window.h4Add})
 await card().getByRole('button',{name:'Почати виконання',exact:true}).click();await page.locator('.focus-page').waitFor()
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.homework.get('h4-legacy')).status==='progress'})
 await page.goto(origin+'/#/');await card().getByRole('link',{name:'Повернутися до сесії',exact:true}).waitFor()
 assert.equal(await card().locator('[data-homework-count=progress] b').innerText(),'2')
 await page.setViewportSize({width:390,height:844})
 await page.waitForFunction(()=>document.querySelector('.dashboard-homework')?.dataset.bounded==='false')
 assert.ok(await card().evaluate(n=>n.scrollWidth<=n.clientWidth+1));await page.screenshot({path:'tests/artifacts/homework-widget-mobile.png',fullPage:true})
 await page.setViewportSize({width:1440,height:1050});await setSize(2,2)
 await page.evaluate(()=>document.documentElement.style.fontSize='24px')
 await page.waitForFunction(()=>document.querySelector('.dashboard-homework')?.dataset.homeworkSize==='small');await fits()
 await page.screenshot({path:'tests/artifacts/homework-widget-narrow-large-text.png',fullPage:true})
 // Keep the saved study data; switching to another synthetic profile must not show this user's work.
 await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const id=await createUserProfile({name:'Empty Homework QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id)})
 await page.goto(origin+'/#/')
 await card().locator('.dh-empty').waitFor();assert.equal(await card().locator('.dh-debts').count(),0)
 assert.equal(await page.locator('.dh-task').count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS Homework stage 4: all filters/counts, scoped combinations, URL/reload, midnight, profile isolation, responsive widget, saved geometry, Focus atomic failure/start/resume, large text and mobile')
}catch(error){await page.screenshot({path:'tests/artifacts/homework-stage4-failure.png',fullPage:true});throw error}finally{await browser.close()}
