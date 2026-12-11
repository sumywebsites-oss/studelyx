import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}),context=await browser.newContext({viewport:{width:1600,height:1100},reducedMotion:'reduce',geolocation:{latitude:50,longitude:30},permissions:['geolocation']})
const forecastRequests=[]
await context.route('**/*',r=>{
 const url=new URL(r.request().url());if(url.origin===origin)return r.continue()
 if(url.hostname==='api.open-meteo.com'){forecastRequests.push(url.search);return r.fulfill({json:{current:{time:'2026-10-06T10:15',temperature_2m:17,apparent_temperature:15,weather_code:3,is_day:1},hourly:{time:Array.from({length:8},(_,i)=>`2026-10-06T${10+i}:00`),temperature_2m:[17,18,19,20,21,20,19,18],weather_code:Array(8).fill(3),is_day:Array(8).fill(1)},daily:{time:['2026-10-06','2026-10-07','2026-10-08'],temperature_2m_min:[9,8,10],temperature_2m_max:[18,17,19],weather_code:[3,3,2]}}})}
 return r.abort()
})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
const go=route=>page.evaluate(route=>location.hash='#'+route,route)
const stableBox=async locator=>{let before,stable=0;for(let i=0;i<30;i++){const next=await locator.boundingBox();stable=JSON.stringify(next)===JSON.stringify(before)?stable+1:0;if(stable>=3)return next;before=next;await page.waitForTimeout(80)}throw Error('Card geometry did not settle')}
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-10-06T10:00:00'));await page.goto(origin);await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{
  const {createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{db}=await import('/src/database/db.ts'),{localDateKey}=await import('/src/services/schedule.ts');const id=await createUserProfile({name:'Detail QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false}),today=localDateKey(new Date())
  await db.settings.update('settings-'+id,{fontFamily:'Inter',reducedMotion:true,seasonalEffects:false,interfaceSounds:false,dashboardLayoutMode:'custom',dashboardHiddenWidgets:['streak'],dashboardHiddenSections:['lesson','today','academic','homework','stats','recent','favorites'],dashboardCanvas:{mode:'free',headerWidgets:[],styles:{},layerOrder:[],background:{kind:'aurora',scope:'home',overlay:0,dim:0,readable:false}},dashboardPlacements:{date:{x:0,y:0,w:4,h:7},time:{x:4,y:0,w:4,h:4},weather:{x:8,y:0,w:4,h:6},continue:{x:4,y:4,w:3,h:4}}})
  await db.schoolEvents.add({id:'event',userId:id,title:'Тестовая контрольная',startDate:today,endDate:today,type:'exam',createdAt:new Date().toISOString()})
  await db.bellPeriods.update(`regular-${id}-1`,{startTime:'11:00',endTime:'11:40'})
  await db.scheduleLessons.add({id:'lesson',userId:id,scheduleId:'schedule-'+id,dayOfWeek:(new Date().getDay()||7),lessonNumber:1,subjectId:'algebra',teacher:'QA',classroom:'21',bellPeriodId:`regular-${id}-1`,color:'#6284fa',note:'',online:false,onlineUrl:'',isActive:true})
  await db.homework.add({id:'hw',userId:id,subjectId:'algebra',assignedDate:today,dueDate:today,title:'Тестовое задание',description:'Задание',status:'pending',attachments:[],personalNote:''})
  await db.books.add({id:'book',userId:id,subjectId:'algebra',titleRu:'Очень длинное название учебника — проверка узкой карточки',titleUk:'Довга назва підручника',author:'Длинное имя автора',year:2026,grade:8,color:'#6284fa',descriptionUk:'',descriptionRu:'',pageCount:200,currentPage:6,progress:3})
  localStorage.setItem('studyflow-weather-enabled','true');await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id);return id
 })
 await go('/');await page.locator('[data-date-detail=large]').waitFor();await page.locator('.dashboard-forecast-hours > span').first().waitFor()
 assert.equal(await page.locator('.dashboard-date-grid > button').count(),42);assert.equal(await page.locator('.dashboard-forecast-hours > span').count(),6);assert.equal(await page.locator('.dashboard-forecast-days > span').count(),3)
 await page.locator('.dashboard-date-agenda').getByText('Тестовая контрольная',{exact:true}).waitFor();await page.locator('.dashboard-date-agenda').getByText('ДЗ · Тестовое задание',{exact:true}).waitFor()
 await page.locator('[data-clock-detail=large] .dashboard-clock-next').getByText('Алгебра',{exact:true}).waitFor();await page.locator('[data-clock-detail=large] .dashboard-clock-next').getByText('11:00–11:40',{exact:true}).waitFor();assert.ok(forecastRequests[0].includes('hourly='))
 const tile=page.locator('.dashboard-freeform-item[data-dashboard-item=continue]'),body=tile.locator('.continue-body'),action=tile.getByRole('button',{name:'Продолжить',exact:true})
 const a=await body.boundingBox(),b=await action.boundingBox();assert.ok(a.y+a.height<=b.y+1,'continue action has a separate non-overlapping row')
 const wall=page.locator('.app-wallpaper');assert.deepEqual(await wall.boundingBox(),{x:0,y:0,width:1600,height:1100})
 await page.screenshot({path:'tests/artifacts/dashboard-detail-large.png'})
 await page.evaluate(async id=>{const {db}=await import('/src/database/db.ts'),s=await db.settings.get('settings-'+id);await db.settings.update(s.id,{dashboardCanvas:{...s.dashboardCanvas,styles:{date:{detail:'minimal'},time:{detail:'minimal'},weather:{detail:'minimal'}}}})},uid)
 await page.locator('[data-date-detail=small]').waitFor();await page.locator('[data-clock-detail=small]').waitFor();assert.equal(await page.locator('.dashboard-forecast').count(),0);assert.equal(await page.locator('.dashboard-clock-next').count(),0)
 await page.reload();await page.locator('[data-clock-detail=small]').waitFor()
 const saved=await page.evaluate(async id=>{const {db}=await import('/src/database/db.ts'),{dashboardDocumentFromSettings}=await import('/src/services/dashboardCanvas.ts');return dashboardDocumentFromSettings(await db.settings.get('settings-'+id)).canvas.styles.time.detail},uid);assert.equal(saved,'minimal')
 await page.evaluate(async id=>{const {db}=await import('/src/database/db.ts'),s=await db.settings.get('settings-'+id);await db.settings.update(s.id,{dashboardCanvas:{...s.dashboardCanvas,styles:{date:{detail:'detailed'},time:{detail:'detailed'},weather:{detail:'detailed'}}},dashboardPlacements:{...s.dashboardPlacements,date:{x:0,y:0,w:3,h:3},time:{x:3,y:0,w:3,h:2},weather:{x:6,y:0,w:3,h:2}}})},uid)
 await page.locator('[data-date-detail=normal]').waitFor();await page.locator('[data-clock-detail=normal]').waitFor();assert.equal(await page.locator('.dashboard-date-grid > button').count(),7)
 await page.screenshot({path:'tests/artifacts/dashboard-detail-normal.png'})
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1);assert.deepEqual(await wall.boundingBox(),{x:0,y:0,width:390,height:844});await page.waitForFunction(()=>document.querySelector('.continue-body')?.clientHeight>80);assert.equal(await page.locator('.page-content').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');await page.screenshot({path:'tests/artifacts/dashboard-detail-mobile.png'})
 await page.setViewportSize({width:1600,height:1100});const scaled=page.locator('.dashboard-freeform-item[data-dashboard-item=time]'),boxBefore=await stableBox(scaled)
 await page.evaluate(async id=>{const{db}=await import('/src/database/db.ts'),s=await db.settings.get('settings-'+id);await db.settings.update(s.id,{dashboardCanvas:{...s.dashboardCanvas,styles:{...s.dashboardCanvas.styles,time:{detail:'auto',contentScale:150}}}})},uid)
 await page.waitForFunction(()=>{const el=document.querySelector('.dashboard-freeform-item[data-dashboard-item=time]>:not(.dashboard-font-probe)');return el&&getComputedStyle(el).zoom==='1.5'})
 assert.deepEqual(await stableBox(scaled),boxBefore,'Content scale does not move or resize outer card')
 const fit=await scaled.evaluate(el=>{const inner=el.querySelector(':scope>:not(.dashboard-font-probe)').getBoundingClientRect(),outer=el.getBoundingClientRect();return inner.right<=outer.right+1&&inner.bottom<=outer.bottom+1});assert.equal(fit,true,'Scaled content remains inside card')
 await page.screenshot({path:'tests/artifacts/dashboard-content-scale.png'});await page.reload();await scaled.locator('[data-clock-detail=small]').waitFor();assert.equal(await scaled.getAttribute('data-content-scaled'),'true')
 await go('/subjects');await wall.waitFor({state:'hidden'})
 await page.setViewportSize({width:1600,height:1100});await go('/settings?section=appearance&appearancePanel=editor');const editor=page.locator('.home-studio');await editor.waitFor();await editor.getByLabel('Масштаб холста',{exact:true}).selectOption('0.5');await editor.locator('.home-studio-item[data-item-id=time]').click();const properties=editor.getByRole('button',{name:'Свойства и группы',exact:true});if(await properties.isVisible())await properties.click();await editor.getByLabel('Детализация',{exact:true}).selectOption('minimal');await editor.locator('.home-studio-footer').getByRole('button',{name:'Сохранить',exact:true}).click()
 await page.waitForFunction(async uid=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+uid)).dashboardCanvas.styles.time.detail==='minimal',uid)
 await go('/');await page.locator('[data-clock-detail=small]').waitFor()
 await page.evaluate(async()=>{const {setWeatherPreferences}=await import('/src/services/weatherPreferences.ts');setWeatherPreferences({source:'icon'})});await page.waitForFunction(()=>document.querySelector('.dashboard-weather')?.title==='DWD ICON');await page.waitForFunction(()=>document.querySelector('.dashboard-weather strong')?.textContent==='17°');assert.ok(forecastRequests.some(q=>q.includes('models=icon_seamless')))
 const requestsBefore=forecastRequests.length;await page.evaluate(async()=>{const {setWeatherPreferences}=await import('/src/services/weatherPreferences.ts');setWeatherPreferences({enabled:false})});await page.waitForFunction(()=>!document.querySelector('.dashboard-weather strong'));assert.equal(forecastRequests.length,requestsBefore,'disabling forecast performs no new request')
 assert.deepEqual(errors,[])
 console.log('PASS: full-viewport Home gradient, detail caps, persisted mode, date/month/week/events/HW, clock/next lesson, hourly/daily forecast, narrow reading CTA and mobile')
}catch(e){await page.screenshot({path:'tests/artifacts/dashboard-detail-failure.png'});throw e}finally{await context.close();await browser.close()}
