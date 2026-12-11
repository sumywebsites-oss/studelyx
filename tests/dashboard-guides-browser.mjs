import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1600,height:1100},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000)
const editor=page.locator('.home-studio'),item=id=>editor.locator('.home-studio-item[data-item-id='+id+']')
const go=route=>page.evaluate(route=>location.hash='#'+route,route)
const geom=id=>item(id).evaluate(e=>({x:parseFloat(e.style.left.slice(5))*12/100,y:(parseFloat(e.style.top)-4)/76,w:parseFloat(e.style.width.slice(5))*12/100,h:(parseFloat(e.style.height)+8)/76}))
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.005,`${actual} != ${expected}`)
let uid
async function seed(placements,extra={}){
 await go('/');await editor.waitFor({state:'hidden'})
 await page.evaluate(async({uid,placements,extra})=>{const{db}=await import('/src/database/db.ts'),{completeDashboardPlacements}=await import('/src/services/dashboardLayout.ts');localStorage.removeItem('studelyx-home-editor-draft-v3:'+uid);await db.settings.update('settings-'+uid,{dashboardLayoutMode:'custom',dashboardHiddenSections:['lesson','continue','today','academic','homework','stats','recent','favorites'],dashboardHiddenWidgets:[],dashboardPlacements:completeDashboardPlacements({date:{x:0,y:0,w:2,h:2},time:{x:4,y:3,w:2,h:2},weather:{x:8,y:6,w:2,h:2},streak:{x:10,y:9,w:2,h:1},...placements}),dashboardCanvas:{mode:'free',headerWidgets:[],styles:{},layerOrder:[],...extra}})},{uid,placements,extra})
 await page.goto(origin+'/#/settings?section=appearance&appearancePanel=editor');await editor.waitFor();await editor.getByLabel('Масштаб холста',{exact:true}).selectOption('0.5')
 if(await editor.getByRole('button',{name:'Сетка',exact:true}).getAttribute('aria-pressed')==='true')await editor.getByRole('button',{name:'Сетка',exact:true}).click()
 if(await editor.getByRole('button',{name:'Магниты',exact:true}).getAttribute('aria-pressed')!=='true')await editor.getByRole('button',{name:'Магниты',exact:true}).click()
}
async function drag(id,dx,dy,{resize=false,alt=false,zoom=.5}={}){
 await editor.getByLabel('Масштаб холста',{exact:true}).selectOption(String(zoom));await item(id).scrollIntoViewIfNeeded()
 if(resize)await item(id).click()
 const b=await (resize?item(id).locator('.home-studio-resize'):item(id)).boundingBox(),stage=await editor.locator('.home-studio-stage').boundingBox()
 const start={x:b.x+b.width/2,y:b.y+b.height/2}
 if(alt)await page.keyboard.down('Alt')
 await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(start.x+dx(stage.width/12),start.y+dy*76*zoom,{steps:12})
}
const release=async()=>{await page.mouse.up();await page.keyboard.up('Alt');await page.waitForFunction(()=>!document.querySelector('.home-studio-guide'))}
try{
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 uid=await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{db}=await import('/src/database/db.ts');const uid=await createUserProfile({name:'Magnetic guides QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await db.settings.update('settings-'+uid,{fontFamily:'Inter',seasonalEffects:false,interfaceSounds:false});await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid);return uid})
 await go('/settings?section=appearance&appearancePanel=editor');await editor.waitFor()
 for(const zoom of [.25,.5,1]){
  await seed({});await drag('date',cell=>4*cell+3,0,{zoom});await editor.locator('[data-guide-kind=align]').first().waitFor()
  near((await geom('date')).x,4)
  if(zoom===.5)await editor.screenshot({path:'tests/artifacts/dashboard-guides-align.png'})
  await release();near((await geom('date')).x,4)
  await editor.getByRole('button',{name:'Отменить',exact:true}).click();near((await geom('date')).x,0)
  await editor.getByRole('button',{name:'Повторить',exact:true}).click();near((await geom('date')).x,4)
 }
 console.log('PASS edge alignment, visible guides at 25/50/100%, Undo/Redo')
 await seed({});await drag('date',cell=>5*cell+3,0);near((await geom('date')).x,5);await release()
 await seed({});await drag('date',cell=>4*cell+3,0,{alt:true});assert.ok((await geom('date')).x>4.01);assert.equal(await editor.locator('.home-studio-guide').count(),0);await release()
 await seed({});await editor.getByRole('button',{name:'Магниты',exact:true}).click();await drag('date',cell=>4*cell+3,0);assert.ok((await geom('date')).x>4.01);await release();await page.reload();assert.equal(await editor.getByRole('button',{name:'Магниты',exact:true}).getAttribute('aria-pressed'),'false')
 await seed({});await drag('date',cell=>4*cell+3,0);await page.keyboard.press('Escape');await release();near((await geom('date')).x,0)
 console.log('PASS canvas centre, Alt, persistent off switch and Escape cancellation')
 await seed({time:{x:0,y:3,w:2,h:2},weather:{x:8,y:3,w:2,h:2},date:{x:3,y:0,w:2,h:2}})
 await drag('date',cell=>cell+3,3);await editor.locator('[data-guide-kind=gap]').first().waitFor();near((await geom('date')).x,4)
 assert.equal(await editor.locator('[data-guide-kind=gap]').count(),2);await editor.screenshot({path:'tests/artifacts/dashboard-guides-spacing.png'});await release()
 await seed({time:{x:7,y:4,w:3,h:3}});await drag('date',cell=>cell+2,1.04,{resize:true});await editor.locator('[data-guide-kind=size]').first().waitFor();near((await geom('date')).w,3);near((await geom('date')).h,3);await release()
 console.log('PASS equal spacing and same width/height resize')
 await seed({}, {styles:{time:{locked:true}}});await drag('date',cell=>4*cell+3,0);near((await geom('date')).x,4);await release()
 const locked=await geom('time');await drag('time',cell=>cell,1);await release();assert.deepEqual(await geom('time'),locked)
 await seed({}, {styles:{date:{rotation:5}}});await drag('date',cell=>4*cell+3,0);assert.equal(await editor.locator('.home-studio-guide').count(),0);await release()
 await seed({}, {headerWidgets:['time']});await drag('date',cell=>4*cell+3,0);assert.ok((await geom('date')).x>4.01,'header widget is not a canvas anchor');await release()
 await seed({date:{x:0,y:0,w:3,h:2},time:{x:0,y:0,w:3,h:2},weather:{x:6,y:4,w:3,h:2}},{collections:[{id:'qa-stack',kind:'stack',name:'Stack',items:['date','time'],activeItem:'date'}]})
 await drag('date',cell=>6*cell+3,0);near((await geom('date')).x,6);await release()
 await seed({date:{x:0,y:0,w:2,h:2},time:{x:2,y:0,w:2,h:2},weather:{x:6,y:4,w:2,h:2}},{collections:[{id:'qa-group',kind:'group',name:'Group',items:['date','time']}]})
 await drag('date',cell=>4*cell+3,0);near((await geom('date')).x,4);near((await geom('time')).x,6);await release()
 await editor.locator('.home-studio-footer').getByRole('button',{name:'Сохранить',exact:true}).click()
 await page.waitForFunction(async uid=>(await (await import('/src/database/db.ts')).db.settings.get('settings-'+uid)).dashboardPlacements.date.x===4,uid)
 await page.reload();near((await geom('date')).x,4);near((await geom('time')).x,6)
 await editor.getByRole('button',{name:'Предпросмотр',exact:true}).click();assert.equal(await editor.locator('.home-studio-guide').count(),0)
 await editor.getByRole('button',{name:'Редактор',exact:true}).click();await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1)
 assert.ok(await editor.getByRole('button',{name:'Магниты',exact:true}).isVisible());await editor.screenshot({path:'tests/artifacts/dashboard-guides-mobile.png'})
 assert.deepEqual(errors,[]);console.log('PASS locked anchors, rotated/header guards, stacks, groups, save/reload, clean preview and mobile toolbar')
}catch(error){await page.screenshot({path:'tests/artifacts/dashboard-guides-failure.png'});throw error}finally{await context.close();await browser.close()}
