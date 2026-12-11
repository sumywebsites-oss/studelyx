import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { waitForData } from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const page=await context.newPage(),errors=[],origin=process.env.STUDY_TEST_URL
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(90000)
await mkdir('tests/artifacts',{recursive:true})
try {
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.clock.setFixedTime(new Date(2026,8,7,8,10))
 const seed=await page.evaluate(async()=>{
  const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{generatePeriods}=await import('/src/services/scheduleModel.ts')
  const uid=await createUserProfile({name:'Schedule safety QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:false})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
  const s=await db.settings.where('userId').equals(uid).first(),book=await db.books.where('userId').equals(uid).first()
  const bells=generatePeriods(uid,s.activeBellScheduleId,'08:00',4,40,[10,10,10,0])
  await db.bellPeriods.where('userId').equals(uid).delete();await db.bellPeriods.bulkAdd(bells)
  await db.scheduleLessons.bulkAdd(bells.slice(0,3).map((b,i)=>({id:'safe-'+i,userId:uid,scheduleId:'main-'+uid,dayOfWeek:1,lessonNumber:i+1,subjectId:book.subjectId,teacher:'Учитель до зміни',classroom:'12',color:'#2695d8',online:false,isActive:true,bellPeriodId:b.id,note:'private'})))
  await db.settings.update(s.id,{subjectMaterials:{[book.subjectId]:[{id:'common-book',title:'Спільна книжка',bookId:book.id,page:12}]}})
  await db.scheduleExceptions.add({id:'safe-exception',userId:uid,date:'2026-09-08',lessonNumber:1,type:'cancelled',note:'Private change'})
  await db.schoolCalendar.add({id:uid+'-2026-09-10',userId:uid,date:'2026-09-10',title:'Свій особливий день',type:'no-lessons'})
  await db.schoolEvents.bulkAdd([{id:'safe-holiday',userId:uid,title:'Свої канікули',startDate:'2026-10-01',endDate:'2026-10-07',type:'vacation',createdAt:new Date().toISOString()},{id:'safe-personal',userId:uid,title:'Особиста подія',startDate:'2026-10-08',endDate:'2026-10-08',type:'personal',createdAt:new Date().toISOString()}])
  return {uid,bookId:book.id}
 })
 const packet=await page.evaluate(async({uid})=>{
  const {db}=await import('/src/database/db.ts'),{exportTimetable,importTimetable}=await import('/src/services/schedulePackages.ts'),{replaySchedule}=await import('/src/services/scheduleHistory.ts')
  const p=await exportTimetable(uid,{kind:'schedule',title:'Import QA',teachers:true,rooms:true,links:true,calendar:false})
  const snapshot=async()=>JSON.stringify(await Promise.all(['scheduleLessons','scheduleExceptions','schoolCalendar','schoolEvents','bellPeriods','bellSchedules','books'].map(async name=>(await db.table(name).where('userId').equals(uid).toArray()).sort((a,b)=>a.id.localeCompare(b.id)))))
  const before=await snapshot()
  const mustReject=async(fn,label)=>{let failed=false;try{await fn()}catch{failed=true}if(!failed||await snapshot()!==before)throw Error(label)}
  await mustReject(()=>importTimetable(uid,p,'replace'),'Replace silently cleared exceptions')
  await mustReject(()=>importTimetable(uid,p,'replace',{exceptions:'clear',expectedExceptionIds:[]}), 'Stale clearance accepted')
  const clear={exceptions:'clear',expectedExceptionIds:['safe-exception']}
  await importTimetable(uid,p,'replace',clear)
  if(await db.scheduleExceptions.where('userId').equals(uid).count())throw Error('Explicit clear failed')
  if(await db.schoolCalendar.where('userId').equals(uid).count()!==1||await db.schoolEvents.where('userId').equals(uid).count()!==2)throw Error('Default import erased calendar')
  await replaySchedule(uid);if(await snapshot()!==before)throw Error('Import undo did not restore all data')
  const collision={...p,calendar:[{date:'2026-09-10',type:'holiday',title:'Incoming',bell:''}]}
  await mustReject(()=>importTimetable(uid,collision,'replace',clear),'Calendar conflict partially wrote data')
  await importTimetable(uid,collision,'replace',{...clear,calendar:'keep'})
  if((await db.schoolCalendar.where('userId').equals(uid).first()).title!=='Свій особливий день')throw Error('Keep calendar ignored')
  await replaySchedule(uid);if(await snapshot()!==before)throw Error('Keep import undo failed')
  await importTimetable(uid,p,'replace',{...clear,calendar:'replace'})
  if(await db.schoolCalendar.where('userId').equals(uid).count()!==0)throw Error('Explicit calendar replacement failed')
  const events=await db.schoolEvents.where('userId').equals(uid).toArray();if(events.length!==1||events[0].type!=='personal')throw Error('Personal event was not preserved')
  await replaySchedule(uid);if(await snapshot()!==before)throw Error('Calendar replacement undo failed')
  const timed={...p,events:[{title:'Іспит з часом',start:'2026-10-09',end:'2026-10-09',type:'exam',startTime:'10:15',endTime:'11:00'}]}
  await importTimetable(uid,timed,'replace',{...clear,calendar:'replace'})
  const exported=await exportTimetable(uid,{kind:'class',title:'Timed QA',teachers:false,rooms:false,links:false,calendar:true})
  if(exported.events[0].startTime!=='10:15'||exported.events[0].endTime!=='11:00')throw Error('Event time lost on round trip')
  await replaySchedule(uid);if(await snapshot()!==before)throw Error('Timed import undo failed')
  return p
 },seed)
 console.log('PASS: import conflict rejection, explicit exception clearance, keep/merge/replace calendar, personal events, full undo')
 await page.goto(origin+'/#/schedule');await page.locator('.schedule-workspace').waitFor()
 await page.getByRole('button',{name:'Імпорт / експорт',exact:true}).click()
 const dialog=page.getByRole('dialog')
 await dialog.getByRole('button',{name:'Імпорт із файлу',exact:true}).click()
 await dialog.locator('input[type=file]').setInputFiles({name:'qa.studelyx-schedule',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))})
 await dialog.getByLabel('Куди імпортувати').selectOption('replace')
 const confirm=dialog.getByRole('checkbox',{name:/Я перевірив/}),clear=dialog.getByRole('checkbox',{name:/Очистити ці/}),apply=dialog.getByRole('button',{name:'Імпортувати',exact:true})
 await confirm.check();assert.ok(await apply.isDisabled(),'Exception clearance is required')
 await clear.check();assert.equal(await confirm.isChecked(),false,'Changing the impact resets confirmation')
 await confirm.check();await dialog.getByLabel('Дія з календарем').selectOption('keep');assert.equal(await confirm.isChecked(),false)
 await confirm.check();assert.equal(await apply.isDisabled(),false)
 await page.screenshot({path:'tests/artifacts/schedule-safe-import.png',fullPage:true})
 await page.keyboard.press('Escape')
 assert.equal(await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return !!(await db.scheduleExceptions.get('safe-exception'))}),true,'Closing preview writes nothing')
 const row=i=>page.locator(`[data-lesson-id="safe-${i}"]`)
 await row(0).focus();await page.keyboard.press('Space');await row(1).focus();await page.keyboard.press('Control+Space')
 assert.equal(await page.locator('.schedule-lesson-row[aria-selected="true"]').count(),2)
 const openBulk=async()=>{await page.locator('.schedule-workspace summary').filter({hasText:'Дії з виділеним'}).click();await page.getByRole('button',{name:'Масова зміна',exact:true}).click()}
 await openBulk();assert.ok(await dialog.getByRole('button',{name:'Застосувати до 2'}).isDisabled())
 await dialog.getByRole('checkbox',{name:'Учитель',exact:true}).check();await dialog.getByRole('textbox',{name:'Учитель',exact:true}).fill('Учитель після зміни')
 assert.match(await dialog.locator('.schedule-bulk-preview').innerText(),/Учитель до зміни/);assert.match(await dialog.locator('.schedule-bulk-preview').innerText(),/Учитель після зміни/)
 await dialog.getByRole('button',{name:'Скасувати',exact:true}).click()
 assert.equal(await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('safe-0')).teacher}),'Учитель до зміни')
 await openBulk();await dialog.getByRole('checkbox',{name:'Учитель',exact:true}).check();await dialog.getByRole('textbox',{name:'Учитель',exact:true}).fill('Учитель після зміни')
 await dialog.getByRole('checkbox',{name:'Підручник',exact:true}).check();await dialog.getByRole('combobox',{name:'Підручник',exact:true}).selectOption(seed.bookId)
 await page.screenshot({path:'tests/artifacts/schedule-bulk-preview.png',fullPage:true})
 await dialog.getByRole('button',{name:'Застосувати до 2'}).click();await dialog.waitFor({state:'hidden'})
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('safe-0')).teacher==='Учитель після зміни'})
 const changed=await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return await db.scheduleLessons.bulkGet(['safe-0','safe-1','safe-2'])})
 assert.ok(changed.slice(0,2).every(l=>l.replaceSubjectMaterials&&l.materials[0].bookId===seed.bookId));assert.equal(changed[2].teacher,'Учитель до зміни')
 // Keyboard focus outside the editor must not trigger schedule undo.
 await page.getByRole('button',{name:'Імпорт / експорт',exact:true}).focus();await page.keyboard.press('Control+z')
 assert.equal(await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('safe-0')).teacher}),'Учитель після зміни')
 await page.getByRole('button',{name:'Скасувати',exact:true}).click()
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('safe-0')).teacher==='Учитель до зміни'})
 await page.getByRole('button',{name:'Перенести',exact:true}).click()
 await dialog.locator('input[name=day][value="2"]').check();await dialog.getByRole('button',{name:'Застосувати',exact:true}).click();await dialog.waitFor({state:'hidden'})
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('safe-1')).dayOfWeek===2})
 const moved=await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return await db.scheduleLessons.bulkGet(['safe-0','safe-1','safe-2'])})
 assert.deepEqual(moved.map(l=>[l.dayOfWeek,l.lessonNumber]),[[2,1],[2,2],[1,1]])
 await page.getByRole('button',{name:'Скасувати',exact:true}).click()
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('safe-1')).dayOfWeek===1})
 const card=page.locator('.current-card');await card.getByRole('button',{name:'Матеріали та завдання до уроку'}).click();await card.getByRole('button',{name:'На сьогодні',exact:true}).click()
 await card.locator('.schedule-materials-today .lesson-material-card').waitFor();assert.equal(await page.getByRole('dialog').count(),0)
 await page.screenshot({path:'tests/artifacts/schedule-materials-day-inline.png',fullPage:true})
 await card.getByRole('button',{name:'До цього уроку',exact:true}).click();await card.locator('.lesson-material-card').first().waitFor()
 assert.match(await card.locator('.lesson-material-card').first().getAttribute('href'),/page=12/)
 // Controlled local responses exercise offline saving without downloading real books.
 await page.evaluate(async({uid,bookId})=>{
  const {db}=await import('/src/database/db.ts'),{downloadLessonBook}=await import('/src/services/scheduleMaterials.ts')
  const base=await db.books.get(bookId),book={...base,id:'download-safety',fileId:undefined,sourceType:'pdf-url',sourceUrl:location.origin+'/qa-download.pdf'}
  await db.books.add(book)
  const realFetch=window.fetch;let responseKind='pdf'
  window.fetch=async(input,init)=>{
   if(String(input)!==book.sourceUrl)return realFetch(input,init)
   if(init?.signal?.aborted)throw new DOMException('Aborted','AbortError')
   if(responseKind==='network')throw new TypeError('Simulated offline')
   return new Response(responseKind==='html'?'<html>login</html>':'%PDF-1.7\n%%EOF', {headers:{'content-type':'application/pdf',...(responseKind==='large'?{'content-length':String(129*1024*1024)}:{})}})
  }
  const before=await db.files.where('userId').equals(uid).count()
  const reject=async(signal=new AbortController().signal)=>{let failed=false;try{await downloadLessonBook(book,signal,()=>{})}catch{failed=true}if(!failed||await db.files.where('userId').equals(uid).count()!==before||(await db.books.get(book.id)).fileId)throw Error('Failed download left a file/link')}
  try {
   for(const kind of ['html','network','large']){responseKind=kind;await reject()}
   responseKind='pdf';await reject(AbortSignal.abort())
   const quota=()=>{throw new DOMException('Simulated quota','QuotaExceededError')};db.files.hook('creating',quota)
   try{await reject()}finally{db.files.hook('creating').unsubscribe(quota)}
   const progress=[];await downloadLessonBook(book,new AbortController().signal,n=>progress.push(n))
   const saved=await db.books.get(book.id);if(!saved.fileId||!(await db.files.get(saved.fileId))||progress.at(-1)!==100)throw Error('PDF not saved atomically')
   await downloadLessonBook(saved,new AbortController().signal,()=>{})
   if(await db.files.where('userId').equals(uid).count()!==before+1)throw Error('Existing PDF duplicated')
  }finally{window.fetch=realFetch}
 },seed)
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Materials card does not overflow mobile')
 assert.deepEqual(errors,[])
 console.log('PASS: UI import confirmations, bulk preview/cancel/apply/undo, scoped shortcut, inline lesson/day materials, mobile')
} catch(e) {await page.screenshot({path:'tests/artifacts/schedule-safety-failure.png',fullPage:true});throw e}
finally {await browser.close()}
