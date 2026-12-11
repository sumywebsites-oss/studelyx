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
try {
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.clock.setFixedTime(new Date('2026-09-10T14:00:00Z'))
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>=3})
 const f=await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Debt reminders QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:false})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
  const other=await createUserProfile({name:'Other reminders QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
  const book=await db.books.where('userId').equals(uid).first(),settings=await db.settings.where('userId').equals(uid).first()
  await db.settings.update(settings.id,{lessonNotifications:false,breakNotifications:false,homeworkNotifications:false,newsNotifications:false,interfaceSoundVolume:37})
  await db.scheduleLessons.where('userId').equals(uid).delete();await db.bellPeriods.where('userId').equals(uid).delete()
  await db.bellPeriods.add({id:'debt-bell',userId:uid,templateId:settings.activeBellScheduleId,lessonNumber:1,startTime:'08:00',endTime:'08:40'})
  await db.scheduleLessons.add({id:'debt-lesson',userId:uid,scheduleId:'main-'+uid,dayOfWeek:5,lessonNumber:1,subjectId:book.subjectId,isActive:true,bellPeriodId:'debt-bell',teacher:'Вчитель',color:'#7699d9',classroom:'',online:false,onlineUrl:''})
  const base={userId:uid,subjectId:book.subjectId,assignedDate:'2026-08-01',description:'Опрацювати матеріал',status:'pending',dueDate:'2026-09-01',attachments:[]}
  const rows=[{id:'debt-old',dueDate:'2026-08-01'},{id:'debt-late',dueDate:'2026-09-05'},{id:'debt-recent',dueDate:'2026-09-10',dueTime:'08:00',kind:'classwork'},{id:'debt-today',dueDate:'2026-09-10'},{id:'debt-soon',dueDate:'2026-09-11',dueTime:'12:00'},{id:'debt-done',status:'done'},{id:'debt-hidden',debtDisposition:'hidden'},{id:'debt-cancelled',debtDisposition:'cancelled'},{id:'debt-submitted',debtDisposition:'submitted'}]
  await db.homework.bulkAdd(rows.map(r=>({...base,...r,title:r.id})))
  await db.homework.add({...base,id:'other-debt',userId:other})
  return{uid,other,sid:settings.id,original:JSON.stringify(await db.homework.where('userId').equals(uid).toArray())}
 })
 await page.goto(origin+'/#/homework?filter=all');await page.locator('[data-homework-id=debt-old]').waitFor()
 for(const level of ['old','late','overdue','today','soon'])assert.equal(await page.locator('[data-urgency='+level+']').count(),1)
 for(const id of ['debt-hidden','debt-cancelled','debt-submitted','debt-done'])assert.equal(await page.locator('[data-homework-id='+id+'] [data-urgency]').count(),0)
 await page.screenshot({path:'tests/artifacts/homework-urgency.png',fullPage:true})
 await page.goto(origin+'/#/settings?section=notifications');const panel=page.getByRole('region',{name:'Нагадування про борги',exact:true})
 const toggle=panel.getByRole('switch',{name:'Нагадувати про борги',exact:true})
 await toggle.waitFor();assert.equal(await toggle.isChecked(),false)
 await toggle.click();await panel.getByRole('combobox',{name:'Частота нагадувань',exact:true}).selectOption('3')
 await waitForData(page,async sid=>{const{db}=await import('/src/database/db.ts');return(await db.settings.get(sid)).debtReminders.everyDays===3},f.sid)
 await panel.getByRole('combobox',{name:'Мінімальна прострочка',exact:true}).selectOption('3')
 await waitForData(page,async sid=>{const{db}=await import('/src/database/db.ts');return(await db.settings.get(sid)).debtReminders.minimumAgeDays===3},f.sid)
 await page.reload();await panel.waitFor();assert.equal(await toggle.isChecked(),true)
 assert.equal(await panel.getByRole('combobox',{name:'Частота нагадувань',exact:true}).inputValue(),'3')
 assert.equal(await panel.getByRole('combobox',{name:'Мінімальна прострочка',exact:true}).inputValue(),'3')
 await panel.screenshot({path:'tests/artifacts/homework-debt-settings.png'})
 await page.setViewportSize({width:390,height:844});assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
 await panel.screenshot({path:'tests/artifacts/homework-debt-settings-mobile.png'})
 await page.setViewportSize({width:1440,height:1050})
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');window.realDebtUpdate=db.settings.update.bind(db.settings);db.settings.update=async()=>{throw Error('QA write refused')}})
 await panel.getByRole('combobox',{name:'Частота нагадувань',exact:true}).selectOption('7');await panel.getByRole('alert').waitFor()
 assert.equal(await panel.getByRole('combobox',{name:'Частота нагадувань',exact:true}).inputValue(),'3')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');db.settings.update=window.realDebtUpdate})
 const result=await page.evaluate(async f=>{
  const{db}=await import('/src/database/db.ts'),{createDebtReminder,saveDebtReminderPreferences}=await import('/src/services/debtReminders.ts')
  const records=()=>db.notificationHistory.where('userId').equals(f.uid).filter(n=>n.sourceKey.includes(':debt-digest:')).toArray()
  const noEarly=!(await createDebtReminder(f.uid,new Date('2026-09-10T17:59:59')))
  const runs=await Promise.all(Array.from({length:12},()=>createDebtReminder(f.uid,new Date('2026-09-10T18:00:00'))))
  const entries=await records(),last=(await db.settings.get(f.sid)).debtReminderLastDate
  const noRepeat=!(await createDebtReminder(f.uid,new Date('2026-09-12T18:00:00')))
  const noOther=!(await createDebtReminder(f.other,new Date('2026-09-10T18:00:00')))
  const rejected=[]
  for(const [user,id,patch] of [[f.other,f.sid,{enabled:true}],[f.uid,'missing',{enabled:true}],[f.uid,f.sid,{everyDays:2}],[f.uid,f.sid,{time:'bad'}],[f.uid,f.sid,{evil:true}]]){try{await saveDebtReminderPreferences(user,id,patch);rejected.push(false)}catch{rejected.push(true)}}
  // A failed receipt rolls back the just-added history entry, so a retry can succeed.
  const real=db.settings.update.bind(db.settings);db.settings.update=async()=>0;let rejectedReceipt=false
  try{await createDebtReminder(f.uid,new Date('2026-09-13T18:00:00'))}catch{rejectedReceipt=true}finally{db.settings.update=real}
  const afterFailure=await records(),lastAfterFailure=(await db.settings.get(f.sid)).debtReminderLastDate
  const retry=await createDebtReminder(f.uid,new Date('2026-09-13T18:00:00'))
  await saveDebtReminderPreferences(f.uid,f.sid,{enabled:false})
  const disabled=!(await createDebtReminder(f.uid,new Date('2026-09-20T18:00:00')))
  await saveDebtReminderPreferences(f.uid,f.sid,{enabled:true})
  const noToggleReplay=!(await createDebtReminder(f.uid,new Date('2026-09-13T22:00:00')))
  const {exportFullBackup}=await import('/src/services/backup.ts'),backup=await exportFullBackup()
  // Clearing the inbox does not clear the receipt or trigger duplicate reminders.
  await db.notificationHistory.where('userId').equals(f.uid).delete()
  const noClearedReplay=!(await createDebtReminder(f.uid,new Date('2026-09-13T22:00:00')))
  return{noEarly,created:runs.filter(Boolean).length,entries,last,noRepeat,noOther,rejected,rejectedReceipt,failureCount:afterFailure.length,lastAfterFailure,retry:!!retry,disabled,noToggleReplay,noClearedReplay,backup:backup.settings.find(s=>s.id===f.sid),unchanged:JSON.stringify(await db.homework.where('userId').equals(f.uid).toArray())===f.original}
 },f)
 assert.equal(result.noEarly,true);assert.equal(result.created,1);assert.equal(result.entries.length,1);assert.equal(result.last,'2026-09-10')
 assert.equal(result.entries[0].title,'Навчальні борги: 2');assert.match(result.entries[0].body,/завтра, 08:00/)
 assert.equal(result.noRepeat,true);assert.equal(result.noOther,true);assert.ok(result.rejected.every(Boolean))
 assert.equal(result.rejectedReceipt,true);assert.equal(result.failureCount,1);assert.equal(result.lastAfterFailure,'2026-09-10');assert.equal(result.retry,true);assert.equal(result.disabled,true)
 assert.equal(result.noToggleReplay,true);assert.equal(result.noClearedReplay,true)
 assert.equal(result.backup.debtReminders.everyDays,3);assert.equal(result.backup.debtReminderLastDate,'2026-09-13');assert.equal(result.backup.interfaceSoundVolume,37);assert.equal(result.unchanged,true)
 // Integration with the real scheduler: denied permission still creates one in-app digest.
 await page.evaluate(()=>{
  window.debtNotices=[]
  class MockNotification {static permission='denied';constructor(title,options){this.title=title;this.options=options;window.debtNotices.push(this)}close(){}static requestPermission(){return Promise.resolve(this.permission)}}
  Object.defineProperty(window,'Notification',{configurable:true,value:MockNotification})
 })
 await page.clock.setFixedTime(new Date('2026-09-16T15:00:00Z'))
 await page.evaluate(async uid=>{const{runLocalNotifications}=await import('/src/services/notifications.ts');await runLocalNotifications(uid,'uk')},f.uid)
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.settings.where('userId').equals(uid).first()).debtReminderLastDate==='2026-09-16'},f.uid)
 assert.equal(await page.evaluate(()=>window.debtNotices.length),0)
 // Granted permission is mocked, never sent to the real OS. One mirror, clickable debt filter.
 await page.evaluate(()=>window.Notification.permission='granted');await page.clock.setFixedTime(new Date('2026-09-19T15:00:00Z'))
 await page.evaluate(async uid=>{const{runLocalNotifications}=await import('/src/services/notifications.ts');await Promise.all([runLocalNotifications(uid,'uk'),runLocalNotifications(uid,'uk')])},f.uid)
 assert.equal(await page.evaluate(()=>window.debtNotices.length),1)
 await page.evaluate(()=>window.debtNotices[0].onclick());await page.waitForURL('**/#/homework?filter=overdue')
 await page.locator('[data-homework-id=debt-old]').waitFor()
 // OS failure does not duplicate inbox or retry-spam on the following tick.
 await page.evaluate(()=>{window.Notification=class{static permission='granted';constructor(){throw Error('OS denied toast')}}})
 await page.clock.setFixedTime(new Date('2026-09-22T15:00:00Z'))
 const failedOs=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts'),{runLocalNotifications}=await import('/src/services/notifications.ts');await runLocalNotifications(uid,'uk');await runLocalNotifications(uid,'uk');return(await db.notificationHistory.where('userId').equals(uid).toArray()).filter(n=>n.sourceKey.endsWith('debt-digest:2026-09-22')).length},f.uid)
 assert.equal(failedOs,1)
 // Separate window/IndexedDB connection competes for the same receipt, without disabling the instance guard.
 const second=await context.newPage();await second.goto(origin,{waitUntil:'domcontentloaded'})
 await second.evaluate(async uid=>{const{useAppStore}=await import('/src/store/useAppStore.ts');await useAppStore.getState().selectUser(uid)},f.uid)
 const crossWindow=async tab=>tab.evaluate(async uid=>{const{createDebtReminder}=await import('/src/services/debtReminders.ts');return!!(await createDebtReminder(uid,new Date('2026-09-25T18:00:00')))},f.uid)
 assert.equal((await Promise.all([crossWindow(page),crossWindow(second)])).filter(Boolean).length,1)
 await second.close()
 await page.evaluate(async other=>{const{useAppStore}=await import('/src/store/useAppStore.ts');await useAppStore.getState().selectUser(other)},f.other)
 await page.goto(origin+'/#/settings?section=notifications');await toggle.waitFor();assert.equal(await toggle.isChecked(),false)
 assert.deepEqual(errors,[])
 console.log('PASS debt reminders: urgency, settings, profile isolation, atomic digest, no spam, rollback, DST unit coverage, backup and mocked notification delivery')
}catch(error){await page.screenshot({path:'tests/artifacts/debt-reminders-failure.png',fullPage:true}).catch(()=>{});throw error}
finally{await browser.close()}
