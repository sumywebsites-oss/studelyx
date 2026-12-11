import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({geolocation:{latitude:50,longitude:30},permissions:['geolocation']})
let fail=true,calls=0
await context.route('**/*',r=>{
 const u=new URL(r.request().url())
 if(u.hostname==='api.open-meteo.com'){calls++;return fail?r.fulfill({status:503,body:'Unavailable'}):r.fulfill({json:{current:{temperature_2m:11,apparent_temperature:9,weather_code:61,is_day:0}}})}
 return u.origin===origin?r.continue():r.abort()
})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
try{
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000})
 await page.evaluate(async()=>{const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{setWeatherPreferences}=await import('/src/services/weatherPreferences.ts');const id=await createUserProfile({name:'Weather QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id);setWeatherPreferences({enabled:true,source:'auto'});location.hash='#/'})
 await page.locator('.dashboard-page .dashboard-weather').filter({hasText:'Погода недоступна'}).waitFor()
 await page.getByRole('button',{name:'Погода и источник',exact:true}).click()
 fail=false;await page.getByRole('button',{name:'Обновить прогноз',exact:true}).click()
 await page.waitForFunction(()=>document.querySelector('.dashboard-weather strong')?.textContent==='11°')
 fail=true;await page.getByRole('button',{name:'Обновить прогноз',exact:true}).click()
 await page.locator('.dashboard-weather').filter({hasText:'Погода недоступна'}).waitFor()
 assert.equal(await page.locator('.dashboard-weather strong').count(),0)
 await page.getByRole('dialog').getByRole('switch',{name:'Показывать текущую погоду',exact:true}).uncheck()
 const before=calls;await page.getByRole('dialog').getByRole('combobox',{name:'Источник погоды'}).selectOption('gfs')
 assert.equal(await page.getByRole('button',{name:'Обновить прогноз',exact:true}).count(),0)
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('.dashboard-page .dashboard-weather').waitFor()
 assert.equal(calls,before);assert.deepEqual(errors,[])
 console.log('PASS: weather failure, manual retry, removal of stale weather, disabled source does not fetch after reload')
}finally{await context.close();await browser.close()}
