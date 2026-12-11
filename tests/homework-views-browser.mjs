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
const picker=()=>page.getByRole('combobox',{name:'Вигляд завдань',exact:true})
const mode=async view=>{await picker().selectOption(view);await page.waitForFunction(v=>document.querySelector('.homework-page')?.dataset.homeworkView===v,view)}
const noOverflow=async()=>assert.ok(await page.locator('.homework-page').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'no horizontal overflow')
try{
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.clock.setFixedTime(new Date('2026-09-10T07:00:00Z'))
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>=3})
 const f=await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Homework views QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:false})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
  const book=await db.books.where('userId').equals(uid).first(),s=await db.settings.where('userId').equals(uid).first()
  const other=await createUserProfile({name:'Other views QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
  await db.files.add({id:'views-file',userId:uid,name:'Умови задач.txt',type:'text/plain',size:4,data:new Blob(['keep']),createdAt:new Date().toISOString()})
  await db.homework.bulkAdd(Array.from({length:7},(_,i)=>({id:'views-'+i,userId:uid,subjectId:book.subjectId,bookId:book.id,page:12,pages:'12–15, 18',paragraphs:'4–6',exercise:'23, 25',title:i===0?'Дослідити взаємозв’язки процесів у природі та підготувати пояснення до всіх прикладів':'Практична робота '+i,description:'Уважно опрацювати матеріал. '+('Довгий опис з повними умовами задачі. '.repeat(45)),assignedDate:'2026-09-10',dueDate:'2026-09-11',dueTime:'08:30',status:i===6?'done':'pending',kind:i===2?'classwork':'homework',attachments:i===0?['views-file']:[],personalNote:i===0?'Не забути перевірити власні розрахунки.':'',links:i===0?[{id:'safe',title:'Відеоурок',url:'https://example.org/lesson'},{id:'bad',title:'Unsafe',url:'javascript:alert(1)'}]:[]})))
  return{uid,other,sid:s.id,bookId:book.id,subjectId:book.subjectId,original:JSON.stringify(await db.homework.where('userId').equals(uid).toArray())}
 })
 await page.goto(origin+'/#/homework?filter=all');await page.locator('[data-homework-id=views-0]').waitFor()
 assert.equal(await picker().inputValue(),'list')
 const originalHeight=(await page.locator('[data-homework-id=views-0]').boundingBox()).height
 for(const view of ['cards','compact','expanded','list']){
  await mode(view);await noOverflow();assert.equal(await page.locator('.hw-list-card').count(),7)
  await page.reload();await page.locator('[data-homework-id=views-0]').waitFor();assert.equal(await picker().inputValue(),view)
  if(view==='cards')assert.equal(await page.locator('.homework-list').evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length),3)
  if(view==='compact'){
   assert.equal(await page.locator('.hw-excerpt').count(),0)
   assert.ok((await page.locator('[data-homework-id=views-0]').boundingBox()).height<originalHeight)
  }
  if(view==='expanded'){
   const card=page.locator('[data-homework-id=views-0]')
   assert.equal(await card.locator('.hw-excerpt').evaluate(n=>getComputedStyle(n).webkitLineClamp),'6')
   assert.ok(await card.locator('.hw-expanded-note').isVisible())
   assert.equal(await card.locator('a[href^="javascript:"]').count(),0)
   assert.match(await card.locator('a[href^="#/books/"]').getAttribute('href'),/\?page=12$/)
   await card.locator('.hw-open').click();await page.getByRole('dialog').waitFor()
   assert.ok((await page.getByRole('dialog').locator('.hw-full-text').first().innerText()).length>1000)
   await page.keyboard.press('Escape')
  }
  await page.screenshot({path:'tests/artifacts/homework-view-'+view+'.png',fullPage:true})
 }
 assert.equal(await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return JSON.stringify(await db.homework.where('userId').equals(uid).toArray())},f.uid),f.original,'presentation changes preserve all homework data')
 await mode('cards');await page.setViewportSize({width:1100,height:1000})
 assert.equal(await page.locator('.homework-list').evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length),2)
 for(const view of ['list','cards','compact','expanded']){
  await page.setViewportSize({width:390,height:844});await mode(view);await noOverflow()
  await page.screenshot({path:'tests/artifacts/homework-view-'+view+'-mobile.png',fullPage:true})
  await page.locator('[data-homework-id=views-0]').screenshot({path:'tests/artifacts/homework-view-'+view+'-mobile-tile.png'})
 }
 await page.setViewportSize({width:1440,height:1050})
 // A delayed/failed write cannot falsely advertise a persisted view or lose other settings.
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');window.viewsUpdate=db.settings.update.bind(db.settings);db.settings.update=async(...args)=>{if(args[1]?.homeworkView)throw Error('QA quota failure');return window.viewsUpdate(...args)}})
 await picker().selectOption('cards');await page.locator('.homework-presentation-picker [role=alert]').waitFor()
 assert.equal(await picker().inputValue(),'expanded')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');db.settings.update=async(...args)=>args[1]?.homeworkView?0:window.viewsUpdate(...args)})
 await picker().selectOption('compact');await page.locator('.homework-presentation-picker [role=alert]').waitFor();assert.equal(await picker().inputValue(),'expanded')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');db.settings.update=async(...args)=>{if(!args[1]?.homeworkView)return window.viewsUpdate(...args);return new Promise((resolve,reject)=>{window.viewsRelease=()=>window.viewsUpdate(...args).then(resolve,reject)})}})
 await picker().selectOption('cards');await page.waitForFunction(()=>document.querySelector('.homework-presentation-picker')?.getAttribute('aria-busy')==='true')
 assert.equal(await picker().isDisabled(),true);assert.equal(await page.locator('.homework-page').getAttribute('data-homework-view'),'expanded')
 await page.evaluate(()=>window.viewsRelease());await page.waitForFunction(()=>document.querySelector('.homework-page')?.dataset.homeworkView==='cards')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');db.settings.update=window.viewsUpdate})
 const isolation=await page.evaluate(async f=>{
  const{db}=await import('/src/database/db.ts'),{saveHomeworkView}=await import('/src/services/homeworkPreferences.ts')
  await db.settings.update(f.sid,{interfaceSoundVolume:37})
  const results=[]
  for(const args of [[f.other,f.sid,'list'],[f.uid,'missing','cards'],[f.uid,f.sid,'bad']]){try{await saveHomeworkView(...args);results.push(false)}catch{results.push(true)}}
  await saveHomeworkView(f.uid,f.sid,'cards')
  return{results,volume:(await db.settings.get(f.sid)).interfaceSoundVolume}
 },f)
 assert.deepEqual(isolation,{results:[true,true,true],volume:37})
 // Use the existing single-instance handoff; do not disable the production guard for QA.
 const second=await context.newPage();await second.goto(origin+'/#/homework?filter=all')
 await second.getByRole('button',{name:'Використовувати в цьому вікні',exact:true}).click()
 await second.locator('[data-homework-id=views-0]').waitFor()
 assert.equal(await second.getByRole('combobox',{name:'Вигляд завдань',exact:true}).inputValue(),'cards')
 await second.getByRole('combobox',{name:'Вигляд завдань',exact:true}).selectOption('compact')
 await second.waitForFunction(()=>document.querySelector('.homework-page')?.dataset.homeworkView==='compact')
 await page.getByRole('button',{name:'Повернути сеанс сюди',exact:true}).click()
 await page.waitForFunction(()=>document.querySelector('.homework-page')?.dataset.homeworkView==='compact')
 await second.close()
 await page.getByRole('combobox',{name:'Показати завдання',exact:true}).selectOption('progress')
 await page.locator('.homework-filter-empty').waitFor();assert.equal(await picker().inputValue(),'compact')
 await page.getByRole('combobox',{name:'Показати завдання',exact:true}).selectOption('all')
 for(const view of ['list','cards','compact','expanded']){
  await mode(view);await page.locator('[data-homework-id=views-0] .status-check').click()
  await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.homework.get('views-0')).status==='done'})
  await page.waitForFunction(()=>document.querySelector('[data-homework-id=views-0] .status-check')?.classList.contains('status-done'))
  await page.locator('[data-homework-id=views-0] .status-check').click()
  await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.homework.get('views-0')).status==='pending'})
 }
 await page.locator('[data-homework-id=views-0]').getByRole('button',{name:'Почати виконання',exact:true}).click();await page.locator('.focus-page').waitFor()
 await page.goto(origin+'/#/homework');await page.locator('[data-homework-id=views-0]').waitFor();assert.equal(await picker().inputValue(),'expanded')
 await page.evaluate(async sid=>{const{db}=await import('/src/database/db.ts');await db.settings.update(sid,{homeworkView:'unknown-imported-view'})},f.sid)
 await page.waitForFunction(()=>document.querySelector('.homework-page')?.dataset.homeworkView==='list')
 assert.equal(await page.evaluate(async sid=>{const{db}=await import('/src/database/db.ts');return(await db.settings.get(sid)).homeworkView},f.sid),'unknown-imported-view','fallback does not silently rewrite imported settings')
 await mode('expanded')
 await page.evaluate(()=>document.documentElement.style.fontSize='24px');await noOverflow()
 await page.locator('[data-homework-id=views-0]').screenshot({path:'tests/artifacts/homework-view-expanded-large-text.png'})
 await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'))
 const portable=await page.evaluate(async f=>{
  const{db}=await import('/src/database/db.ts'),{exportFullBackup,importFullBackup}=await import('/src/services/backup.ts'),{createProfileSnapshot}=await import('/src/services/sync.ts')
  const snapshot=await createProfileSnapshot(f.uid),backup=await exportFullBackup()
  await importFullBackup(new File([JSON.stringify(backup)],'qa-views.json',{type:'application/json'}))
  return{view:(await db.settings.get(f.sid)).homeworkView,snapshot:snapshot.tables.settings[0].homeworkView,file:await(await db.files.get('views-file')).data.text()}
 },f)
 assert.deepEqual(portable,{view:'expanded',snapshot:'expanded',file:'keep'})
 await page.evaluate(async uid=>{const{useAppStore}=await import('/src/store/useAppStore.ts');await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)},f.other)
 await page.goto(origin+'/#/homework');await picker().waitFor()
 await page.waitForFunction(()=>document.querySelector('.homework-page')?.dataset.homeworkView==='list'&&document.querySelectorAll('.hw-list-card').length===0)
 assert.equal(await picker().inputValue(),'list');assert.equal(await page.locator('.hw-list-card').count(),0)
 await mode('cards')
 await page.evaluate(async uid=>{const{useAppStore}=await import('/src/store/useAppStore.ts');await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)},f.uid)
 await page.goto(origin+'/#/homework');await page.locator('[data-homework-id=views-0]').waitFor();assert.equal(await picker().inputValue(),'expanded')
 assert.deepEqual(errors,[])
 console.log('PASS Homework views: list/grid/compact/expanded, 3/2/1 columns, detail/actions/Focus, safe resources, reload, failures, pending writes, second tab, profile isolation and backup/snapshot')
}catch(error){await page.screenshot({path:'tests/artifacts/homework-views-failure.png',fullPage:true});throw error}finally{await browser.close()}
