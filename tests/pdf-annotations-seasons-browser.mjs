import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1050},reducedMotion:'no-preference'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
const go=path=>page.evaluate(hash=>location.hash=hash,'#'+path)
const stream='BT /F1 24 Tf 50 600 Td (Hello notebook. Highlight this text.) Tj ET'
const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`});const xref=pdf.length;pdf+='xref\n0 8\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n ').join('\n')+'\ntrailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF'
const active=()=>page.locator('.reader-material-panel:not([hidden]),.reader-layout:not([hidden])').filter({has:page.locator('.pdf-reader-shell')}).last()
const layer=()=>active().locator('.pdf-annotations > svg').first()
const tool=name=>active().locator('.pdf-annotation-toolbar').getByRole('button',{name,exact:true})
const shortcut=async(keys,label)=>{await page.waitForFunction(label=>Array.from(document.querySelectorAll('.pdf-annotation-toolbar button')).some(n=>n.getClientRects().length&&n.getAttribute('aria-label')===label&&!n.disabled),label);await page.keyboard.press(keys)}
const draw=async()=>{await layer().evaluate(n=>n.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));const box=await layer().boundingBox();await page.mouse.move(box.x+box.width*.2,box.y+box.height*.38);await page.mouse.down();await page.mouse.move(box.x+box.width*.6,box.y+box.height*.45,{steps:15});await page.mouse.up()}
const count=async(n,kind='book')=>waitForData(page,async({n,kind})=>{const{db}=await import('/src/database/db.ts');const row=await(kind==='book'?db.books:db.notebooks).get(kind==='book'?'annotation-book':'annotation-notebook');return Object.values(row.pdfAnnotations??{}).flat().length===n},{n,kind})
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-09-24T12:00:00Z'))
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const f=await page.evaluate(async pdf=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Пометки QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false})
  const sid='settings-'+uid;await db.settings.update(sid,{fontFamily:'Inter',interfaceSounds:false,reducedMotion:false})
  await db.files.add({id:'annotation-file',userId:uid,name:'QA.pdf',type:'application/pdf',data:new Blob([pdf],{type:'application/pdf'}),size:pdf.length,createdAt:new Date().toISOString()})
  await db.books.add({id:'annotation-book',userId:uid,subjectId:'algebra',titleUk:'Тест PDF',titleRu:'Тест PDF',author:'QA',year:2026,grade:8,color:'#6284fa',descriptionUk:'',descriptionRu:'',fileId:'annotation-file',sourceType:'local',pageCount:2,currentPage:1,progress:0})
  await db.notebooks.add({id:'annotation-notebook',userId:uid,subjectId:'algebra',title:'Печатная QA',kind:'printed',pages:[],fileIds:['annotation-file'],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid);localStorage.setItem('study8-reader-mode','page');return{uid,sid}
 },pdf)
 await go('/books/annotation-book');await layer().waitFor();await active().getByRole('button',{name:'Записи и рисунки',exact:true}).click()
 await tool('Ручка').click();await draw();await count(1)
 await tool('Маркер').click();await draw();await count(2)
 await tool('Отменить пометку').click();await count(1);await tool('Повторить пометку').click();await count(2)
 await tool('Текст').click();let box=await layer().boundingBox();await page.mouse.click(box.x+box.width*.2,box.y+box.height*.55)
 await active().getByRole('textbox',{name:'Текст на странице'}).fill('Моё решение: x = 4');await page.keyboard.press('Control+z');await count(2);assert.equal(await active().locator('.pdf-annotations[data-tool=text]').count(),1);await active().getByRole('textbox',{name:'Текст на странице'}).fill('Моё решение: x = 4');await active().getByRole('button',{name:'Добавить',exact:true}).click();await count(3)
 await tool('Чтение').click();await active().getByRole('button',{name:'Выделение текста',exact:true}).click()
 await active().locator('.pdf-text-layer span').first().waitFor()
 await active().locator('.pdf-text-layer span').first().evaluate(node=>{const r=document.createRange();r.selectNodeContents(node);getSelection().removeAllRanges();getSelection().addRange(r);document.dispatchEvent(new Event('selectionchange'))})
 await active().getByRole('button',{name:'Выделить маркером',exact:true}).click();await count(4)
 await shortcut('Control+z','Отменить пометку');await count(3);await shortcut('Control+Shift+z','Повторить пометку');await count(4)
 await shortcut('Control+z','Отменить пометку');await count(3);await shortcut('Control+y','Повторить пометку');await count(4)
 await page.screenshot({path:'tests/artifacts/pdf-annotations-desktop.png'})
 await active().getByRole('button',{name:'Выделение текста',exact:true}).click()
 await page.keyboard.press('KeyP');assert.equal(await tool('Ручка').getAttribute('aria-pressed'),'true');await page.keyboard.press('Escape');assert.equal(await tool('Чтение').getAttribute('aria-pressed'),'true')
 await active().locator('.pdf-reader-toolbar').getByRole('button',{name:'Следующая страница',exact:true}).click()
 await active().locator('.pdf-annotations[data-page="2"]').waitFor();assert.equal(await active().locator('[data-mark]').count(),0)
 await active().locator('.pdf-reader-toolbar').getByRole('button',{name:'Предыдущая страница',exact:true}).click();await active().locator('.pdf-annotations[data-page="1"] [data-mark]').first().waitFor()
 await active().getByRole('button',{name:'Увеличить',exact:true}).click();assert.equal(await active().locator('[data-mark]').count(),4)
 await tool('Ластик').click();await active().locator('text[data-mark]').click();await count(3);await tool('Отменить пометку').click();await count(4)
 await page.reload({waitUntil:'domcontentloaded'});await layer().waitFor();await active().locator('text[data-mark]').waitFor();assert.equal(await active().locator('[data-mark]').count(),4)
 await page.locator('.reader-material-switch').getByRole('button',{name:'Печатная тетрадь',exact:true}).click();await page.locator('.reader-material-panel:not([hidden])').getByRole('button',{name:'Открыть',exact:true}).click();await layer().waitFor()
 assert.equal(await active().locator('[data-mark]').count(),0);await active().getByRole('button',{name:'Записи и рисунки',exact:true}).click();await tool('Ручка').click();await draw();await count(1,'notebook')
 const checks=await page.evaluate(async f=>{
  const{db}=await import('/src/database/db.ts'),{changePdfAnnotations}=await import('/src/services/pdfAnnotations.ts'),{exportFullBackup}=await import('/src/services/backup.ts'),{createProfileSnapshot}=await import('/src/services/sync.ts'),{saveNotebook}=await import('/src/services/notebooks.ts')
  const notebook=await db.notebooks.get('annotation-notebook'),book=await db.books.get('annotation-book'),key=Object.keys(book.pdfAnnotations)[0],mark=book.pdfAnnotations[key][0]
  await saveNotebook(f.uid,'algebra',{title:'Печатная QA исправлено',kind:'printed',pages:[]},[],notebook)
  let foreign=false,stale=false;try{await changePdfAnnotations({userId:'foreign',kind:'book',id:book.id,fileId:book.fileId},key,{add:[],remove:[mark.id]})}catch{foreign=true}
  try{await changePdfAnnotations({userId:f.uid,kind:'book',id:book.id,fileId:'different'},key,{add:[],remove:[mark.id]})}catch{stale=true}
  const backup=await exportFullBackup(),snapshot=await createProfileSnapshot(f.uid)
  return{foreign,stale,book:Object.values(backup.books.find(b=>b.id===book.id).pdfAnnotations).flat().length,notebook:Object.values(backup.notebooks[0].pdfAnnotations).flat().length,sync:Object.values(snapshot.tables.books[0].pdfAnnotations).flat().length}
 },f)
 assert.deepEqual(checks,{foreign:true,stale:true,book:4,notebook:1,sync:4})
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>Array.from(document.querySelectorAll('.pdf-annotation-toolbar')).filter(n=>n.getClientRects().length).every(n=>n.scrollWidth<=n.clientWidth+1));await page.screenshot({path:'tests/artifacts/pdf-annotations-mobile.png'});await page.setViewportSize({width:1440,height:1050})
 await go('/');await page.locator('.season-particles[data-running=true]').waitFor()
 for(let y=100;y<900;y+=120)for(let x=100;x<1400;x+=150)await page.mouse.move(x,y)
 assert.ok(Number(await page.locator('.season-particles').getAttribute('data-deflections'))>0)
 await page.getByRole('button',{name:'Серия посещений',exact:true}).click();const pop=page.getByRole('dialog',{name:'Серия посещений',exact:true});await pop.waitFor()
 assert.ok(await pop.evaluate(n=>{const b=n.getBoundingClientRect();return n.contains(document.elementFromPoint(b.x+b.width/2,b.bottom-10))}),'popover is not clipped or covered')
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.streak-popover')).opacity==='1');await page.screenshot({path:'tests/artifacts/season-particles-streak.png'});await page.keyboard.press('Escape');await pop.waitFor({state:'hidden'})
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Серия посещений',exact:true}).click();await pop.waitFor();assert.ok(await pop.evaluate(n=>{const b=n.getBoundingClientRect();return b.x>=0&&b.right<=innerWidth&&b.bottom<=innerHeight}));await page.keyboard.press('Escape')
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('.season-particles').dataset.running==='false')
 await page.emulateMedia({reducedMotion:'no-preference'});await page.locator('.season-particles[data-running=true]').waitFor()
 await go('/settings?section=appearance');await page.locator('[data-setting=season-effects]').getByRole('switch').uncheck();await page.locator('.appearance-save-bar .primary-button').click()
 await waitForData(page,async sid=>{const{db}=await import('/src/database/db.ts');return(await db.settings.get(sid)).seasonalEffects===false},f.sid)
 await go('/');await page.locator('.dashboard-season-label').waitFor();assert.equal(await page.locator('.season-particles').count(),0)
 assert.deepEqual(errors,[]);console.log('PASS: PDF drawing/marker/text/text highlight, undo/redo/eraser, zoom/page/reload, notebook isolation, backups/snapshot, ownership; particles react and disable; streak popover fits desktop/mobile')
}catch(error){await page.screenshot({path:'tests/artifacts/pdf-annotations-failure.png',fullPage:true});throw error}finally{await browser.close()}
