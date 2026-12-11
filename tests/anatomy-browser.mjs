import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { waitForData } from './browserWait.mjs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--enable-unsafe-swiftshader']})
const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
let failModel = false, corruptModel = false, modelLoads = 0
await context.route('**/*', async route => {
  const url = new URL(route.request().url())
  if(url.hostname !== '127.0.0.1')return route.abort()
  if(url.pathname.endsWith('/skeleton.glb')) {
    modelLoads++
    if(failModel)return route.abort()
    if(corruptModel){const response=await route.fetch(),body=await response.body();body[body.length-1]^=1;return route.fulfill({response,body})}
  }
  return route.continue()
})
const page=await context.newPage(), errors=[]
page.on('pageerror',error=>errors.push(error.message))
page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(90000)
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const open=async()=>{await page.goto(origin+'/#/answers?tab=cheatsheets&sheet=anatomy-skeleton',{waitUntil:'domcontentloaded'});await page.reload({waitUntil:'domcontentloaded'})}
await mkdir('tests/artifacts',{recursive:true})
try {
  await page.goto(origin,{waitUntil:'domcontentloaded'})
  await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>0})
  await page.evaluate(async()=>{
    const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
    const uid=await createUserProfile({name:'Anatomy QA only',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false})
    useAppStore.getState().setDefaultUserId(uid);await useAppStore.getState().selectUser(uid)
  })
  await page.goto(origin+'/#/answers?tab=cheatsheets',{waitUntil:'domcontentloaded'})
  await page.getByRole('button',{name:'Біологія',exact:true}).click()
  assert.equal(modelLoads,0,'model is not requested when browsing subjects')
  await page.locator('.cheat-card').filter({hasText:'Анатомія · 3D-атлас'}).click()
  await page.locator('[data-anatomy-status=ready]').waitFor({timeout:90000})
  assert.equal(await page.locator('[data-anatomy-canvas]').count(),1)
  assert.equal(await page.locator('.anatomy-bone-row').count(),199)
  await page.screenshot({path:'tests/artifacts/anatomy-overview-desktop.png'})
  await page.getByRole('combobox',{name:'Відділ',exact:true}).selectOption('skull')
  await page.getByRole('button',{name:'Лише цей відділ',exact:true}).click()
  await page.getByText('176 приховано',{exact:false}).waitFor()
  await page.screenshot({path:'tests/artifacts/anatomy-skull-region.png'})
  // Raycast on a real visible bone; hover label identifies a successful hit.
  const stage=await page.locator('[data-anatomy-canvas]').boundingBox()
  let hitPoint=null
  for (const fraction of [.5,.45,.55,.4,.6]) {
    const point={x:stage.x+stage.width*.5,y:stage.y+stage.height*fraction}
    await page.mouse.move(point.x,point.y)
    if(await page.locator('.anatomy-hover-label').count()){hitPoint=point;break}
  }
  assert.ok(hitPoint,'a visible skull bone can be raycast')
  await page.mouse.click(hitPoint.x,hitPoint.y)
  assert.ok(await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection'))
  await page.getByRole('button',{name:'Скасувати приховування',exact:true}).click()
  await page.getByText('199 видно',{exact:true}).waitFor()
  await page.getByRole('combobox',{name:'Відділ',exact:true}).selectOption('all')
  await page.getByRole('button',{name:'Загальний вигляд',exact:true}).click()
  const search=page.getByRole('searchbox',{name:'Назва кістки або код FMA'})
  await search.fill('стегнова')
  assert.equal(await page.locator('.anatomy-bone-select').count(),2)
  await page.locator('.anatomy-bone-select').filter({hasText:'праворуч'}).click()
  await page.locator('[data-anatomy-selection=FMA24474]').waitFor()
  await page.getByRole('button',{name:'Наблизити',exact:true}).click()
  await page.getByRole('button',{name:'Лише ця кістка',exact:true}).click()
  await page.getByText('198 приховано',{exact:false}).waitFor()
  await page.screenshot({path:'tests/artifacts/anatomy-femur-isolated.png'})
  await page.getByRole('button',{name:/Показати всі · 198/}).click()
  await search.fill('FMA52748')
  await page.locator('.anatomy-bone-select').click()
  await page.getByRole('button',{name:'Наблизити',exact:true}).click()
  await page.screenshot({path:'tests/artifacts/anatomy-jaw-focus.png'})
  // Camera dragging must not change selection.
  await search.fill('');await page.getByRole('button',{name:'Загальний вигляд',exact:true}).click()
  const canvas=page.locator('[data-anatomy-canvas]'),rect=await canvas.boundingBox()
  const prior=await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection')
  await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.68,rect.y+rect.height*.58,{steps:12});await page.mouse.up()
  assert.equal(await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection'),prior)
  assert.equal(await page.getByRole('combobox',{name:'Ракурс',exact:true}).inputValue(),'free')
  await page.getByRole('button',{name:'Загальний вигляд',exact:true}).click()
  assert.equal(await page.getByRole('combobox',{name:'Ракурс',exact:true}).inputValue(),'front')
  await canvas.focus();await page.keyboard.press('+');await page.keyboard.press('Home')
  // Mobile keeps a real canvas and the usable bone list.
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))))
  await page.screenshot({path:'tests/artifacts/anatomy-mobile.png'})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const modal=page.locator('.anatomy-viewer-modal')
  assert.ok(await modal.evaluate(node=>node.scrollWidth<=node.clientWidth+1))
  await page.setViewportSize({width:1440,height:1000})
  await page.keyboard.press('Escape');await page.locator('[data-anatomy-canvas]').waitFor({state:'detached'})
  assert.equal(await page.locator('.anatomy-workspace').count(),0)
  // Offline/missing model is explicit; text data remains available, retry works.
  failModel=true;await open();await page.locator('[data-anatomy-status=error]').waitFor()
  assert.equal(await page.locator('.anatomy-bone-row').count(),199)
  assert.equal(await page.locator('[data-anatomy-canvas]').count(),0)
  await page.screenshot({path:'tests/artifacts/anatomy-model-error.png'})
  failModel=false;await page.getByRole('button',{name:'Спробувати ще раз',exact:true}).click();await page.locator('[data-anatomy-status=ready]').waitFor({timeout:90000})
  await page.keyboard.press('Escape');corruptModel=true;await open();await page.locator('[data-anatomy-status=error]').waitFor();corruptModel=false
  assert.equal(await page.locator('[data-anatomy-canvas]').count(),0,'corrupt model does not render')
  // Remount after failed load, then exercise GPU context loss and clean recovery.
  await page.getByRole('button',{name:'Спробувати ще раз',exact:true}).click();await page.locator('[data-anatomy-status=ready]').waitFor({timeout:90000})
  await page.locator('[data-anatomy-canvas]').evaluate(canvas=>canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true})))
  await page.locator('[data-anatomy-status=error]').waitFor()
  assert.equal(await page.locator('[data-anatomy-canvas]').count(),0)
  await page.getByRole('button',{name:'Спробувати ще раз',exact:true}).click();await page.locator('[data-anatomy-status=ready]').waitFor({timeout:90000})
  await page.keyboard.press('Escape')
  assert.deepEqual(errors,[])
  console.log('PASS: real 199-bone model, lazy load, search/selection, focus/isolate/restore, drag vs click, mobile, errors, integrity, context loss and disposal; no user data touched.')
} catch(error) { await page.screenshot({path:'tests/artifacts/anatomy-failure.png'});console.error(errors);throw error }
finally { await context.close();await browser.close() }
