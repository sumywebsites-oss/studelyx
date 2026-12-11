import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--enable-unsafe-swiftshader']})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
let failMuscles=false,holdMuscles=false,release=null,muscleLoads=0
await context.route('**/*',async route=>{
 const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort()
 if(url.pathname.endsWith('/muscles.glb')){muscleLoads++;if(failMuscles)return route.abort();if(holdMuscles)await new Promise(resolve=>{release=resolve})}
 try{return await route.continue()}catch{}
})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const canvas=page.locator('[data-anatomy-canvas]'),system=page.getByRole('combobox',{name:'Система',exact:true})
const ready=()=>page.locator('[data-anatomy-status=ready]').waitFor({timeout:90000})
const open=async()=>{await page.goto(origin+'/#/answers?tab=cheatsheets&sheet=anatomy-skeleton',{waitUntil:'domcontentloaded'});await ready()}
try {
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded'})
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.subjects.count())>0})
 await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const uid=await createUserProfile({name:'Isolated muscle QA',grade:8,language:'uk',theme:'dark',includeBooks:false,includeSources:false});useAppStore.getState().setDefaultUserId(uid);await useAppStore.getState().selectUser(uid)})
 await open();assert.equal(muscleLoads,0)
 await canvas.evaluate(el=>{window.firstAnatomyCanvas=el})
 await system.selectOption('muscles');await ready()
 assert.equal(await page.locator('.anatomy-bone-row').count(),48);assert.equal(muscleLoads,1)
 assert.ok(await canvas.evaluate(el=>el===window.firstAnatomyCanvas),'one persistent canvas')
 await page.screenshot({path:'tests/artifacts/anatomy-muscles-overview.png'})
 const search=page.getByRole('searchbox',{name:'Назва м’яза, частини або код FMA',exact:true})
 await search.fill('FMA34682');await page.locator('.anatomy-bone-select').click()
 await page.getByRole('tab',{name:'Інформація',exact:true}).click()
 assert.match(await page.locator('.anatomy-information').innerText(),/Відводить руку/)
 assert.match(await page.locator('.anatomy-information').innerText(),/Навколо плечового/)
 await page.getByRole('button',{name:'Лише цей м’яз',exact:true}).click()
 await page.getByText('45 приховано',{exact:false}).waitFor()
 await page.getByRole('button',{name:'Скасувати приховування',exact:true}).click()
 await page.getByRole('button',{name:'Наблизити',exact:true}).click()
 await page.getByRole('checkbox',{name:'Скелет-орієнтир',exact:true}).uncheck()
 await page.getByRole('button',{name:'Лише ця частина м’яза',exact:true}).click()
 await page.screenshot({path:'tests/artifacts/anatomy-deltoid-isolated.png'})
 // Find a real muscle under the pointer and select it by raycast.
 const rect=await canvas.boundingBox();let hit=false
 for(const x of [.5,.45,.55])for(const y of [.5,.4,.6]){
   if(hit)break;await page.mouse.move(rect.x+rect.width*x,rect.y+rect.height*y)
   if(await page.locator('.anatomy-hover-label').count()){await page.mouse.down();await page.mouse.up();hit=true}
 }
 assert.ok(hit,'raycast hits the muscle, not the guide skeleton')
 assert.equal(await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection'),'FMA34682')
 await page.getByRole('tab',{name:'Каталог',exact:true}).click()
 await page.getByText('47 приховано',{exact:false}).waitFor()
 await page.getByRole('button',{name:'Скасувати приховування',exact:true}).click()
 await page.getByText('48 видно',{exact:true}).waitFor()
 await system.selectOption('skeleton');await ready();assert.equal(await page.locator('.anatomy-bone-row').count(),199)
 await system.selectOption('muscles');await ready();assert.equal(muscleLoads,1,'cached within the same open scene')
 await page.getByRole('button',{name:'Загальний вигляд',exact:true}).click()
 await page.getByRole('checkbox',{name:'Скелет-орієнтир',exact:true}).check()
 // Same stress case as the user's theme, plus small-screen controls.
 await page.addStyleTag({content:':root{font-size:24px!important;--app-font:monospace!important;--surface:#514864!important;--bg-elevated:#393144!important;--accent:#df8181!important;--accent-soft:#67475b!important;}'})
 await page.screenshot({path:'tests/artifacts/anatomy-muscles-large.png'})
 for(const width of [820,390]){await page.setViewportSize({width,height:900});assert.ok(await page.locator('.anatomy-viewer-modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1))}
 await page.screenshot({path:'tests/artifacts/anatomy-muscles-mobile.png'})
 await page.keyboard.press('Escape');await canvas.waitFor({state:'detached'});await page.setViewportSize({width:1440,height:1000})
 // A failed optional layer must leave the already working skeleton usable.
 failMuscles=true;await open();await system.selectOption('muscles');await page.locator('[data-anatomy-status=error]').waitFor()
 assert.equal(await page.locator('.anatomy-bone-row').count(),48)
 await system.selectOption('skeleton');await ready();assert.equal(await canvas.count(),1)
 await system.selectOption('muscles');await page.locator('[data-anatomy-status=error]').waitFor()
 failMuscles=false;await page.getByRole('button',{name:'Спробувати ще раз',exact:true}).click();await ready()
 await page.keyboard.press('Escape');await canvas.waitFor({state:'detached'})
 // Rapid switching aborts the pending muscle download; a late response cannot
 // change the active system or attach a second scene.
 holdMuscles=true;await open();const loads=muscleLoads;await system.selectOption('muscles')
 await page.waitForFunction(()=>document.querySelector('[data-anatomy-status=loading]'))
 for(let n=0;!release&&n<100;n++)await new Promise(resolve=>setTimeout(resolve,20))
 assert.ok(release);await system.selectOption('skeleton');await ready();holdMuscles=false;release();release=null
 assert.equal(await page.locator('[data-anatomy-layer]').getAttribute('data-anatomy-layer'),'skeleton')
 await system.selectOption('muscles');await ready();assert.ok(muscleLoads>=loads+2)
 assert.equal(await canvas.count(),1)
 // Inspect the real controller's shared coordinates and camera preservation.
 await page.evaluate(async()=>{
   const {AnatomyScene}=await import('/src/services/anatomyScene.ts'),{anatomyPacks}=await import('/src/data/anatomyPacks.ts')
   for(const part of anatomyPacks.muscles.parts)for(const lang of ['uk','ru','en'])if(!part.role[lang]||!part.location[lang])throw Error('Missing muscle description')
   const host=document.createElement('div');host.style.cssText='position:fixed;width:300px;height:400px;left:-1000px';document.body.append(host)
   const scene=new AnatomyScene(host,{onSelect:()=>{},onHover:()=>{},onContextLost:()=>{},canvasLabel:'QA',onViewChange:()=>{}})
   try {
    await scene.setModel(await(await fetch('/content/anatomy-skeleton-v1/skeleton.glb')).arrayBuffer(),new Set(anatomyPacks.skeleton.parts.map(p=>p.id)))
    scene.view('back',false);const camera=scene.camera.position.clone(),origin=scene.root.position.clone()
    await scene.addModel(await(await fetch('/content/anatomy-muscles-v1/muscles.glb')).arrayBuffer(),new Set(anatomyPacks.muscles.parts.map(p=>p.id)),'muscles')
    if(!scene.camera.position.equals(camera)||!scene.root.position.equals(origin))throw Error('Layer changed camera/body frame')
    for(const root of scene.root.children)if(root.position.length()>1e-9)throw Error('Independently centred layer')
    scene.setLayer('muscles',true);scene.sync(null,new Set())
    if([...scene.meshes.values()].flat().filter(m=>m.visible).length!==247)throw Error('Missing combined geometry')
    scene.setLayer('muscles',false)
    if([...scene.meshes.values()].flat().filter(m=>m.visible).length!==48)throw Error('Guide toggle failed')
   }finally{scene.dispose();host.remove()}
 })
 for(const [language,searchName,infoName,expected] of [['ru','Название мышцы, части или код FMA','Информация','Помогает сгибать и приводить'],['en','Muscle, portion or FMA code','Information','Assists shoulder flexion and adduction']]){
   await page.evaluate(async language=>(await import('/src/store/useAppStore.ts')).useAppStore.setState({language}),language)
   await page.getByRole('searchbox',{name:searchName,exact:true}).waitFor();await ready()
   await page.getByRole('searchbox',{name:searchName,exact:true}).fill('FMA37665');await page.locator('.anatomy-bone-select').click()
   await page.getByRole('tab',{name:infoName,exact:true}).click();assert.ok((await page.locator('.anatomy-information').innerText()).includes(expected))
   await page.locator('#anatomy-catalog-tab').click()
 }
 await canvas.evaluate(el=>el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
 await page.locator('[data-anatomy-status=error]').waitFor()
 await page.getByRole('button',{name:'Try again',exact:true}).click();await ready()
 assert.equal(await canvas.count(),1);assert.equal(await canvas.getAttribute('data-layer'),'muscles')
 assert.equal(await page.locator('.anatomy-bone-row').count(),1,'current search survives context recovery')
 assert.equal(await page.locator('[data-anatomy-selection]').getAttribute('data-anatomy-selection'),'FMA37665')
 await page.keyboard.press('Escape');await canvas.waitFor({state:'detached'});assert.deepEqual(errors,[])
 console.log('PASS muscle browser: lazy 48-part layer, 14 descriptions, shared frame and camera, single canvas, raycast, guide, hide/isolate/undo, large/mobile layout, retry and switching races.')
}catch(error){await page.screenshot({path:'tests/artifacts/anatomy-muscles-failure.png'});throw error}
finally{release?.();await browser.close()}
