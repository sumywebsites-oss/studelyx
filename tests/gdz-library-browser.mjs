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
const open=async path=>{await page.goto(origin+'/#/'+path,{waitUntil:'domcontentloaded'})}
try{
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.clock.setFixedTime(new Date('2026-09-10T07:00:00Z'))
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>=3})
 const f=await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'GDZ library QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:true})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
  const other=await createUserProfile({name:'Other GDZ QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:true})
  const rows=await db.gdzBooks.where('userId').equals(uid).toArray(),books=await db.books.where('userId').equals(uid).toArray(),english=books.find(b=>b.subjectId==='english')
  await db.homework.add({id:'gdz-hw',userId:uid,subjectId:'english',bookId:english.id,title:'Practice English',description:'Read the dialogue and do the exercise.',exercise:'12',dueDate:'2026-09-11',status:'pending',attachments:[]})
  return {uid,other,english:english.id,exact:rows.filter(r=>r.editionKey).length,workbook:rows.find(r=>r.resourceKind==='workbook').id,textbook:rows.find(r=>r.editionKey==='english-styring-2025').id,physics:rows.find(r=>r.editionKey==='physics-bariakhtar-2025').id}
 })
 assert.equal(f.exact,10)
 // Simulate an old install: generic physics plus a missing workbook. Competing migrations remain idempotent.
 const migration=await page.evaluate(async f=>{
  const{db}=await import('/src/database/db.ts'),{syncDefaultGdzBooksForUser}=await import('/src/services/externalSources.ts')
  await db.gdzBooks.update(f.physics,{sourceUrl:'https://gdzonline.net/8_klas/',editionKey:undefined,resourceKind:undefined,displayMode:'external',createdAt:'legacy-date'})
  await db.gdzBooks.delete(f.workbook)
  await Promise.all(Array.from({length:8},()=>syncDefaultGdzBooksForUser(f.uid)))
  return {physics:await db.gdzBooks.get(f.physics),workbookCount:await db.gdzBooks.where('userId').equals(f.uid).filter(r=>r.resourceKind==='workbook').count(),again:await syncDefaultGdzBooksForUser(f.uid)}
 },f)
 assert.equal(migration.physics.editionKey,'physics-bariakhtar-2025');assert.equal(migration.physics.createdAt,'legacy-date');assert.equal(migration.workbookCount,1);assert.equal(migration.again,0)
 // Validation, safe updates, owner isolation and source+link transaction rollback.
 const service=await page.evaluate(async f=>{
  const{db}=await import('/src/database/db.ts'),{connectGdzBook,syncDefaultGdzBooksForUser,normalizeHttpUrl}=await import('/src/services/externalSources.ts')
  const input={userId:f.uid,subjectId:'english',bookId:f.english,sourceUrl:'https://gdzonline.net/902-english-8-jones-workbook.html'}
  const bad=[{...input,bookId:'bundled-english-'+f.other},{...input,sourceId:'vshkole-'+f.uid},{...input,resourceKind:'textbook'},{...input,sourceUrl:'javascript:alert(1)'},{...input,subjectId:'physics'},{...input,pageCount:0}]
  const rejects=[];for(const value of bad){try{await connectGdzBook(value);rejects.push(false)}catch{rejects.push(true)}}
  const original=await db.gdzBooks.get(f.physics);await db.gdzBooks.update(f.physics,{sourceUrl:'https://gdzonline.net/manual-physics',title:'Manual reference'})
  await syncDefaultGdzBooksForUser(f.uid);const kept=(await db.gdzBooks.get(f.physics)).sourceUrl;await db.gdzBooks.put(original)
  await db.gdzSources.update('gdzonline-'+f.uid,{enabled:false})
  let disabled=false;try{await connectGdzBook(input)}catch{disabled=true}
  await syncDefaultGdzBooksForUser(f.uid);const stillDisabled=(await db.gdzSources.get('gdzonline-'+f.uid)).enabled===false
  await db.gdzSources.update('gdzonline-'+f.uid,{enabled:true})
  const saved=await connectGdzBook(input),again=await connectGdzBook({...input,title:'Workbook reference'})
  const beforeSources=await db.gdzSources.count(),beforeRows=await db.gdzBooks.count(),put=db.gdzBooks.put.bind(db.gdzBooks)
  db.gdzBooks.put=async()=>{throw Error('QA write failure')};let failed=false
  try{await connectGdzBook({...input,sourceUrl:'https://gdz-rollback.example.org/book',resourceKind:'workbook'})}catch{failed=true}finally{db.gdzBooks.put=put}
  return{rejects,kept,disabled,stillDisabled,same:saved.id===again.id,kind:saved.resourceKind,failed,atomic:beforeSources===await db.gdzSources.count()&&beforeRows===await db.gdzBooks.count(),normalized:normalizeHttpUrl('example.org/page?x=1#section')}
 },f)
 assert.ok(service.rejects.every(Boolean));assert.equal(service.kept,'https://gdzonline.net/manual-physics');assert.ok(service.disabled&&service.stillDisabled&&service.same&&service.failed&&service.atomic);assert.equal(service.kind,'workbook');assert.equal(service.normalized,'https://example.org/page?x=1#section')
 await open('answers?tab=online');await page.locator('.gdz-library').waitFor();await page.locator('[data-gdz-selected]').waitFor()
 assert.equal(await page.locator('.gdz-library .source-picker').count(),0)
 assert.equal(await page.locator('[data-gdz-group]').count(),19)
 await page.getByRole('combobox',{name:'Предмет ГДЗ',exact:true}).selectOption('english')
 assert.equal(await page.locator('[data-gdz-group]').count(),2)
 await page.locator('[data-kind=workbook]').click();await page.locator('[data-gdz-selected="'+f.workbook+'"]').waitFor()
 assert.equal(await page.locator('[data-kind=workbook] img').count(),0,'workbook never wears the textbook cover')
 await page.reload();await page.locator('[data-gdz-selected="'+f.workbook+'"]').waitFor()
 await page.screenshot({path:'tests/artifacts/gdz-library-desktop.png',fullPage:true})
 // Source variants stay inside the chosen book; exact page and generic catalog are visibly different.
 await page.locator('[data-gdz-group="book:'+f.english+':textbook"]').click()
 await page.getByRole('combobox',{name:'Джерело ГДЗ',exact:true}).selectOption(f.textbook)
 await page.locator('[data-gdz-selected="'+f.textbook+'"]').waitFor()
 await page.locator('.external-study-viewer').waitFor()
 assert.equal(await page.locator('.external-study-viewer iframe').count(),0,'external page waits for an explicit click')
 assert.match(await page.locator('.external-study-policy').innerText(),/Обмеження джерела не обходяться/)
 const catalogOption=await page.getByRole('combobox',{name:'Джерело ГДЗ',exact:true}).locator('option').filter({hasText:'каталог'}).first().getAttribute('value')
 await page.getByRole('combobox',{name:'Джерело ГДЗ',exact:true}).selectOption(catalogOption)
 await page.locator('[data-gdz-selected="'+catalogOption+'"]').waitFor()
 await page.locator('.online-workspace-actions').getByRole('link',{name:'Знайти в каталозі',exact:true}).waitFor()
 // A bad/deleted/foreign deep link cannot open some other student's or another book's answers.
 await open('answers?tab=online&gdz=gdz-ister-algebra-'+f.other)
 await page.getByText('Ця прив’язка недоступна',{exact:true}).waitFor();assert.equal(await page.locator('[data-gdz-selected]').count(),0)
 await open('homework?task=gdz-hw');await page.getByRole('dialog').waitFor();await page.locator('.hw-gdz-resources a').first().waitFor()
 assert.equal(await page.locator('.hw-gdz-resources a').count(),2)
 await page.locator('.hw-gdz-resources a').filter({hasText:'Workbook'}).click();await page.locator('[data-gdz-selected="'+f.workbook+'"]').waitFor()
 // Focus opens the external reference inline and keeps its current session.
 const session=await page.evaluate(async uid=>{const{startFocusSession}=await import('/src/services/focusSessions.ts');return await startFocusSession(uid,['gdz-hw'])},f.uid)
 await open('homework/focus?session='+session.id);await page.locator('.focus-page').waitFor();await page.locator('.hw-gdz-resources a').first().waitFor()
 assert.equal(await page.locator('.hw-gdz-resources a').count(),2)
 const workbookLink=page.locator('.hw-gdz-resources > a').filter({hasText:'Workbook'})
 await workbookLink.click();await page.locator('.hw-gdz-resources .external-study-viewer').waitFor()
 assert.equal(await workbookLink.getAttribute('aria-expanded'),'true')
 assert.equal(await page.locator('.hw-gdz-resources iframe').count(),0,'opening a reference does not load a remote frame without consent')
 assert.ok(await page.locator('.focus-page').isVisible());assert.ok(page.url().includes('session='+session.id))
 await workbookLink.click();await page.locator('.hw-gdz-resources .external-study-viewer').waitFor({state:'hidden'})
 assert.equal(await workbookLink.getAttribute('aria-expanded'),'false')
 assert.equal(await page.evaluate(async id=>{const{db}=await import('/src/database/db.ts');return(await db.focusSessions.get(id)).currentId},session.id),'gdz-hw')
 // Source disabling and parental restrictions apply immediately to task links too.
 await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');await db.gdzSources.update('gdzonline-'+uid,{enabled:false})},f.uid)
 await page.waitForFunction(()=>document.querySelectorAll('.hw-gdz-resources a').length===1)
 await page.evaluate(async uid=>{const{saveParentalControl}=await import('/src/services/parentalControl.ts');await saveParentalControl(uid,{enabled:true,blockCommunity:false,blockOnlineAnswers:true},'123456')},f.uid)
 await page.waitForFunction(()=>!document.querySelector('.hw-gdz-resources'))
 await open('answers?tab=online&gdz='+f.workbook);await page.locator('.parental-gate').waitFor();assert.equal(await page.locator('[data-gdz-selected]').count(),0)
 await page.evaluate(async uid=>{const{saveParentalControl}=await import('/src/services/parentalControl.ts'),{db}=await import('/src/database/db.ts');await saveParentalControl(uid,{enabled:false,blockCommunity:false,blockOnlineAnswers:false},'','123456');await db.gdzSources.update('gdzonline-'+uid,{enabled:true})},f.uid)
 await page.locator('[data-gdz-selected="'+f.workbook+'"]').waitFor()
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'tests/artifacts/gdz-library-mobile.png',fullPage:true})
 assert.ok(await page.locator('.gdz-library').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'mobile no library overflow')
 await page.getByRole('button',{name:'Додати посилання',exact:true}).first().click();await page.getByRole('dialog').waitFor()
 await page.getByRole('dialog').locator('[name=sourceUrl]').fill('https://gdzonline.net/902-english-8-jones-workbook.html')
 await page.getByRole('dialog').locator('[name=subjectId]').selectOption('physics')
 await page.getByRole('dialog').getByRole('button',{name:'Додати посилання',exact:true}).click()
 await page.getByRole('dialog').getByRole('alert').waitFor()
 await page.getByRole('dialog').locator('[name=subjectId]').selectOption('english')
 await page.getByRole('dialog').locator('[name=bookId]').selectOption(f.english)
 await page.getByRole('dialog').getByRole('button',{name:'Додати посилання',exact:true}).click()
 await page.getByRole('dialog').waitFor({state:'hidden'});await page.locator('[data-gdz-selected="'+f.workbook+'"]').waitFor()
 await page.setViewportSize({width:1440,height:1050})
 await page.evaluate(()=>document.documentElement.style.fontSize='24px')
 assert.ok(await page.locator('.gdz-library').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'large text no library overflow')
 await page.evaluate(()=>document.documentElement.style.fontSize='')
 // Existing built-in algebra viewer still pans, zooms and navigates; synthetic image, no remote content copied.
 await page.route('https://gdzonline.net/uploads/book/**',r=>r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1500"><rect width="1000" height="1500" fill="white"/><text x="80" y="150" font-size="60">QA image</text></svg>'}))
 await open('answers?tab=online&gdz=gdz-ister-algebra-'+f.uid)
 await page.locator('.answer-image-open img').waitFor();await page.locator('.answer-image-open').click();await page.getByRole('dialog').waitFor()
 await page.getByRole('slider',{name:'Масштаб зображення'}).fill('200')
 await page.waitForFunction(()=>document.querySelector('.answer-image-zoom-stage')?.classList.contains('is-zoomed'))
 const stage=page.locator('.answer-image-zoom-stage'),box=await stage.boundingBox()
 await page.mouse.move(box.x+box.width*.7,box.y+150);await page.mouse.down();await page.mouse.move(box.x+box.width*.3,box.y+80,{steps:8});await page.mouse.up()
 assert.ok(await stage.evaluate(n=>n.scrollLeft>20),'zoomed image pans with mouse')
 assert.equal(await page.getByRole('button',{name:'Скопіювати текст',exact:true}).count(),0,'no invented text layer on images')
 await page.getByRole('dialog').getByRole('button',{name:'Наступна відповідь',exact:true}).click()
 await page.getByRole('dialog').getByText('Відповідь · №4–6',{exact:true}).waitFor();await page.keyboard.press('Escape')
 await open('answers?tab=online&gdz='+f.workbook);await page.locator('[data-gdz-selected="'+f.workbook+'"]').waitFor()
 const portable=await page.evaluate(async f=>{const{exportFullBackup}=await import('/src/services/backup.ts');const data=await exportFullBackup();return data.gdzBooks.find(b=>b.id===f.workbook)},f)
 assert.equal(portable.editionKey,'english-jones-workbook-2025');assert.equal(portable.resourceKind,'workbook')
 await page.evaluate(async other=>{const{useAppStore}=await import('/src/store/useAppStore.ts');await useAppStore.getState().selectUser(other)},f.other)
 await page.getByText('Ця прив’язка недоступна',{exact:true}).waitFor();assert.equal(await page.locator('[data-gdz-selected]').count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS GDZ: exact editions, idempotent migration, manual links, transaction rollback, unified UI, deep links, Homework/Focus, parental/source controls, mobile and backup metadata')
}catch(error){await page.screenshot({path:'tests/artifacts/gdz-library-failure.png',fullPage:true}).catch(()=>{});throw error}
finally{await browser.close()}
