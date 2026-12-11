import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
import {validateSchedulePackage} from '../shared/schedulePackage.ts'
const source=process.env.SCHEDULE_TEST_FILE
if(!source)throw Error('Set SCHEDULE_TEST_FILE to a v3 package. Only an isolated test profile is used.')
const raw=await readFile(source),expected=validateSchedulePackage(JSON.parse(raw.toString('utf8')))
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1400,height:1000},reducedMotion:'reduce'})
await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
try {
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000})
 const uid=await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const id=await createUserProfile({name:'Schedule import QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(id);return id})
 await page.evaluate(()=>location.hash='/settings?section=data')
 const importer=page.locator('.universal-import');await importer.waitFor()
 await importer.locator('input[type=file]').first().setInputFiles({name:'schedule-v3.json',mimeType:'application/json',buffer:raw})
 await page.getByLabel('Куди імпортувати',{exact:true}).selectOption('profile')
 await page.getByLabel('Я перевірив пакет і підтверджую вибрану дію',{exact:true}).check()
 await page.getByRole('button',{name:'Імпортувати',exact:true}).click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.users.toArray()).some(u=>u.id!==uid)},uid)
 const result=await page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const user=(await db.users.toArray()).find(u=>u.id!==uid);const lessons=await db.scheduleLessons.where('userId').equals(user.id).sortBy('dayOfWeek'),subjects=await db.subjects.toArray(),settings=await db.settings.where('userId').equals(user.id).first(),active=await db.bellSchedules.get(settings.activeBellScheduleId);return {activeUser:useAppStore.getState().userId,originalLessons:await db.scheduleLessons.where('userId').equals(uid).count(),lessons:lessons.map(l=>({day:l.dayOfWeek,number:l.lessonNumber,name:subjects.find(s=>s.id===l.subjectId).nameUk,teacher:l.teacher,url:l.onlineUrl})).sort((a,b)=>a.day-b.day||a.number-b.number),active:active.nameUk,periods:await db.bellPeriods.where('templateId').equals(active.id).count(),calendar:await db.schoolCalendar.where('userId').equals(user.id).count(),events:await db.schoolEvents.where('userId').equals(user.id).count()}},uid)
 assert.equal(result.activeUser,uid);assert.equal(result.originalLessons,0)
 assert.deepEqual(result.lessons,expected.lessons.map(l=>({day:l.day,number:l.number,name:expected.subjects.find(s=>s.key===l.subject).name,teacher:l.teacher,url:l.url})).sort((a,b)=>a.day-b.day||a.number-b.number))
 assert.equal(result.active,expected.bells.find(b=>b.key===expected.activeBell).name);assert.equal(result.periods,expected.bells.find(b=>b.key===expected.activeBell).periods.length);assert.equal(result.calendar,expected.calendar.length);assert.equal(result.events,expected.events.length);assert.deepEqual(errors,[])
 console.log('PASS: converted schedule imported through the universal importer into a separate QA profile; all lesson/teacher/URL mappings, active bells and calendar match; original QA profile unchanged. No network requests allowed.')
}finally{await context.close();await browser.close()}
