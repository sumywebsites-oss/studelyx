import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--mute-audio']})
const context=await browser.newContext({viewport:{width:1440,height:980},timezoneId:'Europe/Kyiv',geolocation:{latitude:50.45,longitude:30.52},permissions:['geolocation'],reducedMotion:'reduce'})
const sec=s=>Date.parse(s)/1000
let calls=0,code=0,fail=false
await context.route('**/*',r=>{
 const url=new URL(r.request().url())
 if(url.hostname==='api.open-meteo.com'){
  calls++;assert.equal(url.searchParams.get('timeformat'),'unixtime');assert.ok(url.searchParams.get('daily').includes('sunrise,sunset'))
  if(fail)return r.fulfill({status:503,body:'Unavailable'})
  return r.fulfill({json:{timezone:'Europe/Kyiv',current:{time:sec('2026-10-12T15:00:00Z'),temperature_2m:16,apparent_temperature:15,weather_code:code,is_day:0},hourly:{time:[sec('2026-10-12T15:00:00Z'),sec('2026-10-12T16:00:00Z')],temperature_2m:[16,14],weather_code:[code,code],is_day:[1,0]},daily:{time:[sec('2026-10-11T21:00:00Z'),sec('2026-10-12T21:00:00Z')],sunrise:[sec('2026-10-12T04:18:00Z'),sec('2026-10-13T04:20:00Z')],sunset:[sec('2026-10-12T15:13:00Z'),sec('2026-10-13T15:11:00Z')],weather_code:[code,code],temperature_2m_max:[16,17],temperature_2m_min:[9,10]}}})
 }
 return url.origin===origin?r.continue():r.abort()
})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
const now=async s=>{await page.clock.setFixedTime(new Date(s));await page.evaluate(()=>window.dispatchEvent(new Event('studelyx:background-tick')))}
const refresh=async()=>{const before=calls;await page.getByRole('button',{name:'Обновить прогноз',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.dashboard-weather strong')?.textContent==='16°');assert.ok(calls>before)}
try{
 await mkdir('tests/artifacts',{recursive:true});await now('2026-10-12T15:05:00Z');await page.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{
  const{createUserProfile}=await import('/src/services/setup.ts'),{db}=await import('/src/database/db.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{setWeatherPreferences}=await import('/src/services/weatherPreferences.ts')
  const id=await createUserProfile({name:'Sky QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await db.settings.update('settings-'+id,{interfaceSounds:false,notificationSound:false,seasonalDecorations:true,seasonalEffects:true,reducedMotion:true});await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id);setWeatherPreferences({enabled:true});location.hash='#/';return id
 })
 await page.locator('.dashboard-weather strong').filter({hasText:'16°'}).waitFor()
 assert.match(await page.locator('.dashboard-greeting h1').innerText(),/Добрый вечер/)
 assert.match(await page.locator('.dashboard-solar-next').innerText(),/Закат 18:13/)
 assert.equal(await page.locator('.dashboard-greeting').getAttribute('data-night'),null,'sun timestamps beat inconsistent weather flag')
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'tests/artifacts/sky-weather-header-mobile.png'});assert.ok(await page.locator('.dashboard-greeting').evaluate(n=>n.scrollWidth<=n.clientWidth+1));await page.setViewportSize({width:1440,height:980})
 await page.getByRole('button',{name:'Погода и источник',exact:true}).click();const modal=page.getByRole('dialog')
 assert.match(await modal.locator('.sky-sun-times').innerText(),/07:18/);assert.match(await modal.locator('.sky-sun-times').innerText(),/18:13/)
 assert.equal(await modal.locator('[data-moon-phase]').count(),1)
 await modal.getByRole('switch',{name:'Автотема по Солнцу',exact:true}).check();await page.waitForFunction(()=>document.documentElement.dataset.theme==='light')
 await now('2026-10-12T15:14:00Z');await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark')
 assert.match(await page.locator('.dashboard-greeting h1').innerText(),/Добрый вечер/)
 assert.match(await page.locator('.dashboard-solar-next').innerText(),/Восход 07:20/)
 await page.screenshot({path:'tests/artifacts/sky-weather-dialog-desktop.png'})
 code=95;await refresh();await page.locator('.season-particles[data-season=thunder]').waitFor({state:'attached'});assert.equal(await page.locator('.season-particles').getAttribute('data-running'),'false','reduced motion stops thunder')
 code=45;await refresh();await page.locator('.season-particles[data-season=fog]').waitFor({state:'attached'});assert.equal(await page.locator('.dashboard-weather .lucide-cloud-fog').count(),1)
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'tests/artifacts/sky-weather-dialog-mobile.png'});assert.ok(await modal.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
 await modal.locator('.weather-events summary').click();assert.match(await modal.locator('.weather-events').innerText(),/Хэллоуин/)
 await page.keyboard.press('Escape');await page.setViewportSize({width:1440,height:980})
 await page.evaluate(async id=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+id,{dashboardHiddenWidgets:['weather']});location.hash='#/subjects'},uid)
 await now('2026-10-13T09:00:00Z');await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');assert.equal(await page.locator('.dashboard-weather').count(),0,'auto theme does not depend on mounted widget')
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.solarTheme==='true'&&document.documentElement.dataset.theme==='light')
 await page.evaluate(async()=>{const{changeThemeWithCircle}=await import('/src/services/themeTransition.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');changeThemeWithCircle('dark',useAppStore.getState().setTheme)})
 await page.waitForFunction(()=>document.documentElement.dataset.solarTheme==='false'&&document.documentElement.dataset.theme==='dark')
 await page.evaluate(async id=>{const{db}=await import('/src/database/db.ts');await db.settings.update('settings-'+id,{dashboardHiddenWidgets:[]});location.hash='#/'},uid)
 await page.locator('.dashboard-greeting').waitFor();await now('2026-10-31T09:00:00Z');await page.locator('[data-holiday=halloween]').waitFor()
 await page.getByRole('button',{name:'Погода и источник',exact:true}).click();await modal.getByRole('switch',{name:'Праздничные отметки на главной',exact:true}).uncheck();assert.equal(await page.locator('[data-holiday]').count(),0)
 fail=true;await page.getByRole('button',{name:'Обновить прогноз',exact:true}).click();await page.locator('.dashboard-weather').filter({hasText:'Погода недоступна'}).waitFor();assert.equal(await page.locator('.dashboard-solar-next').count(),0,'failed fetch never leaves yesterday solar badge')
 await modal.getByRole('switch',{name:'Показывать текущую погоду',exact:true}).uncheck();const stopped=calls;await page.reload();await page.locator('.dashboard-page').waitFor();assert.equal(calls,stopped)
 assert.deepEqual(errors,[]);console.log('PASS: sunset is evening, real solar times, automatic theme across routes/hidden widget/reload, manual override, Moon, thunder/fog, reduced motion, mobile, holiday opt-out, failure/disabled weather. Geolocation and weather mocked.')
}catch(e){await page.screenshot({path:'tests/artifacts/sky-weather-failure.png'});throw e}finally{await context.close();await browser.close()}
