import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {PDFDocument} from 'pdf-lib'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5173'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--mute-audio']})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(25000)
const editor=()=>page.locator('.personal-answer-editor'),go=async path=>page.evaluate(path=>{location.hash='#'+path},path)
try{
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const uid=await createUserProfile({name:'Draft attachments QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await db.settings.update('settings-'+uid,{interfaceSounds:false,seasonalEffects:false});useAppStore.getState().setDefaultUserId(uid);await useAppStore.getState().selectUser(uid);return uid})
 await go('/answers');await page.getByRole('button',{name:'Добавить ответ',exact:true}).click();await editor().locator('[name=exercise]').fill('Черновик с файлами')
 await editor().getByRole('button',{name:/Решение/}).click();await editor().locator('[name=answer]').fill('Ответ: 42, не потерять при выходе')
 const pdf=await PDFDocument.create();pdf.addPage([300,300]).drawText('Answer page 1',{x:20,y:240});pdf.addPage([300,300]).drawText('Answer page 2',{x:20,y:240})
 await editor().getByLabel('Файлы решения',{exact:true}).setInputFiles([{name:'solution.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())},{name:'photo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jw5kAAAAASUVORK5CYII=','base64')}])
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.answerDrafts.where('userId').equals(uid).first())?.fields.attachmentIds.length===2},uid)
 // Browser Back, not just closing the modal, must leave recoverable content.
 await page.goBack();await editor().waitFor({state:'hidden'});await go('/answers');await page.locator('.personal-answer-drafts').getByRole('button',{name:/^Черновик с файлами ·/}).click()
 await editor().getByRole('button',{name:/Решение/}).click();assert.equal(await editor().locator('[name=answer]').inputValue(),'Ответ: 42, не потерять при выходе')
 assert.equal(await editor().locator('.answer-attachment-item').count(),2)
 await page.reload();await page.locator('.personal-answer-drafts').getByRole('button',{name:/^Черновик с файлами ·/}).click();await editor().getByRole('button',{name:/Решение/}).click()
 await editor().getByRole('button',{name:'Открыть вложение: solution.pdf',exact:true}).click();const preview=page.getByRole('dialog',{name:'solution.pdf',exact:true});await preview.locator('canvas').first().waitFor();await page.keyboard.press('Escape');await preview.waitFor({state:'hidden'})
 await editor().getByRole('button',{name:'Открыть вложение: photo.png',exact:true}).click();const image=page.getByRole('dialog',{name:'photo.png',exact:true});await image.getByRole('button',{name:'Увеличить фото',exact:true}).click();await image.getByText('125%',{exact:true}).waitFor();await page.keyboard.press('Escape');await image.waitFor({state:'hidden'})
 await editor().screenshot({path:'tests/artifacts/personal-answer-draft-attachments.png'});await editor().getByRole('button',{name:'Сохранить',exact:true}).click();await editor().waitFor({state:'hidden'})
 const saved=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return db.answers.where('userId').equals(uid).first()},uid)
 assert.equal(saved.attachmentIds.length,2);assert.equal(await page.locator('.personal-answer-drafts').count(),0)
 await page.getByRole('button',{name:'Показать решение',exact:true}).click();assert.equal(await page.locator('.personal-answer-reader .answer-attachment-item').count(),2)
 const checks=await page.evaluate(async({uid,saved})=>{
  const{db}=await import('/src/database/db.ts'),{exportFullBackup}=await import('/src/services/backup.ts'),{createProfileSnapshot}=await import('/src/services/sync.ts'),{createAnswerPackage}=await import('/src/services/personalAnswersModel.ts'),{moveToTrash,restoreTrashItem}=await import('/src/services/trash.ts')
  const backup=await exportFullBackup(),snapshot=await createProfileSnapshot(uid),pkg=createAnswerPackage([saved],await db.subjects.toArray(),[])
  const trashId=await moveToTrash(uid,'answers',[saved.id],'Attachment QA','ru',false),trash=await db.trash.get(trashId)
  const removed=!(await db.answers.get(saved.id));await restoreTrashItem(trashId,uid)
  return {backupFiles:backup.files.filter(f=>saved.attachmentIds.includes(f.id)).length,syncFiles:snapshot.files.filter(f=>saved.attachmentIds.includes(f.id)).length,portableIds:pkg.answers[0].attachmentIds,trashFiles:trash.payload.files.length,removed,restored:(await db.files.bulkGet(saved.attachmentIds)).every(f=>f?.data instanceof Blob)}
 },{uid,saved})
 assert.deepEqual(checks,{backupFiles:2,syncFiles:2,portableIds:undefined,trashFiles:2,removed:true,restored:true})
 // A stale recovered draft cannot silently overwrite a newer answer.
 await page.getByRole('button',{name:'Редактировать ответ',exact:true}).click();await editor().locator('[name=exercise]').fill('Восстановленное редактирование');await page.keyboard.press('Escape');await editor().waitFor({state:'hidden'})
 await page.evaluate(async id=>{const{db}=await import('/src/database/db.ts');await db.answers.update(id,{answer:'Более новая запись',updatedAt:new Date().toISOString()})},saved.id)
 await page.locator('.personal-answer-drafts').getByRole('button',{name:/^Восстановленное редактирование ·/}).click();await editor().getByRole('button',{name:'Сохранить',exact:true}).click();await editor().getByRole('alert').filter({hasText:/Запись или профиль изменились/}).waitFor();await page.keyboard.press('Escape');await editor().waitFor({state:'hidden'})
 await page.locator('.personal-answer-drafts').getByRole('button',{name:'Удалить черновик: Восстановленное редактирование',exact:true}).click();await page.locator('.personal-answer-drafts').waitFor({state:'hidden'})
 // Unsafe attachment bytes are rejected before any storage mutation.
 const rejected=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts'),{addAnswerAttachments}=await import('/src/services/answerAttachments.ts');const before=await db.files.count();let rejected=false;try{await addAnswerAttachments(uid,[],[new File(['<script>alert(1)</script>'],'fake.pdf',{type:'application/pdf'})])}catch{rejected=true}return rejected&&before===await db.files.count()},uid);assert.equal(rejected,true)
 // Atomic revisions and interrupted-write recovery, independent of UI timing.
 const recovery=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts'),{answerDraftSession,recoverAnswerDrafts}=await import('/src/services/answerDrafts.ts');const fields={subjectId:'algebra',bookId:'',exercise:'Recover',page:'',condition:'',answer:'One',steps:[],explanation:'',note:'',attachmentIds:[]};const s=answerDraftSession(uid,'ru');await s.write(fields);const first=await db.answerDrafts.get(s.id),a=answerDraftSession(uid,'ru',undefined,first),b=answerDraftSession(uid,'ru',undefined,first);await a.write({...fields,answer:'Newer'});let conflict=false;try{await b.write({...fields,answer:'Other window'})}catch{conflict=true}await recoverAnswerDrafts(uid);const drafts=await db.answerDrafts.where('userId').equals(uid).toArray();return {conflict,newer:drafts.some(d=>d.fields.answer==='Newer'),recovered:drafts.some(d=>d.fields.answer==='Other window')}},uid);assert.deepEqual(recovery,{conflict:true,newer:true,recovered:true})
 // Leaving while bytes are being inspected must still associate the committed file with its draft.
 await page.getByRole('button',{name:'Добавить ответ',exact:true}).click();await editor().locator('[name=exercise]').fill('Файл при выходе');await editor().getByRole('button',{name:/Решение/}).click();await editor().locator('[name=answer]').fill('Загрузка не теряется')
 await page.evaluate(()=>{const original=Blob.prototype.arrayBuffer;window.__holdAttachment=true;Blob.prototype.arrayBuffer=async function(){if(this.size===12&&window.__holdAttachment){window.__holdAttachment=false;await new Promise(r=>{window.__releaseAttachment=r})}return original.call(this)}})
 await editor().getByLabel('Файлы решения',{exact:true}).setInputFiles({name:'late-photo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jw5kAAAAASUVORK5CYII=','base64')})
 await waitForData(page,()=>!!window.__releaseAttachment);await go('/schedule');await editor().waitFor({state:'hidden'});await page.evaluate(()=>window.__releaseAttachment())
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.answerDrafts.where('userId').equals(uid).toArray()).some(d=>d.fields.exercise==='Файл при выходе'&&d.fields.attachmentIds.length===1)},uid)
 await go('/answers');await page.locator('.personal-answer-drafts').getByRole('button',{name:/^Файл при выходе ·/}).click();await editor().getByRole('button',{name:/Решение/}).click();await editor().getByRole('button',{name:'Открыть вложение: late-photo.png',exact:true}).waitFor();await page.keyboard.press('Escape');await editor().waitFor({state:'hidden'})
 await page.setViewportSize({width:390,height:900});await page.getByRole('button',{name:'Добавить ответ',exact:true}).click();assert.ok(await editor().evaluate(e=>e.scrollWidth<=e.clientWidth+1));await editor().screenshot({path:'tests/artifacts/personal-answer-draft-mobile.png'})
 assert.deepEqual(errors,[]);console.log('PASS: persistent drafts, Back/reload recovery, photo/PDF viewing, atomic save, attachments in full backup/sync/trash, stale edit and concurrent draft protection, interrupted-write recovery, rejected fake files and mobile layout')
}catch(e){await page.screenshot({path:'tests/artifacts/personal-answer-draft-failure.png'});console.error(errors);throw e}finally{await context.close();await browser.close()}
