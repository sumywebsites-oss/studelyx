import { waitForData } from './browserWait.mjs'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const page=await context.newPage();page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(90000)
const origin=process.env.STUDY_TEST_URL
try {
  await page.goto(origin)
  await page.clock.setFixedTime(new Date(2026,8,7,8,52))
  const uid=await page.evaluate(async()=>{
    const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
    const uid=await createUserProfile({name:'Drag commit QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
    await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
    const s=await db.settings.where('userId').equals(uid).first()
    await db.settings.update(s.id,{activeBellScheduleId:'qa-bells'})
    await db.bellSchedules.put({id:'qa-bells',userId:uid,nameUk:'QA',nameRu:'QA',active:true})
    await db.bellPeriods.bulkPut([{id:'qa-one',userId:uid,templateId:'qa-bells',lessonNumber:1,startTime:'08:50',endTime:'09:30'},{id:'qa-two',userId:uid,templateId:'qa-bells',lessonNumber:2,startTime:'09:40',endTime:'10:20'}])
    const base={userId:uid,scheduleId:'main-'+uid,subjectId:'algebra',dayOfWeek:1,isActive:true,teacher:'QA',online:false,color:'#7669f3',note:''}
    await db.scheduleLessons.bulkPut([{...base,id:'lesson-one',lessonNumber:1,bellPeriodId:'qa-one'},{...base,id:'lesson-two',lessonNumber:2,bellPeriodId:'qa-two'}])
    return uid
  })
  await page.goto(origin+'/#/schedule')
  const one=page.locator('[data-lesson-id="lesson-one"]'),two=page.locator('[data-lesson-id="lesson-two"]')
  await one.dragTo(two)
  await waitForData(page, async()=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.get('lesson-one')).lessonNumber===2})
  const state=async()=>page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return{get:await db.scheduleLessons.get('lesson-one'),all:await db.scheduleLessons.where('userId').equals(uid).sortBy('id'),journal:await db.table('scheduleEdits').where('userId').equals(uid).toArray(),errors:[...document.querySelectorAll('[role="alert"]')].map(n=>n.textContent)}},uid)
  await page.waitForFunction(()=>document.querySelector('[data-lesson-id="lesson-one"] .schedule-lesson-clock small')?.textContent==='№ 2')
  await page.reload()
  await page.locator('[data-lesson-id="lesson-one"] .schedule-lesson-clock small').filter({hasText:'№ 2'}).waitFor()
  assert.equal((await state()).get.bellPeriodId,'qa-two')
  await one.dragTo(two)
  await page.waitForFunction(()=>document.querySelector('[data-lesson-id="lesson-one"] .schedule-lesson-clock small')?.textContent==='№ 1')
  await page.reload();await one.waitFor()
  assert.equal((await state()).get.bellPeriodId,'qa-one')
  console.log('PASS: both moves committed and survive reload')
}finally{await browser.close()}
