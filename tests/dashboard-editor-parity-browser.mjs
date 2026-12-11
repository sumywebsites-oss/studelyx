import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.STUDY_TEST_URL
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1600,height:1100},reducedMotion:'reduce'})
await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000);page.setDefaultNavigationTimeout(90000)
const go=route=>page.evaluate(route=>{location.hash='#'+route},route)
const editor=page.locator('.home-studio')
const sample=()=>page.evaluate(()=>{
 const layout=document.querySelector('.dashboard-freeform-layout'),parent=layout.getBoundingClientRect()
 return {width:layout.clientWidth,flow:layout.dataset.readableFlow||'false',items:Object.fromEntries([...layout.querySelectorAll(':scope > [data-dashboard-item]')].map(node=>{
  const css=getComputedStyle(node),inner=node.querySelector(':scope > :not(.dashboard-font-probe)'),box=node.getBoundingClientRect()
  return [node.dataset.dashboardItem,{x:node.offsetLeft,y:node.offsetTop,w:node.clientWidth,h:node.clientHeight,position:css.position,background:css.backgroundColor,border:css.borderTopColor,shadow:css.boxShadow,blur:css.backdropFilter,opacity:css.opacity,innerBackground:getComputedStyle(inner).backgroundColor,innerOpacity:getComputedStyle(inner).opacity,capacity:node.dataset.dashboardCapacity,relativeX:box.x-parent.x}]
 }))}
})
try{
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{
  const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{completeDashboardPlacements}=await import('/src/services/dashboardLayout.ts'),{normalizeDashboardCanvas,DASHBOARD_STYLE_PRESETS}=await import('/src/services/dashboardCanvas.ts')
  const id=await createUserProfile({name:'Editor parity QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false})
  const placements=completeDashboardPlacements({academic:{x:0,y:0,w:3,h:3},homework:{x:0,y:0,w:3,h:3},continue:{x:3,y:0,w:4,h:5},lesson:{x:7,y:0,w:5,h:5},stats:{x:0,y:3,w:3,h:4},today:{x:3,y:5,w:9,h:4}})
  const canvas=normalizeDashboardCanvas({mode:'grid',headerWidgets:[],background:{kind:'aurora',readable:true,overlay:0,dim:0},styles:{continue:{contentScale:150},lesson:{contentScale:150},stats:{contentScale:150}},collections:[{id:'qa-stack',name:'QA stack',kind:'stack',items:['academic','homework'],activeItem:'academic',style:DASHBOARD_STYLE_PRESETS.Transparent,stack:{autoplay:false,contextual:false}}]})
  await db.settings.update('settings-'+id,{fontFamily:'Inter',fontSize:'large',seasonalEffects:false,reducedMotion:true,interfaceSounds:false,dashboardLayoutMode:'custom',dashboardHiddenWidgets:['date','time','weather','streak'],dashboardHiddenSections:['recent','favorites'],dashboardPlacements:placements,dashboardCanvas:canvas})
  await db.books.add({id:'parity-book',userId:id,subjectId:'algebra',titleRu:'Алгебра. Проверка редактора',titleUk:'Алгебра',author:'Демонстрационный автор',year:2026,grade:8,color:'#7f5daf',descriptionUk:'',descriptionRu:'',pageCount:200,currentPage:10,progress:5})
  useAppStore.getState().setDefaultUserId(id);await useAppStore.getState().selectUser(id);return id
 })
 await go('/');await page.locator('.dashboard-freeform-item[data-dashboard-item=continue]').waitFor();await page.waitForTimeout(400)
 const before=await sample();console.log('Home before editing:',before.width,'px, readable flow:',before.flow)
 await go('/settings?section=appearance&appearancePanel=editor');await editor.waitFor()
 await editor.getByLabel('Масштаб холста',{exact:true}).selectOption('0.5')
 await editor.locator('[data-item-id=continue]').click()
 const properties=editor.getByRole('button',{name:'Свойства и группы',exact:true});if(await properties.isVisible())await properties.click()
 await editor.getByRole('button',{name:'Transparent',exact:true}).click()
 await editor.locator('[data-item-id=lesson]').click();await editor.getByRole('button',{name:'Glass',exact:true}).click()
 await editor.locator('[data-item-id=academic]').click();await editor.getByRole('button',{name:'Transparent',exact:true}).click()
 await editor.locator('.home-studio-footer').getByRole('button',{name:'Сохранить',exact:true}).click()
 await page.waitForFunction(async id=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+id)).dashboardCanvas.styles.continue.backgroundOpacity===0,uid)
 const draft=await sample();await editor.screenshot({path:'tests/artifacts/editor-parity-editor.png'})
 await go('/');await page.locator('.dashboard-page:not(.dashboard-embedded-preview)').waitFor();await page.waitForTimeout(400)
 const live=await sample();console.log('Editor/Home width:',draft.width,live.width);await page.screenshot({path:'tests/artifacts/editor-parity-home.png'})
 assert.equal(live.flow,'false','A narrow desktop card must not rearrange the whole authored canvas')
 assert.ok(Math.abs(draft.width-live.width)<2,'Editor measures Home width, not the wider settings page')
 for(const id of Object.keys(draft.items))for(const key of ['x','y','w','h','capacity'])assert.equal(live.items[id][key],draft.items[id][key],`${id} ${key} matches editor`)
 const transparent=color=>color==='rgba(0, 0, 0, 0)'||/\/ 0\)$/.test(color)
 for(const state of [draft,live]){
  assert.ok(transparent(state.items.continue.background),'Transparent card wrapper');assert.ok(transparent(state.items.continue.innerBackground),'No opaque inner card');assert.equal(state.items.continue.innerOpacity,'1','Text remains fully visible');assert.ok(transparent(state.items.academic.background),'Transparent stack wrapper')
  assert.match(state.items.lesson.background,/\/ 0\.55\)/,'Glass opacity is not raised to 80%');assert.equal(state.items.lesson.blur,'blur(16px)')
 }
 await page.reload();await page.locator('.dashboard-page:not(.dashboard-embedded-preview)').waitFor();await page.waitForTimeout(300);assert.ok(transparent((await sample()).items.continue.background),'Transparency persists after reload')
 // Large fonts and content scale must not change desktop placement; phones keep their readable fallback.
 await page.setViewportSize({width:950,height:1000});await page.locator('[data-readable-flow=true]').waitFor()
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1)
 await page.setViewportSize({width:1600,height:1100});await page.waitForFunction(()=>!document.querySelector('[data-readable-flow=true]'))
 for(const width of [950,390]){
  await page.setViewportSize({width,height:1000})
  await go('/settings?section=appearance&appearancePanel=editor');await editor.waitFor()
  await editor.getByRole('button',{name:'Предпросмотр',exact:true}).click();await page.locator('.home-studio-live-preview [data-readable-flow=true]').waitFor();await page.waitForTimeout(200)
  const preview=await sample()
  await editor.screenshot({path:`tests/artifacts/editor-parity-preview-${width}.png`})
  await go('/');await page.locator('.dashboard-page:not(.dashboard-embedded-preview)').waitFor();await page.locator('[data-readable-flow=true]').waitFor();await page.waitForTimeout(200)
  const home=await sample();assert.ok(Math.abs(preview.width-home.width)<2,`preview width at ${width}`)
  for(const id of Object.keys(preview.items))for(const key of ['x','y','w','h','capacity'])assert.equal(home.items[id][key],preview.items[id][key],`${width}: ${id} ${key} matches readonly preview`)
 }
 for(const sidebarPosition of ['left','right','top','bottom']){
  await page.setViewportSize({width:1280,height:1000})
  await page.evaluate(async({uid,sidebarPosition})=>{const {db}=await import('/src/database/db.ts');await db.settings.update('settings-'+uid,{sidebarPosition})},{uid,sidebarPosition})
  await page.locator('.app-shell.sidebar-position-'+sidebarPosition).waitFor()
  await go('/settings?section=appearance&appearancePanel=editor');await editor.waitFor();await page.waitForTimeout(200)
  const preview=await sample()
  await go('/');await page.locator('.dashboard-page:not(.dashboard-embedded-preview)').waitFor();await page.waitForTimeout(200)
  const home=await sample();assert.ok(Math.abs(preview.width-home.width)<2,`${sidebarPosition} navigation width matches Home`)
 }
 assert.deepEqual(errors,[]);console.log('PASS: editor/Home geometry and detail parity, explicit 0% card/stack surfaces with readability enabled, visible text, save/reload and narrow-screen fallback')
}catch(error){await page.screenshot({path:'tests/artifacts/editor-parity-failure.png'});throw error}finally{await context.close();await browser.close()}
