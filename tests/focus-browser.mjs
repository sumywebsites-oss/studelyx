import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1050},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const page=await context.newPage(),errors=[],origin=process.env.STUDY_TEST_URL
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000);page.setDefaultNavigationTimeout(90000)
await mkdir('tests/artifacts',{recursive:true})
try {
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.clock.setFixedTime(new Date(2026,8,9,16,0,0))
 const fixture=await page.evaluate(async()=>{
  const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Focus QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:false})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
  const book=await db.books.where('userId').equals(uid).first()
  const common={userId:uid,subjectId:book.subjectId,bookId:book.id,page:12,assignedDate:'2026-09-01',dueDate:'2026-09-05',status:'pending',personalNote:'Пригадати визначення перед вправою.',attachments:[],links:[{id:'link',title:'Навчальне відео',url:'https://example.org/lesson'}]}
  await db.files.add({id:'focus-file',userId:uid,name:'instructions.txt',type:'text/plain',size:4,data:new Blob(['keep']),createdAt:new Date().toISOString()})
  await db.homework.bulkAdd([{...common,id:'focus-a',title:'Повторити формули',description:'Прочитати параграф і розв’язати приклади.',pages:'12–15',paragraphs:'4–6',exercise:'23, 25'}, {...common,id:'focus-b',title:'Дослідити клітину',description:'Порівняти клітини рослини та тварини. Заповнити таблицю та підписати органели.',dueDate:'2026-09-06',kind:'classwork',attachments:['focus-file'],origin:'microsoft-teams',externalId:'teams-id',externalStatus:'working'}, {...common,id:'focus-hidden',title:'Прихований борг',description:'Hidden',debtDisposition:'hidden'}])
  return {uid,bookId:book.id}
 })
 await page.goto(origin+'/#/homework');await page.locator('[data-homework-id=focus-a]').waitFor()
 await page.locator('.homework-filter-tabs [data-filter=overdue]').click()
 await page.getByRole('button',{name:'Закрити борги · 2',exact:true}).click()
 const planner=page.getByRole('dialog');assert.equal(await planner.locator('input:checked').count(),2)
 await planner.getByRole('button',{name:'Нижче',exact:true}).first().click()
 assert.ok((await planner.locator('.focus-planner-list li').first().innerText()).includes('Дослідити клітину'))
 await planner.getByRole('button',{name:'Почати виконання',exact:true}).click()
 await page.locator('.focus-page[data-phase=working]').waitFor()
 assert.equal(await page.locator('.focus-task-card h2').innerText(),'Дослідити клітину')
 const sessionId=await page.evaluate(()=>new URLSearchParams(location.hash.split('?')[1]).get('session'))
 const snapshot=()=>page.evaluate(async id=>{const{db}=await import('/src/database/db.ts');return await db.focusSessions.get(id)},sessionId)
 const advance=async ms=>{
  const next=await page.evaluate(delta=>Date.now()+delta,ms);await page.clock.setFixedTime(new Date(next))
  await page.evaluate(async uid=>{const{checkpointFocus}=await import('/src/services/focusSessions.ts');await checkpointFocus(uid)},fixture.uid)
 }
 await advance(30000);await page.waitForFunction(()=>document.querySelector('[data-metric=work]')?.textContent==='00:30')
 await page.screenshot({path:'tests/artifacts/focus-working.png',fullPage:true})
 await page.getByRole('button',{name:'Перерва',exact:true}).click();await page.locator('.focus-page[data-phase=break]').waitFor();await advance(20000)
 assert.equal((await snapshot()).workMs,30000);assert.equal((await snapshot()).breakMs,20000)
 await page.reload();await page.locator('.focus-page[data-phase=break]').waitFor()
 // Fixed time deliberately doesn't advance while Playwright waits. Simulate
 // expiry of the crashed/reloaded document's lease if pagehide couldn't commit.
 await advance(26000)
 await page.getByRole('button',{name:'Продовжити роботу',exact:true}).click();await page.locator('.focus-page[data-phase=working]').waitFor()
 await advance(10000)
 await page.getByRole('button',{name:'Завдання виконано',exact:true}).click();await page.locator('.focus-page[data-phase=ready]').waitFor()
 const done=await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return await db.homework.get('focus-b')})
 assert.equal(done.status,'done');assert.equal(done.externalStatus,'working');assert.equal(done.externalId,'teams-id');assert.deepEqual(done.attachments,['focus-file'])
 assert.equal((await snapshot()).queue[0].workMs,40000)
 await page.getByRole('button',{name:'Почати наступне',exact:true}).click();await page.locator('.focus-page[data-phase=working]').waitFor()
 await advance(5000)
 await page.getByRole('link',{name:'Згорнути',exact:true}).click();await page.locator('.focus-dock').waitFor();await page.locator('.focus-dock').click()
 await page.locator('.focus-task-card h2').waitFor()
 await page.locator('.focus-task-card .hw-resources a').first().click()
 await page.waitForURL('**/#/books/**');await page.locator('.focus-dock').waitFor();await page.locator('.focus-dock').click()
 await page.locator('.focus-page[data-phase=working]').waitFor()
 await page.setViewportSize({width:390,height:844})
 assert.ok(await page.locator('.focus-page').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
 await page.screenshot({path:'tests/artifacts/focus-mobile.png',fullPage:true})
 await page.getByRole('button',{name:'Закінчити сесію',exact:true}).click();await page.getByRole('button',{name:'Зберегти підсумок',exact:true}).click()
 await page.locator('.focus-page[data-phase=finished]').waitFor()
 const finished=await snapshot();assert.equal(finished.workMs,45000);assert.equal(finished.breakMs,46000);assert.equal(finished.breaks,1);assert.equal(finished.activeUserId,undefined)
 assert.equal(finished.queue.filter(t=>t.result==='done').length,1);assert.equal(finished.queue.filter(t=>t.result==='pending').length,1)
 assert.equal(await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return (await db.homework.get('focus-a')).status}),'progress')
 await page.setViewportSize({width:1440,height:1050});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'tests/artifacts/focus-summary.png',fullPage:true})
 // Atomic start/finish, stale action, profile ownership and unavailable future tasks.
 const transactions=await page.evaluate(async({uid})=>{
  const {db}=await import('/src/database/db.ts'),{startFocusSession,changeFocus,checkpointFocus}=await import('/src/services/focusSessions.ts')
  const before=await db.homework.get('focus-a'),now=Date.now()
  const both=await Promise.all([startFocusSession(uid,['focus-a','focus-hidden'],now),startFocusSession(uid,['focus-hidden'],now)])
  const one=both[0].id===both[1].id&&(await db.focusSessions.where('activeUserId').equals(uid).count())===1
  let rejectedOwner=false;try{await changeFocus('another-user',both[0],'complete',now)}catch{rejectedOwner=true}
  const originalPut=db.focusSessions.put;db.focusSessions.put=async()=>{throw new Error('quota simulated')}
  let rolledBack=false;try{await changeFocus(uid,both[0],'complete',now+1000)}catch{rolledBack=(await db.homework.get('focus-a')).status==='progress'}finally{db.focusSessions.put=originalPut}
  // A browser sleep gap pauses instead of claiming an hour of work.
  await checkpointFocus(uid,false,now+3_600_000)
  const paused=await db.focusSessions.get(both[0].id)
  let staleRejected=false;try{await changeFocus(uid,both[0],'complete',now+3_600_000)}catch{staleRejected=true}
  await db.homework.update('focus-hidden',{status:'archived'})
  const result=await changeFocus(uid,paused,'complete',now+3_600_000)
  return {one,rejectedOwner,rolledBack,staleRejected,paused:paused.phase,work:paused.workMs,away:paused.awayMs,finished:result.phase,skipped:result.queue[1].result,preserved:(await db.homework.get('focus-a')).description===before.description}
 },fixture)
 assert.deepEqual(transactions,{one:true,rejectedOwner:true,rolledBack:true,staleRejected:true,paused:'suspended',work:0,away:3600000,finished:'finished',skipped:'skipped',preserved:true})
 const removedCurrent=await page.evaluate(async({uid})=>{
  const{db}=await import('/src/database/db.ts'),{startFocusSession,checkpointFocus,changeFocus}=await import('/src/services/focusSessions.ts')
  await db.homework.add({...await db.homework.get('focus-a'),id:'focus-removed',status:'pending'})
  const s=await startFocusSession(uid,['focus-removed'])
  await db.homework.delete('focus-removed');await checkpointFocus(uid,false,Date.now()+1000)
  const paused=await db.focusSessions.get(s.id),finished=await changeFocus(uid,paused,'skip',Date.now()+1000)
  return {phase:paused.phase,reason:paused.pauseReason,work:paused.workMs,end:finished.phase,result:finished.queue[0].result,missing:!await db.homework.get('focus-removed')}
 },fixture)
 assert.deepEqual(removedCurrent,{phase:'suspended',reason:'task-changed',work:0,end:'finished',result:'skipped',missing:true})
 // A second document cannot claim a live lease, even if it bypasses the app UI.
 const leased=await page.evaluate(async({uid})=>{const{db}=await import('/src/database/db.ts'),{startFocusSession}=await import('/src/services/focusSessions.ts');await db.homework.update('focus-hidden',{status:'pending'});return await startFocusSession(uid,['focus-hidden'])},fixture)
 const other=await context.newPage();await other.route('**/focus-test-blank',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated focus lease test</title>'}));await other.goto(origin+'/focus-test-blank')
 await other.clock.setFixedTime(new Date(leased.lastTickAt))
 const leaseRejected=await other.evaluate(async({uid,saved})=>{const{changeFocus}=await import('/src/services/focusSessions.ts');try{await changeFocus(uid,saved,'resume');return false}catch{return true}},{uid:fixture.uid,saved:leased})
 assert.equal(leaseRejected,true);await other.close()
 // Import/export preserves finished history and restores unfinished work paused.
 const roundtrip=await page.evaluate(async({uid,id})=>{
  const{db}=await import('/src/database/db.ts'),{exportFullBackup,importFullBackup}=await import('/src/services/backup.ts'),{createProfileSnapshot}=await import('/src/services/sync.ts')
  const before=(await db.focusSessions.where('userId').equals(uid).toArray()).filter(s=>s.phase==='finished')
  const cloud=await createProfileSnapshot(uid),backup=await exportFullBackup()
  await importFullBackup(new File([JSON.stringify(backup)],'focus-backup.json',{type:'application/json'}))
  const after=(await db.focusSessions.where('userId').equals(uid).toArray()).filter(s=>s.phase==='finished'),active=await db.focusSessions.get(id)
  return {same:JSON.stringify(before)===JSON.stringify(after),activePhase:active.phase,owner:active.owner??null,cloudPhase:cloud.tables.focusSessions.find(s=>s.id===id).phase,file:await(await db.files.get('focus-file')).data.text()}
 },{uid:fixture.uid,id:leased.id})
 assert.deepEqual(roundtrip,{same:true,activePhase:'suspended',owner:null,cloudPhase:'suspended',file:'keep'})
 assert.deepEqual(errors,[])
 console.log('PASS Focus: debt selection/order, work/break/resume/reload, Teams safety, summary, mobile, atomicity, single active queue, stale action, sleep, other-tab lease and backup/cloud snapshot')
} catch(error) {await page.screenshot({path:'tests/artifacts/focus-failure.png',fullPage:true});throw error} finally {await browser.close()}
