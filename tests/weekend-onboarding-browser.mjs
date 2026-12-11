import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
await mkdir('tests/artifacts',{recursive:true})
try {
 await page.goto(process.env.STUDY_TEST_URL||'http://127.0.0.1:5197',{waitUntil:'domcontentloaded',timeout:90000})
 await page.locator('.onboarding-policy-acceptance').waitFor()
 const box=await page.locator('.onboarding-policy-acceptance input').boundingBox();assert.ok(box.width<=20&&box.height<=20)
 await page.screenshot({path:'tests/artifacts/onboarding-policy-compact.png'})
 await page.locator('.onboarding-local-button').click();await page.locator('input[name=profile-name]').fill('QA студент')
 assert.equal(await page.locator('.onboarding-optional').getAttribute('open'),null)
 await page.locator('.onboarding-class-row select').selectOption('9')
 assert.ok(await page.locator('input[name=birthDate]').isVisible())
 await page.screenshot({path:'tests/artifacts/onboarding-profile-simplified.png'})
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);assert.ok(await page.locator('.onboarding-card').evaluate(n=>n.scrollWidth<=n.clientWidth+1));await page.setViewportSize({width:1440,height:1000})
 await page.clock.install({time:new Date('2026-09-20T12:00:00')})
 await page.evaluate(async()=>{
  const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Weekend QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
  const settings=await db.settings.where('userId').equals(uid).first();await db.settings.update(settings.id,{fontFamily:'Inter',lessonNotifications:false,homeworkNotifications:false})
  await db.scheduleLessons.where('userId').equals(uid).delete()
  await db.homework.add({id:'qa-debt',userId:uid,subjectId:'algebra',description:'QA',dueDate:'2020-01-01',assignedDate:'2019-12-30',status:'pending',attachments:[],personalNote:''})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid);location.hash='#/'
 })
 await page.clock.resume();await page.locator('.weekend-rest').waitFor()
 await page.locator('.weekend-rest').getByText('Час відпочити',{exact:true}).waitFor()
 assert.match(await page.locator('.weekend-rest a').innerText(),/боргів: 1/)
 const before=await page.locator('.weekend-countdown strong').innerText();await page.clock.runFor(2000)
 assert.notEqual(await page.locator('.weekend-countdown strong').innerText(),before)
 await page.screenshot({path:'tests/artifacts/weekend-rest-countdown.png'})
 assert.deepEqual(errors,[])
 console.log('PASS: compact policy checkbox, grouped onboarding with visible age controls, narrow form, weekend no-lessons rest + debts + ticking Monday countdown')
}catch(error){await page.screenshot({path:'tests/artifacts/weekend-onboarding-failure.png',fullPage:true});throw error}
finally{await context.close();await browser.close()}
