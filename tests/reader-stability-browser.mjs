import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5173'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'Europe/Kyiv'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
try{
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const fixture=await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{createTestProfile}=await import('/src/services/testProfile.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const owner=await createUserProfile({name:'Reader QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(owner);const uid=await createTestProfile(owner,'ru');await useAppStore.getState().selectUser(uid);return{uid,book:await db.books.where('userId').equals(uid).first()}})
 await page.evaluate(id=>location.hash='#/books/'+id,fixture.book.id)
 await page.getByRole('button',{name:'Печатная тетрадь',exact:true}).click()
 await page.locator('.notebook-viewer .pdf-reader-shell').waitFor()
 const reader=page.locator('.notebook-viewer .pdf-reader-shell')
 await reader.getByRole('button',{name:'Книга',exact:true}).click()
 await reader.locator('.pdf-page-content canvas').first().waitFor({state:'attached'})
 const sample=()=>page.evaluate(async()=>{const root=document.querySelector('.notebook-viewer .pdf-reader-shell'),events=[],sizes=[];const observer=new MutationObserver(ms=>events.push(...ms.map(m=>({node:m.target.className||m.target.nodeName,attr:m.attributeName}))));observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['width','height','style']});for(let i=0;i<40;i++){const layer=root.querySelector('.reader-zoom-layer'),flip=root.querySelector('.study-flip-book'),page=root.querySelector('.pdf-book-page');sizes.push([layer?.offsetWidth,layer?.offsetHeight,flip?.offsetWidth,flip?.offsetHeight,page?.clientWidth,page?.clientHeight]);await new Promise(r=>setTimeout(r,100))}observer.disconnect();return{events:events.length,types:events.reduce((a,e)=>(a[e.node]=(a[e.node]||0)+1,a),{}),sizes:[...new Set(sizes.map(JSON.stringify))]}})
 await sample()
 const checkIdle=async()=>{const result=await sample();assert.equal(result.types.CANVAS??0,0,'An idle notebook must not keep replacing its PDF raster');assert.equal(result.sizes.length,1,'Book geometry must settle');console.log('stable',JSON.stringify(result.sizes))}
 await checkIdle()
 for(const width of [1280,1050,1000,720,390]){
   await page.setViewportSize({width,height:850})
   await reader.getByRole('button',{name:'Одна страница',exact:true}).click()
   await reader.getByRole('button',{name:'Книга',exact:true}).click()
   await sample();await checkIdle()
 }
 await page.setViewportSize({width:1440,height:1000})
 for(let i=0;i<3;i++){
   await page.getByRole('button',{name:'Учебник',exact:true}).click()
   await page.getByRole('button',{name:'Печатная тетрадь',exact:true}).click()
 }
 await reader.getByRole('slider',{name:'Масштаб',exact:true}).fill('150')
 await sample();await checkIdle()
 await reader.getByRole('slider',{name:'Масштаб',exact:true}).fill('100')
 await sample();await checkIdle()
 await reader.screenshot({path:'tests/artifacts/reader-stability-desktop.png'})
 assert.deepEqual(errors,[])
 console.log('PASS: notebook book/page modes, stable idle raster, window resize, hidden tab return and zoom')
}finally{await context.close();await browser.close()}
