import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}),context=await browser.newContext({viewport:{width:1280,height:1000},reducedMotion:'reduce',hasTouch:true})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="150" height="210"><rect width="150" height="210" fill="#207863"/><text x="15" y="70" fill="white" font-size="22">QA FRONT</text></svg>'
await context.route(origin+'/cover-ok.svg',r=>r.fulfill({contentType:'image/svg+xml',body:svg}))
await context.route(origin+'/cover-broken.svg',r=>r.fulfill({status:404,contentType:'text/plain',body:'not found'}))
let releaseSlow;const slowGate=new Promise(r=>releaseSlow=r)
await context.route(origin+'/cover-slow.svg',async r=>{await slowGate;await r.fulfill({contentType:'image/svg+xml',body:svg})})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
try{
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 await page.evaluate(async()=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const userId=await createUserProfile({name:'Book rotation QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});useAppStore.getState().setDefaultUserId(userId);await useAppStore.getState().selectUser(userId)
  const s=await db.settings.where('userId').equals(userId).first();await db.settings.update(s.id,{dashboardCanvas:{...s.dashboardCanvas,cards:{...s.dashboardCanvas?.cards,books:'3d'}},seasonalEffects:false,interfaceSounds:false,reducedMotion:true})
  await db.books.add({id:'rotation-qa',userId,subjectId:'algebra',titleRu:'3D QA',titleUk:'3D QA',grade:8,author:'Test author',year:2026,pageCount:10,currentPage:1,progress:0,color:'#48a68b'});location.hash='#/books'
 })
 await page.locator('.book-card').filter({hasText:'3D QA'}).click()
 const cover=page.getByRole('slider',{name:'Поворот 3D-книги'});await cover.waitFor();assert.equal(await page.locator('.book-card [role=slider]').count(),0,'No nested controls in library buttons')
 const angle=()=>cover.getAttribute('aria-valuenow');assert.equal(await angle(),'-22')
 assert.equal(await cover.getAttribute('data-cover-state'),'empty');assert.equal(await cover.locator('.book-cover-fallback > strong').textContent(),'3D QA');assert.equal(await cover.locator('.book-volume-spine > span').textContent(),'3D QA');assert.equal(await cover.locator('.book-back-title').textContent(),'3D QA');assert.equal(await cover.locator('.book-back-author').textContent(),'Test author')
 // Each of the eight cuboid vertices must be shared by exactly three faces.
 // This catches inset top/bottom edges and the old 12px vs 14px seam.
 const checkGeometry=async()=>{
  const vertices=await cover.evaluate(el=>{const result={};for(const f of el.querySelector('.book-cover-volume').children){const s=getComputedStyle(f),m=new DOMMatrix(s.transform),[ox,oy]=s.transformOrigin.split(' ').map(parseFloat),w=parseFloat(s.width),h=parseFloat(s.height);for(const[x,y]of [[0,0],[w,0],[0,h],[w,h]]){const p=m.transformPoint(new DOMPoint(x-ox,y-oy,0)),key=[f.offsetLeft+ox+p.x,f.offsetTop+oy+p.y,p.z].map(n=>Math.round(n*100)/100).join(',');result[key]=(result[key]??0)+1}}return result})
  assert.equal(Object.keys(vertices).length,8,JSON.stringify(vertices));assert.ok(Object.values(vertices).every(n=>n===3),JSON.stringify(vertices))
 }
 await checkGeometry()
 const coverSource=async src=>page.evaluate(async src=>{const{db}=await import('/src/database/db.ts');await db.books.update('rotation-qa',{coverUrl:src})},src)
 await coverSource('/cover-broken.svg');await page.waitForFunction(()=>document.querySelector('.book-detail-cover')?.dataset.coverState==='error');assert.equal(await cover.locator('img').count(),0);assert.equal(await cover.locator('.book-cover-fallback').isVisible(),true)
 await coverSource('/cover-slow.svg');await page.waitForFunction(()=>document.querySelector('.book-detail-cover')?.dataset.coverState==='loading');assert.equal(await cover.locator('.book-cover-fallback').isVisible(),true);releaseSlow();await page.waitForFunction(()=>document.querySelector('.book-detail-cover')?.dataset.coverState==='ready');assert.equal(await cover.locator('.book-cover-fallback').count(),0)
 await coverSource('/cover-ok.svg');await page.waitForFunction(()=>document.querySelector('.book-detail-cover img')?.complete&&document.querySelector('.book-detail-cover')?.dataset.coverState==='ready');assert.equal(await cover.locator('img').evaluate(i=>i.naturalWidth),150)
 await cover.focus();await page.keyboard.press('ArrowRight');assert.equal(await angle(),'-12');await page.keyboard.press('End');assert.equal(await angle(),'158');await page.keyboard.press('Home');assert.equal(await angle(),'-22')
 const b=await cover.boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2+210,b.y+b.height/2+35,{steps:15});await page.mouse.up();assert.notEqual(await angle(),'-22')
 const rotated=await angle();await page.mouse.move(10,10);assert.equal(await angle(),rotated,'Pointer release stops rotation')
 await mkdir('tests/artifacts',{recursive:true});await page.screenshot({path:'tests/artifacts/book-rotation-detail.png'})
 // Record every side at exact angles, while using the real keyboard path.
 await cover.focus();await page.keyboard.press('Home');await page.keyboard.press('End');await page.screenshot({path:'tests/artifacts/book-rotation-back.png'})
 for(let n=0;n<7;n++)await page.keyboard.press('ArrowLeft');await page.screenshot({path:'tests/artifacts/book-rotation-spine.png'})
 for(let n=0;n<18;n++)await page.keyboard.press('ArrowLeft');await page.screenshot({path:'tests/artifacts/book-rotation-pages.png'})
 await cover.dblclick();assert.equal(await angle(),'-22');await page.setViewportSize({width:390,height:844});await cover.scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true)
 await checkGeometry()
 const mobile=await cover.boundingBox(),touch=await context.newCDPSession(page),point={x:mobile.x+mobile.width/2,y:mobile.y+mobile.height/2,id:1}
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,x:point.x+55}]});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.notEqual(await angle(),'-22','Touch drag rotates');await touch.detach()
 await page.screenshot({path:'tests/artifacts/book-rotation-mobile.png'})
 // Long user metadata and absent facts must not leave an empty cover or invent a grade.
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');await db.books.update('rotation-qa',{coverUrl:'',grade:0,pageCount:0,titleRu:'Очень длинное название учебника — проверка обложки и корешка',author:'Автор с длинным именем для проверки переноса строк'})})
 await page.waitForFunction(()=>document.querySelector('.book-detail-cover')?.dataset.coverState==='empty');assert.equal(await cover.locator('.cover-grade').count(),0);assert.equal(await cover.locator('.book-back-facts').count(),0)
 await cover.focus();await page.keyboard.press('Home');await page.screenshot({path:'tests/artifacts/book-rotation-fallback-mobile.png'});await page.keyboard.press('End');await page.screenshot({path:'tests/artifacts/book-rotation-back-mobile.png'})
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');const s=await db.settings.toCollection().first();await db.settings.update(s.id,{dashboardCanvas:{...s.dashboardCanvas,cards:{...s.dashboardCanvas?.cards,books:'flat'}}})})
 const flat=page.locator('.book-detail-cover[data-book-style=flat]');await flat.waitFor();assert.equal(await flat.getAttribute('role'),null);assert.equal(await flat.locator('.book-volume-back').isVisible(),false);assert.equal(await flat.locator('.book-cover-fallback').isVisible(),true);assert.equal(await flat.locator('.book-cover-volume').evaluate(el=>getComputedStyle(el).transform),'none')
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[])
 console.log('PASS: closed six-face geometry, metadata on back/spine, missing/failed/loading/replaced cover fallback, long titles/missing facts, flat style, 3D detail drag, touch, pointer release, keyboard/reset, decorative library cover, responsive dialog; isolated profile.')
}catch(e){await mkdir('tests/artifacts',{recursive:true});await page.screenshot({path:'tests/artifacts/book-rotation-failure.png'});throw e}finally{releaseSlow?.();await context.close();await browser.close()}
