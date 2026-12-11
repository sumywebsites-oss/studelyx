import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}),context=await browser.newContext({viewport:{width:1600,height:1100},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.setDefaultTimeout(25000);page.on('pageerror',e=>errors.push(e.message))
const editor=page.locator('.home-studio'),panel=editor.locator('.home-studio-collections'),go=async route=>{await page.evaluate(route=>location.hash='#'+route,route)}
const openEditor=async()=>{await go('/settings?section=appearance&appearancePanel=editor');await editor.waitFor();const properties=editor.getByRole('button',{name:'Свойства и группы',exact:true});if(await properties.isVisible())await properties.click()}
const pick=async name=>panel.getByRole('checkbox',{name:'Выбрать для объединения: '+name,exact:true}).check()
const save=async()=>{await editor.locator('.home-studio-footer').getByRole('button',{name:'Сохранить',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.home-studio-footer .primary-button')?.disabled)}
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-10-07T09:10:00'));await page.goto(origin);await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{
  const {createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{db}=await import('/src/database/db.ts'),{completeDashboardPlacements}=await import('/src/services/dashboardLayout.ts')
  const id=await createUserProfile({name:'Completion QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false})
  await db.settings.update('settings-'+id,{fontFamily:'Inter',reducedMotion:true,seasonalEffects:false,interfaceSounds:false,dashboardLayoutMode:'custom',dashboardHiddenWidgets:['streak'],dashboardHiddenSections:['continue','academic','stats','recent','favorites'],dashboardPlacements:completeDashboardPlacements(),dashboardCanvas:{mode:'free',headerWidgets:[],styles:{},layerOrder:[]}})
  for(let n=1;n<=5;n++){await db.bellPeriods.update(`regular-${id}-${n}`,{startTime:`${String(8+n).padStart(2,'0')}:00`,endTime:`${String(8+n).padStart(2,'0')}:40`});await db.scheduleLessons.add({id:'qa-lesson-'+n,userId:id,scheduleId:'schedule-'+id,dayOfWeek:3,lessonNumber:n,subjectId:'algebra',teacher:'Очень длинное имя учителя для проверки карточки',classroom:'21',bellPeriodId:`regular-${id}-${n}`,color:'#6284fa',note:'',online:false,onlineUrl:'',isActive:true})}
  await db.homework.add({id:'qa-hw',userId:id,subjectId:'algebra',assignedDate:'2026-10-07',dueDate:'2026-10-08',title:'Упражнение 24 — разбор решения',description:'Тестовое задание',status:'pending',attachments:[],personalNote:''})
  await db.books.add({id:'qa-book',userId:id,subjectId:'algebra',titleRu:'Алгебра: очень длинное название книги для проверки',titleUk:'Алгебра',author:'Очень длинное имя автора',year:2026,grade:8,color:'#6284fa',pageCount:200,currentPage:6,progress:3})
  await db.schoolEvents.add({id:'qa-vacation',userId:id,title:'Осенние каникулы',type:'vacation',startDate:'2026-10-20',endDate:'2026-10-25',createdAt:new Date().toISOString()})
  await db.history.add({id:'qa-history',userId:id,type:'book',title:'Длинное название материала',createdAt:new Date().toISOString()});await db.favorites.add({id:'qa-favorite',userId:id,type:'book',targetId:'qa-book',title:'Избранная книга',createdAt:new Date().toISOString()})
  await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id);return id
 })
 await go('/');await page.locator('.dashboard-page').waitFor();await openEditor();await page.getByText('0.4.1 beta',{exact:true}).waitFor()
 for(const name of ['Дата','Время','Погода'])await pick(name)
 await panel.getByRole('button',{name:'Создать контейнер',exact:true}).click()
 await panel.getByLabel('Название объединения',{exact:true}).fill('Школьный блок QA')
 await panel.getByLabel('Колонки контейнера',{exact:true}).fill('2');await panel.getByLabel('Высота внутри: Дата',{exact:true}).fill('260');await panel.getByLabel('Колонок занимает: Погода',{exact:true}).selectOption('2')
 const geometry=editor.locator('.home-studio-properties').getByRole('spinbutton')
 await geometry.nth(2).fill('6');await geometry.nth(3).fill('8')
 for(const name of ['Следующий урок','Сегодняшние уроки','Ближайшее задание'])await pick(name)
 await panel.getByRole('button',{name:'Динамический слот',exact:true}).click()
 await panel.getByLabel('Название объединения',{exact:true}).fill('Мой день QA')
 await geometry.nth(2).fill('6');await geometry.nth(0).fill('7');await geometry.nth(1).fill('1');await geometry.nth(3).fill('8')
 await panel.getByLabel('Начало правила 2',{exact:true}).fill('19:00')
 await save();await waitForData(page,async uid=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+uid)).dashboardCanvas.collections?.length===2,uid)
 const saved=await page.evaluate(async uid=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+uid)).dashboardCanvas,uid)
 assert.equal(saved.collections[0].kind,'container');assert.equal(saved.collections[1].kind,'dynamic');assert.equal(saved.collections[1].stack.rules[1].from,1140)
 await go('/');await editor.waitFor({state:'hidden'});const container=page.locator('[data-dashboard-container]'),slot=page.locator('[data-dynamic-slot=true]');await container.waitFor();await slot.locator('[data-stack-active=lesson]').waitFor()
 assert.equal(await container.locator('.dashboard-container-child').count(),3);assert.equal(await page.locator('.dashboard-freeform-item[data-dashboard-item=time]').count(),0)
 await page.mouse.move(0,0);await page.screenshot({path:'tests/artifacts/dashboard-complete-home.png',fullPage:true})
 const bounds=await slot.boundingBox();await page.clock.setFixedTime(new Date('2026-10-07T21:00:00'));await slot.locator('[data-stack-active=focus]').waitFor();assert.deepEqual(await slot.boundingBox(),bounds)
 assert.equal(await page.evaluate(async uid=>(await (await import('/src/database/db.ts')).db.focusSessions.where('userId').equals(uid).count()),uid),0,'showing Focus never starts a session')
 await slot.getByLabel('Пауза автосмены',{exact:true}).click();await page.mouse.move(0,0);await page.clock.setFixedTime(new Date('2026-10-07T09:10:00'));await page.waitForTimeout(1300);assert.equal(await slot.locator('[data-stack-active=focus]').count(),1)
 await slot.getByRole('combobox',{name:'Карточка в стеке',exact:true}).selectOption('today');await page.reload();await slot.locator('[data-stack-active=lesson]').waitFor();await container.waitFor()
 assert.deepEqual(await page.evaluate(async uid=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+uid)).dashboardCanvas,uid),saved)
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1);assert.equal(await container.locator('.dashboard-container-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),1)
 await container.screenshot({path:'tests/artifacts/dashboard-container-mobile.png'})
 await page.setViewportSize({width:1600,height:1100});await openEditor();await panel.locator('.home-studio-collection-list button').filter({hasText:'Школьный блок QA'}).click();await panel.getByLabel('Колонки контейнера',{exact:true}).fill('3');await editor.locator('.home-studio-footer').getByRole('button',{name:'Отмена',exact:true}).click();await waitForData(page,async uid=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+uid)).dashboardCanvas.collections[0].container.columns===2,uid)
 console.log('PASS container creation/internal sizes, dynamic UI rules, live lesson/evening Focus, no session side effects, pause, reload, mobile and Cancel')
 // Separate synthetic layout: all active widget types, explicit levels, large fonts and minimum widths.
 await go('/');await editor.waitFor({state:'hidden'});const ids=['date','time','weather','streak','lesson','continue','today','academic','homework','stats']
 for(const level of ['minimal','normal','detailed']){
  await page.evaluate(async({uid,ids,level})=>{const {db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{dashboardHiddenWidgets:[],dashboardHiddenSections:[],dashboardCanvas:{mode:'free',headerWidgets:[],layerOrder:ids,styles:Object.fromEntries(ids.map(id=>[id,{detail:level}]))},dashboardPlacements:Object.fromEntries(ids.map((id,i)=>[id,{x:i%2*6,y:Math.floor(i/2)*9,w:6,h:9}]))})},{uid,ids,level})
  const expected={minimal:'small',normal:'normal',detailed:'large'}[level];await page.locator(`.current-card[data-detail=${expected}]`).waitFor()
  await page.waitForFunction(expected=>document.querySelector('.today-list')?.dataset.detail===expected,expected)
  assert.equal(await page.locator('.today-row').count(),level==='minimal'?1:level==='normal'?3:5)
  assert.equal(await page.locator('.dashboard-lesson-summary').count(),level==='detailed'?1:0)
  assert.equal(await page.locator('.current-card .inline-meta').filter({hasText:'кабинет 21'}).isVisible(),level!=='minimal','room remains visible in normal/detailed mode')
  assert.equal(await page.locator('.current-card .inline-meta').filter({hasText:'Очень длинное имя учителя'}).isVisible(),level==='detailed','teacher is shown in detailed mode')
  assert.equal(await page.locator('.dashboard-continue-details').count(),level==='detailed'?1:0)
  assert.equal(await page.locator('.dashboard-streak-expanded>.streak-week').count(),level==='detailed'?1:0)
  assert.equal(await page.locator('.academic-status-card>ul').count(),level==='detailed'?1:0)
  const materialColumns=page.locator('.material-hub-columns');assert.equal(await materialColumns.isVisible(),level!=='minimal')
  assert.equal(await page.locator('[data-material-list=favorites]').isVisible(),level==='detailed')
 }
 for(const width of [1600,950,390])for(const font of ['Inter','Comic Sans MS'])for(const scale of [75,150]){
  await page.setViewportSize({width,height:1000});await page.evaluate(async({uid,ids,font,scale,width})=>{const {db}=await import('/src/database/db.ts'),s=await db.settings.get('settings-'+uid);await db.settings.update(s.id,{fontFamily:font,fontSize:scale===150?'large':'normal',dashboardCanvas:{...s.dashboardCanvas,cards:{countdown:scale===150?'ring':'minimal',books:'3d'},styles:Object.fromEntries(ids.map(id=>[id,{detail:'detailed',contentScale:scale}]))},dashboardPlacements:Object.fromEntries(ids.map((id,i)=>[id,{x:i%3*4,y:Math.floor(i/3)*5,w:width===950?2:4,h:5}]))})},{uid,ids,font,scale,width})
  await page.waitForTimeout(300);await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1)
  if(width===950||width===390)await page.locator('[data-readable-flow=true]').waitFor()
  const actual=await page.evaluate(async uid=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+uid)).dashboardPlacements,uid)
  assert.equal(actual.lesson.w,width===950?2:4,'readability fallback never overwrites the canvas')
  const bad=await page.locator('.dashboard-freeform-item').evaluateAll(nodes=>nodes.filter(el=>el.scrollWidth>el.clientWidth+3&&getComputedStyle(el).overflowX==='visible').map(el=>el.dataset.dashboardItem))
  assert.deepEqual(bad,[],`no escaping horizontal content at ${width}/${font}/${scale}`)
  if(width===950&&font==='Comic Sans MS'&&scale===150)await page.screenshot({path:'tests/artifacts/dashboard-adaptive-matrix.png',fullPage:true})
 }
 assert.deepEqual(errors,[]);console.log('PASS all active card detail levels; 12 viewport/font/content-scale scenes (10 widget types each); ring/minimal and 3D cover; no runtime errors')
}catch(e){await page.screenshot({path:'tests/artifacts/dashboard-completion-failure.png',fullPage:true});throw e}finally{await context.close();await browser.close()}
