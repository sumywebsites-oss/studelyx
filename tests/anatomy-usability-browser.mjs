import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { waitForData } from './browserWait.mjs'
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--enable-unsafe-swiftshader']})
const context=await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'no-preference'})
await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())
const page=await context.newPage(),errors=[]
page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(30000)
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const canvas=page.locator('[data-anatomy-canvas]')
const settled=()=>page.waitForFunction(()=>document.querySelector('[data-anatomy-canvas]')?.dataset.cameraMoving==='false')
const layout=()=>page.evaluate(()=>{
  const box=selector=>{const el=document.querySelector(selector),r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,width:r.width,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth}}
  return {panel:box('.anatomy-side-panel'),list:box('.anatomy-bone-list'),modal:box('.anatomy-viewer-modal')}
})
try {
  await mkdir('tests/artifacts',{recursive:true})
  await page.goto(origin,{waitUntil:'domcontentloaded'})
  await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>0})
  await page.evaluate(async()=>{
    const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
    const uid=await createUserProfile({name:'Isolated anatomy usability QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
    useAppStore.getState().setDefaultUserId(uid);await useAppStore.getState().selectUser(uid)
  })
  await page.goto(origin+'/#/answers?tab=cheatsheets&sheet=anatomy-skeleton',{waitUntil:'domcontentloaded'})
  await page.locator('[data-anatomy-status=ready]').waitFor({timeout:90000})
  // A wide font, 150% text, translucent purple panels and red accent approximate
  // the user's custom theme without accessing their real profile or font files.
  await page.addStyleTag({content:':root { font-size:24px!important; --app-font:monospace!important; --surface:rgba(81,72,100,.91)!important; --bg-elevated:#393144!important; --line:#726780!important; --line-strong:#908399!important; --accent:#df8181!important; --accent-2:#ffb4b4!important; --accent-soft:#67475b!important; }'})
  const search=page.getByRole('searchbox',{name:'Назва кістки або код FMA'})
  await search.fill('FMA24474');await page.locator('.anatomy-bone-select').click()
  await page.getByRole('button',{name:'Очистити пошук',exact:true}).click()
  await page.getByRole('combobox',{name:'Відділ',exact:true}).selectOption('arms')
  let sizes=await layout()
  assert.ok(sizes.list.height>=100,`usable catalogue: ${JSON.stringify(sizes)}`)
  assert.ok(sizes.list.bottom<=sizes.panel.bottom+1,'catalogue stays inside its panel')
  assert.ok(sizes.modal.scrollWidth<=sizes.modal.clientWidth+1,'no horizontal overflow')
  await page.screenshot({path:'tests/artifacts/anatomy-custom-large.png'})
  const catalog=page.getByRole('tab',{name:'Каталог',exact:true}),info=page.getByRole('tab',{name:'Інформація',exact:true})
  await catalog.focus();await page.keyboard.press('ArrowRight')
  assert.equal(await info.getAttribute('aria-selected'),'true')
  assert.ok(await page.locator('#anatomy-info-panel').isVisible());assert.ok(!await page.locator('#anatomy-catalog-panel').isVisible())
  await page.screenshot({path:'tests/artifacts/anatomy-information-large.png'})
  await page.keyboard.press('Home');assert.equal(await catalog.getAttribute('aria-selected'),'true')
  await page.getByRole('combobox',{name:'Відділ',exact:true}).selectOption('all')
  await search.fill('стегнова')
  // Filtered groups can still be collapsed, then reopened.
  const heading=page.locator('.anatomy-region-heading').first()
  await heading.click();assert.equal(await heading.getAttribute('aria-expanded'),'false')
  await heading.click();await page.locator('.anatomy-bone-select').filter({hasText:'праворуч'}).click()
  await page.getByRole('button',{name:'Наблизити',exact:true}).click();await settled()
  await page.getByRole('button',{name:'Лише ця кістка',exact:true}).click();await settled()
  await page.getByRole('combobox',{name:'Видимість у каталозі',exact:true}).selectOption('hidden')
  assert.equal(await page.locator('.anatomy-bone-select').count(),1)
  await page.getByRole('button',{name:'Скасувати приховування',exact:true}).click()
  await page.getByRole('combobox',{name:'Видимість у каталозі',exact:true}).selectOption('all')
  await page.getByRole('button',{name:'Загальний вигляд',exact:true}).click();await settled()
  const before=(await canvas.boundingBox()).width
  await page.getByRole('button',{name:'Тільки модель',exact:true}).click();await settled()
  await page.waitForFunction(width=>document.querySelector('[data-anatomy-canvas]').getBoundingClientRect().width>width+200,before)
  assert.ok(!await page.locator('.anatomy-side-panel').isVisible())
  // Unlike reduced-motion coverage, camera controls must finish smooth moves.
  await page.getByRole('button',{name:'Збільшити',exact:true}).click();await settled()
  assert.equal(await canvas.evaluate(el=>el.getContext('webgl2').getContextAttributes().alpha),false)
  const drag=async()=>{const r=await canvas.boundingBox();await page.mouse.move(r.x+r.width*.45,r.y+r.height*.45);await page.mouse.down();await page.mouse.move(r.x+r.width*.56,r.y+r.height*.52,{steps:16});await page.mouse.up()}
  const selection=await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection')
  await page.getByRole('button',{name:'Пересувати',exact:true}).click();assert.equal(await canvas.getAttribute('data-tool'),'pan');await drag()
  assert.equal(await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection'),selection)
  await page.getByRole('button',{name:'Обирати',exact:true}).click();assert.equal(await canvas.getAttribute('data-tool'),'select');await drag()
  await page.getByRole('button',{name:'Обертати',exact:true}).click();await drag()
  await page.getByRole('button',{name:'Загальний вигляд',exact:true}).click();await settled()
  assert.equal(await canvas.count(),1)
  await page.screenshot({path:'tests/artifacts/anatomy-model-only-large.png'})
  await page.getByRole('button',{name:'Показати панель',exact:true}).click()
  // At tablet width the entire panel has its own bounded area below the stage.
  await page.setViewportSize({width:820,height:900})
  await page.locator('.anatomy-side-panel').scrollIntoViewIfNeeded()
  sizes=await layout();assert.ok(sizes.list.height>=100);assert.ok(sizes.list.bottom<=sizes.panel.bottom+1)
  // Summaries are reachable, and a single focus trap wraps backwards to the end.
  await page.locator('.anatomy-about summary').focus();await page.keyboard.press('Tab')
  assert.ok(await page.locator('.modal-header button').evaluate(el=>el===document.activeElement))
  await page.keyboard.press('Shift+Tab')
  assert.ok(await page.locator('.anatomy-about summary').evaluate(el=>el===document.activeElement))
  await page.keyboard.press('Escape');await canvas.waitFor({state:'detached'})
  // Exercise the real controller in an isolated host as well: tool labels alone
  // must not pass a test if the underlying camera interaction is wrong.
  await page.evaluate(async()=>{
    const {AnatomyScene}=await import('/src/services/anatomyScene.ts')
    const host=document.createElement('div');host.style.cssText='position:fixed;inset:40px;width:500px;height:500px;z-index:999999;background:#12212d';document.body.append(host)
    const scene=new AnatomyScene(host,{onSelect:()=>{},onHover:()=>{},onContextLost:()=>{},canvasLabel:'Isolated QA scene',onViewChange:()=>{}})
    scene.controls.enableDamping=false
    window.anatomyQa={scene,host}
  })
  const metrics=()=>page.evaluate(()=>({position:window.anatomyQa.scene.camera.position.toArray(),target:window.anatomyQa.scene.controls.target.toArray()}))
  const tool=mode=>page.evaluate(mode=>window.anatomyQa.scene.setTool(mode),mode)
  const qaCanvas=page.getByLabel('Isolated QA scene')
  const qaDrag=async()=>{const r=await qaCanvas.boundingBox();await page.mouse.move(r.x+200,r.y+200);await page.mouse.down();await page.mouse.move(r.x+300,r.y+260,{steps:8});await page.mouse.up()}
  const delta=(a,b)=>a.map((v,i)=>v-b[i]),close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-6)
  await tool('pan');let start=await metrics();await qaDrag();let end=await metrics()
  assert.ok(!close(start.position,end.position),'pan actually moves the camera')
  assert.ok(close(delta(end.position,start.position),delta(end.target,start.target)),'pan moves camera and target together')
  await tool('orbit');start=await metrics();await qaDrag();end=await metrics()
  assert.ok(!close(start.position,end.position),'orbit actually changes camera position');assert.ok(close(start.target,end.target),'orbit keeps its target')
  await tool('select');start=await metrics();await qaDrag();end=await metrics()
  assert.ok(close(start.position,end.position)&&close(start.target,end.target),'selection drag does not move the camera')
  await page.mouse.wheel(0,-180)
  await page.waitForFunction(before=>window.anatomyQa.scene.camera.position.toArray().some((v,i)=>Math.abs(v-before[i])>1e-4),start.position)
  await page.evaluate(()=>{window.anatomyQa.scene.dispose();window.anatomyQa.host.remove();delete window.anatomyQa})
  assert.deepEqual(errors,[])
  console.log('PASS: large custom theme, bounded catalogue, panel tabs/keyboard, collapsed groups, visibility filters, wide mode, smooth camera, tools, opaque single canvas, focus trapping.')
} catch(error) { await page.screenshot({path:'tests/artifacts/anatomy-usability-failure.png'});throw error }
finally { await browser.close() }
