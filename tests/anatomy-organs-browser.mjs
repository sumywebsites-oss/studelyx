import assert from 'node:assert/strict'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--enable-unsafe-swiftshader']})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
let failOrgan=false,organLoads=0,nerveLoads=0
await context.route('**/*',route=>{
 const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort()
 if(url.pathname.endsWith('/organs.glb')){organLoads++;if(failOrgan)return route.abort()}
 if(url.pathname.endsWith('/nervous.glb'))nerveLoads++
 return route.continue()
})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const canvas=page.locator('[data-anatomy-canvas]'),system=page.getByRole('combobox',{name:'Система',exact:true})
const ready=()=>page.locator('[data-anatomy-status=ready]').waitFor({timeout:90000})
const open=async()=>{await page.goto(origin+'/#/answers?tab=cheatsheets&sheet=anatomy-skeleton',{waitUntil:'domcontentloaded'});await ready()}
try{
 await page.goto(origin,{waitUntil:'domcontentloaded'})
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>0})
 await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const id=await createUserProfile({name:'Isolated organs QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false});useAppStore.getState().setDefaultUserId(id);await useAppStore.getState().selectUser(id)})
 await open();assert.equal(organLoads,0);assert.equal(nerveLoads,0)
 await canvas.evaluate(el=>{window.organsCanvas=el})
 await system.selectOption('organs');await ready();assert.equal(organLoads,1)
 assert.ok(await canvas.evaluate(el=>el===window.organsCanvas))
 assert.equal(await page.locator('.anatomy-bone-row').count(),18)
 await page.getByRole('button',{name:'Уся система',exact:true}).click()
 await page.screenshot({path:'tests/artifacts/anatomy-organs-overview.png'})
 const search=page.getByRole('searchbox',{name:'Назва структури або код FMA',exact:true})
 await search.fill('FMA7088');await page.locator('.anatomy-bone-select').click()
 await page.getByRole('tab',{name:'Інформація',exact:true}).click()
 assert.match(await page.locator('.anatomy-information').innerText(),/кровообіг/)
 await page.locator('.anatomy-related').getByRole('button',{name:'Права легеня · бронхи та судини',exact:true}).click()
 assert.equal(await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection'),'FMA7309')
 assert.match(await page.locator('.anatomy-information').innerText(),/альвеол/)
 await page.getByRole('button',{name:'Лише ця структура',exact:true}).click()
 await page.screenshot({path:'tests/artifacts/anatomy-organ-selected.png'})
 await page.getByRole('combobox',{name:'Режим органів',exact:true}).selectOption('male')
 await page.getByRole('tab',{name:'Каталог',exact:true}).click()
 assert.equal(await page.locator('.anatomy-bone-row').count(),21)
 await search.fill('FMA7211');await page.locator('.anatomy-bone-select').click()
 await page.getByRole('tab',{name:'Інформація',exact:true}).click()
 assert.match(await page.locator('.anatomy-information').innerText(),/Лейдіга/)
 await page.getByRole('combobox',{name:'Режим органів',exact:true}).selectOption('general')
 assert.equal(await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection'),'')
 await system.selectOption('nervous');await ready();assert.equal(nerveLoads,1)
 await page.getByRole('button',{name:'Уся система',exact:true}).click()
 await page.getByRole('tab',{name:'Каталог',exact:true}).click()
 assert.equal(await page.locator('.anatomy-bone-row').count(),12)
 await page.screenshot({path:'tests/artifacts/anatomy-nervous-overview.png'})
 await search.fill('фрагмент');assert.equal(await page.locator('.anatomy-bone-row').count(),1)
 await page.locator('.anatomy-bone-select').click();await page.getByRole('tab',{name:'Інформація',exact:true}).click()
 assert.match(await page.locator('.anatomy-information').innerText(),/лише верхній фрагмент/)
 await system.selectOption('organs');await ready();assert.equal(organLoads,1)
 await system.selectOption('nervous');await ready();assert.equal(nerveLoads,1)
 await page.addStyleTag({content:':root{font-size:24px!important;--app-font:monospace!important;--surface:#514864!important;--bg-elevated:#393144!important;--accent:#df8181!important;--accent-soft:#67475b!important;}'})
 await page.screenshot({path:'tests/artifacts/anatomy-nervous-large.png'})
 for(const width of [820,390]){await page.setViewportSize({width,height:900});assert.ok(await page.locator('.anatomy-viewer-modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1))}
 await page.screenshot({path:'tests/artifacts/anatomy-nervous-mobile.png'})
 await page.keyboard.press('Escape');await canvas.waitFor({state:'detached'});await page.setViewportSize({width:1440,height:1000})
 failOrgan=true;await open();await system.selectOption('organs');await page.locator('[data-anatomy-status=error]').waitFor()
 await system.selectOption('skeleton');await ready()
 await system.selectOption('organs');await page.locator('[data-anatomy-status=error]').waitFor()
 failOrgan=false;await page.getByRole('button',{name:'Спробувати ще раз',exact:true}).click();await ready()
 await page.evaluate(async()=>{
  const{anatomyPacks}=await import('/src/data/anatomyPacks.ts')
  for(const layer of ['organs','nervous'])for(const part of anatomyPacks[layer].parts){
   for(const lang of ['uk','ru','en'])for(const field of ['label','location','category','group','role','mechanism'])if(!part[field]?.[lang])throw Error(`Missing ${layer}/${part.id}/${field}/${lang}`)
   for(const id of part.related)if(!anatomyPacks[layer].parts.some(p=>p.id===id))throw Error('Broken relationship '+id)
  }
 })
 assert.deepEqual(errors,[])
 console.log('PASS organs/nervous UI: four persistent layers, modes, functional links, isolation, honest coverage, lazy fetch/cache, optional failure/retry, custom theme/mobile, complete localized notes.')
}catch(error){console.error(error);await page.screenshot({path:'tests/artifacts/anatomy-organs-failure.png'});process.exitCode=1}
finally{await context.close();await browser.close()}
