import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { waitForData } from './browserWait.mjs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const origin = process.env.STUDY_TEST_URL || 'http://127.0.0.1:5197'
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', acceptDownloads: true })
await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>','','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
for (const i of [3,5]) { const stream = 'BT /F1 24 Tf 50 600 Td (Notebook QA page '+i+') Tj ET'; objects[i]='<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream' }
let pdf='%PDF-1.4\n', offsets=[0]
objects.forEach((object,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+object+'\nendobj\n'})
const xref=Buffer.byteLength(pdf);pdf+='xref\n0 8\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n ').join('\n')+'\ntrailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF'
const page = await context.newPage(), errors=[]
let accept=true
page.on('pageerror',error=>errors.push(error.message)); page.on('dialog',dialog=>accept?dialog.accept():dialog.dismiss()); page.setDefaultTimeout(20000)
const go=path=>page.evaluate(hash=>location.hash=hash,'#'+path)
await mkdir('tests/artifacts',{recursive:true})
try {
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000})
 const f=await page.evaluate(async pdf=>{
  const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Notebook QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false})
  const settings=await db.settings.where('userId').equals(uid).first();await db.settings.update(settings.id,{fontFamily:'Inter',lessonNotifications:false,homeworkNotifications:false,sidebarAutoHide:true})
  await db.files.add({id:'book-pdf',userId:uid,name:'algebra.pdf',type:'application/pdf',data:new Blob([pdf],{type:'application/pdf'}),size:pdf.length,createdAt:new Date().toISOString()})
  await db.books.add({id:'qa-book',userId:uid,subjectId:'algebra',titleUk:'Алгебра QA',titleRu:'Алгебра QA',author:'QA Author',year:2025,publisher:'QA Press',bookLanguage:'Українська',grade:8,color:'#6284fa',fileId:'book-pdf',sourceType:'local',pageCount:2,currentPage:1,progress:0,descriptionUk:'Учебник для проверки',descriptionRu:'Учебник для проверки'})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid);useAppStore.getState().toggleSidebar();localStorage.setItem('study8-reader-mode','page')
  return {uid,sid:settings.id}
 },pdf)
 await go('/books/qa-book');await page.locator('.pdf-page-content > canvas').first().waitFor()
 await page.locator('.reader-material-switch').getByRole('button',{name:'Обычная тетрадь',exact:true}).click()
 let panel=page.locator('.reader-material-panel:not([hidden])')
 await panel.getByRole('button',{name:'Добавить тетрадь',exact:true}).click()
 let editor=page.getByRole('dialog');await editor.getByLabel('Название',{exact:true}).fill('Мои решения')
 await editor.getByLabel('Страница 1',{exact:true}).fill('Первое решение\nx = 4')
 await editor.getByRole('button',{name:'Страница',exact:true}).click();await editor.getByLabel('Страница 2',{exact:true}).fill('Второе решение')
 await editor.locator('form').evaluate(form=>{form.requestSubmit();form.requestSubmit()})
 await editor.waitFor({state:'hidden'});await panel.locator('article.notebook-paper').getByText('Первое решение',{exact:false}).waitFor()
 assert.equal(await panel.locator('.notebook-grid > article').count(),1)
 await panel.getByRole('button',{name:'Следующая страница тетради',exact:true}).click();await panel.locator('article.notebook-paper').getByText('Второе решение').waitFor()
 await page.locator('.reader-material-switch').getByRole('button',{name:'Учебник',exact:true}).click();await page.locator('.reader-layout:not([hidden]) canvas').first().waitFor()
 await page.locator('.reader-material-switch').getByRole('button',{name:'Обычная тетрадь',exact:true}).click();await panel.locator('article.notebook-paper').getByText('Второе решение').waitFor()
 const downloading=page.waitForEvent('download');await panel.getByRole('button',{name:'Скачать копию тетради',exact:true}).click()
 const archive=await JSZip.loadAsync(await readFile(await(await downloading).path()));assert.match(await archive.file('notebook.txt').async('string'),/Первое решение/)
 await panel.getByRole('button',{name:'Редактировать тетрадь',exact:true}).click();editor=page.getByRole('dialog');await editor.getByLabel('Название',{exact:true}).fill('Мои решения · исправлено');await editor.getByRole('button',{name:'Сохранить тетрадь',exact:true}).click();await editor.waitFor({state:'hidden'})
 await page.locator('.reader-material-switch').getByRole('button',{name:'Печатная тетрадь',exact:true}).click();panel=page.locator('.reader-material-panel:not([hidden])')
 await panel.getByRole('button',{name:'Добавить тетрадь',exact:true}).click();editor=page.getByRole('dialog');await editor.getByLabel('Название',{exact:true}).fill('Печатная алгебра');await editor.locator('.notebook-file-drop input[type=file]').setInputFiles({name:'workbook.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdf)});await editor.getByRole('button',{name:'Сохранить тетрадь',exact:true}).click();await editor.waitFor({state:'hidden'})
 await panel.locator('.pdf-page-content > canvas').first().waitFor();await page.screenshot({path:'tests/artifacts/notebook-pdf-desktop.png'})
 const checks=await page.evaluate(async f=>{
  const {db}=await import('/src/database/db.ts'),{saveNotebook}=await import('/src/services/notebooks.ts'),{moveToTrash,restoreTrashItem}=await import('/src/services/trash.ts'),{exportFullBackup,importFullBackup}=await import('/src/services/backup.ts'),{createProfileSnapshot}=await import('/src/services/sync.ts')
  const notebook=await db.notebooks.where('userId').equals(f.uid).filter(n=>n.kind==='printed').first();const originalFile=await db.files.get(notebook.fileIds[0])
  const trashId=await moveToTrash(f.uid,'notebooks',[notebook.id],notebook.title,'ru',false);const removed=!(await db.notebooks.get(notebook.id))&&!(await db.files.get(originalFile.id));await restoreTrashItem(trashId,f.uid)
  const restored=await db.files.get(originalFile.id),backup=await exportFullBackup(),snapshot=await createProfileSnapshot(f.uid)
  let isolated=false,invalid=false,stale=false
  try{await saveNotebook('foreign','algebra',{title:'Bad',kind:'digital',pages:['bad']},[])}catch{isolated=true}
  try{await saveNotebook(f.uid,'algebra',{title:'Bad',kind:'printed',pages:[]},[new File(['bad'],'bad.pdf',{type:'application/pdf'})])}catch{invalid=true}
  await saveNotebook(f.uid,'algebra',{...notebook,title:'Печатная алгебра'},[],notebook)
  try{await saveNotebook(f.uid,'algebra',{...notebook,title:'Stale'},[],notebook)}catch{stale=true}
  await importFullBackup(new File([JSON.stringify(backup)],'qa-backup.json',{type:'application/json'}))
  const backupRestore=(await db.notebooks.where('userId').equals(f.uid).count())===2 && (await(await db.files.get(originalFile.id)).data.text())===(await originalFile.data.text())
  return {removed,restored:(await restored.data.text())===(await originalFile.data.text()),backup:backup.notebooks.length,backupRestore,snapshot:snapshot.tables.notebooks.length,attachment:snapshot.files.some(file=>file.id===originalFile.id),isolated,invalid,stale}
 },f)
 assert.deepEqual(checks,{removed:true,restored:true,backup:2,backupRestore:true,snapshot:2,attachment:true,isolated:true,invalid:true,stale:true})
 await page.locator('.reader-actions').getByRole('button',{name:'Карточка учебника',exact:true}).click();editor=page.getByRole('dialog');await editor.getByText('QA Press',{exact:true}).waitFor()
 const pdfDownload=page.waitForEvent('download');await editor.getByRole('button',{name:'Скачать PDF',exact:true}).click();assert.match((await readFile(await(await pdfDownload).path())).toString(),/^%PDF-/)
 await editor.getByRole('button',{name:'Данные книги / PDF',exact:true}).click();editor=page.getByRole('dialog');await editor.locator('[name=year]').fill('2026');await editor.locator('[name=publisher]').fill('Новое издательство');await editor.getByRole('button',{name:'Сохранить',exact:true}).click();await editor.waitFor({state:'hidden'})
 await go('/');await page.locator('.dashboard-page').waitFor();assert.equal(await page.locator('.hero-search').count(),0);assert.equal(await page.locator('.top-search').count(),1)
 // Hidden rail reserves only a narrow edge. Pointer and keyboard can reveal it.
 await page.mouse.move(800,400);await page.locator('.sidebar-auto-hide').waitFor();assert.ok((await page.locator('#main-sidebar').boundingBox()).x < -50)
 await page.mouse.move(2,500);await page.waitForFunction(()=>document.querySelector('#main-sidebar').getBoundingClientRect().x>=-1)
 await page.mouse.move(35,500);assert.ok((await page.locator('#main-sidebar').boundingBox()).x>=-1)
 await page.mouse.move(800,400);await page.waitForFunction(()=>document.querySelector('#main-sidebar').getBoundingClientRect().x < -50)
 await page.locator('.sidebar-reveal-handle').focus();await page.waitForFunction(()=>document.querySelector('#main-sidebar').getBoundingClientRect().x>=-1)
 await page.evaluate(async f=>{const{db}=await import('/src/database/db.ts');document.activeElement.blur();await db.settings.update(f.sid,{sidebarPosition:'right'})},f)
 await page.locator('.sidebar-position-right').waitFor()
 await page.mouse.move(1438,500);await page.waitForFunction(()=>document.querySelector('#main-sidebar').getBoundingClientRect().right<=innerWidth+1)
 await page.evaluate(async f=>{const{db}=await import('/src/database/db.ts');await db.settings.update(f.sid,{sidebarAutoHide:false,sidebarPosition:'left'})},f);await page.waitForFunction(()=>!document.querySelector('.sidebar-auto-hide'));assert.ok((await page.locator('#main-sidebar').boundingBox()).x>=-1)
 await go('/homework');await page.getByRole('button',{name:'Добавить задание',exact:true}).first().click();editor=page.getByRole('dialog');await editor.getByRole('button',{name:/Сохранить/,exact:false}).last().click();await editor.waitFor({state:'hidden'})
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.homework.where('userId').equals(uid).count())===1},f.uid)
 await go('/subjects?subject=algebra');await page.locator('.notebook-section').waitFor();await page.setViewportSize({width:390,height:844});await page.locator('.notebook-section').scrollIntoViewIfNeeded();assert.ok(await page.locator('.notebook-section').evaluate(n=>n.scrollWidth<=n.clientWidth+1));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'tests/artifacts/notebooks-mobile.png'})
 assert.deepEqual(errors,[])
 console.log('PASS: notebooks CRUD, text pagination, inline PDF, tab state, metadata, downloads, backup/sync inclusion, trash restore, invalid/stale/foreign guards, sidebar reveal on both edges/keyboard/off, optional homework, one search, mobile layout.')
} catch(error) { await page.screenshot({path:'tests/artifacts/notebooks-failure.png'});console.error(errors);throw error } finally { await context.close();await browser.close() }
