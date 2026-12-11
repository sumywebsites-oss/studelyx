import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5173'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}),context=await browser.newContext({viewport:{width:1440,height:1050},timezoneId:'Europe/Kyiv',reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
const go=path=>page.evaluate(path=>location.hash='#'+path,path)
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-09-27T05:00:00Z'))
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{createTestProfile}=await import('/src/services/testProfile.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const owner=await createUserProfile({name:'Sunday QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(owner);await useAppStore.getState().selectUser(await createTestProfile(owner,'ru'))})
 await go('/');const card=page.locator('.current-card');await card.getByRole('button',{name:'Биология',exact:true}).click()
 await card.locator('.lesson-details-body').waitFor();assert.equal(await card.locator('.lesson-material-card').count(),0,'Biology must not show the algebra book')
 await card.getByRole('button',{name:'Ко всем урокам сегодня',exact:true}).click()
 await card.getByRole('heading',{name:'Книги на весь учебный день',exact:true}).waitFor()
 const algebra=card.locator('.schedule-material-subject').filter({has:page.getByRole('heading',{name:/Алгебра.*Урок № 3/})})
 await algebra.getByRole('link',{name:/Демо-учебник · Алгебра/}).waitFor()
 const biology=card.locator('.schedule-material-subject').filter({has:page.getByRole('heading',{name:/Биология.*Урок № 1/})})
 assert.equal(await biology.locator('.lesson-material-card').count(),0);await biology.getByText('Книги к этому предмету не прикреплены',{exact:true}).waitFor()
 await card.screenshot({path:'tests/artifacts/day-materials-grouped.png'})
 await go('/schedule');await page.getByText('Воскресенье',{exact:true}).first().waitFor();assert.ok(!(await page.locator('body').innerText()).includes('days.7'))
 const days=await page.evaluate(async()=>{const{translations}=await import('/src/i18n/index.ts');return Object.fromEntries(Object.entries(translations).map(([lang,t])=>[lang,[t['days.7'],t['days.short.7']]]))});assert.equal(days.uk[0],'Неділя');assert.equal(days.ru[0],'Воскресенье');for(const value of Object.values(days))assert.ok(value.every(Boolean))
 await go('/settings?section=general');const weather=page.locator('.weather-settings');await weather.waitFor()
 const boxes=await page.evaluate(()=>{const w=document.querySelector('.weather-settings').getBoundingClientRect(),g=document.querySelector('.general-settings-card').getBoundingClientRect(),h=document.querySelector('.weather-settings h3'),i=h.querySelector('svg').getBoundingClientRect();return{gap:g.top-w.bottom,iconTop:i.top,headingTop:h.getBoundingClientRect().top}});assert.ok(boxes.gap>=20,JSON.stringify(boxes));assert.ok(Math.abs(boxes.iconTop-boxes.headingTop)<10)
 await page.screenshot({path:'tests/artifacts/weather-settings-spacing.png'})
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1)
 assert.deepEqual(errors,[]);console.log('PASS: Sunday full/short labels, biology versus all-day algebra grouping, RU titles, weather section spacing and mobile width')
}catch(e){await page.screenshot({path:'tests/artifacts/sunday-materials-failure.png'});throw e}finally{await context.close();await browser.close()}
