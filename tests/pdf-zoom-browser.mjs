import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1300,height:1050},reducedMotion:'reduce'})
const page=await context.newPage(),errors=[],origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(45000)
// A tiny two-page PDF fixture; no private books/profile data are used.
const objects=[
 '<< /Type /Catalog /Pages 2 0 R >>',
 '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>',
 '',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',
 '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
]
for (const [index,label] of [[3,'First page'],[5,'Second page']]) {
 const stream=`0.1 0.5 0.8 rg 40 500 530 240 re f\nBT /F1 24 Tf 1 1 1 rg 60 670 Td (${label}: zoom and pan) Tj ET\nBT /F1 15 Tf 0 0 0 rg 60 440 Td (Selectable text. Keep this page visible during zoom.) Tj ET`
 objects[index]=`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`
}
let pdf='%PDF-1.4\n',offsets=[0]
objects.forEach((object,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${object}\nendobj\n`})
const xref=Buffer.byteLength(pdf);pdf+=`xref\n0 8\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n ').join('\n')}\ntrailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
await context.route(origin+'/zoom-fixture.pdf',route=>route.fulfill({contentType:'application/pdf',body:Buffer.from(pdf)}))
await context.route(origin+'/pdf-zoom-qa',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><link rel="stylesheet" href="/src/index.css"></head><body><div id="root" style="max-width:1150px;margin:12px auto"></div><script type="module">
import RefreshRuntime from '/@react-refresh'; RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$=()=>{}; window.$RefreshSig$=()=>(type)=>type; window.__vite_plugin_react_preamble_installed__=true;
document.documentElement.dataset.theme='dark';localStorage.setItem('study8-reader-mode','page');localStorage.setItem('study8-reader-zoom','1');
</script></body></html>`}))
try {
 // Resolve the existing Vite runtime; never create a second React instance.
 await page.goto(origin+'/pdf-zoom-qa',{waitUntil:'domcontentloaded'})
 await page.evaluate(async()=>{
  const source=await (await fetch('/src/components/PdfBookViewer.tsx')).text()
  const reactUrl=source.match(/from\s+["']([^"']*\/react\.js[^"']*)["']/)?.[1]
  if(!reactUrl)throw Error('Cannot resolve Vite React runtime')
  const reactModule=await import(reactUrl),React=reactModule.default??reactModule,clientUrl=reactUrl.replace('/react.js','/react-dom_client.js'),client=await import(clientUrl),{createRoot}=client.default??client
  const{PdfBookViewer}=await import('/src/components/PdfBookViewer.tsx')
  createRoot(document.getElementById('root')).render(React.createElement(PdfBookViewer,{url:'/zoom-fixture.pdf',title:'QA PDF',initialPage:1,pageCountHint:2,language:'uk',reducedMotion:true,onPageChange:page=>{window.__qaPage=page}}))
 })
 const canvas=page.locator('.pdf-page-content > canvas'),zoom=page.getByRole('slider',{name:'Масштаб'})
 await page.waitForFunction(()=>document.querySelector('.pdf-page-content > canvas')?.width>300&&!document.querySelector('.pdf-page-placeholder'))
 // Switching the profile colours changes chrome, never the PDF paper/raster.
 for(const palette of [{bg:'#281d24',surface:'#473140','surface-2':'#382733','surface-3':'#583b4e',text:'#ffe9f3','text-2':'#efd1e2','text-3':'#caaec0',accent:'#dd7ab5','accent-2':'#ed97c8','accent-soft':'#634255',line:'#76596c'},{bg:'#fffaf0',surface:'#efe0bd','surface-2':'#fff5dc','surface-3':'#e7d4a6',text:'#312610','text-2':'#514127','text-3':'#75603b',accent:'#805719','accent-2':'#70470e','accent-soft':'#dfc897',line:'#b6a279'}]){
  await page.evaluate(p=>{for(const[k,v]of Object.entries(p))document.documentElement.style.setProperty('--'+k,v)},palette)
  await page.waitForFunction(()=>{const probe=document.createElement('div');probe.style.background='var(--surface)';probe.style.color='var(--text)';document.body.append(probe);const expected=getComputedStyle(probe),top=getComputedStyle(document.querySelector('.pdf-reader-topbar')),shell=getComputedStyle(document.querySelector('.pdf-reader-shell')),match=top.backgroundColor===expected.backgroundColor&&shell.color===expected.color;probe.remove();return match})
  const colors=await page.evaluate(()=>{const css=s=>getComputedStyle(document.querySelector(s)),probe=document.createElement('div');probe.style.background='var(--surface)';probe.style.color='var(--text)';document.body.append(probe);const c=getComputedStyle(probe),expected={surface:c.backgroundColor,text:c.color};probe.remove();return {top:css('.pdf-reader-topbar').backgroundColor,bottom:css('.pdf-reader-toolbar').backgroundColor,text:css('.pdf-reader-shell').color,paper:css('.pdf-page-content').backgroundColor,expected}})
  assert.equal(colors.top,colors.expected.surface);assert.equal(colors.bottom,colors.expected.surface);assert.equal(colors.text,colors.expected.text);assert.equal(colors.paper,'rgb(255, 255, 255)')
 }
 await mkdir('tests/artifacts',{recursive:true});await page.screenshot({path:'tests/artifacts/pdf-custom-theme.png'})
 const setZoom=async value=>{await zoom.fill(String(value));await page.waitForFunction(v=>document.querySelector('.reader-zoom-value')?.textContent===v+'%',value)}
 await setZoom(160)
 await page.waitForFunction(()=>document.querySelector('.pdf-page-content > canvas')?.width>800)
 await page.evaluate(()=>{
   window.__blankFrames=0;window.__watch=true
   const tick=()=>{if(!window.__watch)return;if(document.querySelector('.pdf-page-content > canvas')?.width<=1)window.__blankFrames++;requestAnimationFrame(tick)};tick()
 })
 const viewport=page.locator('.pdf-reader-viewport'),rect=await viewport.boundingBox(),point={x:rect.x+rect.width*.53,y:rect.y+rect.height*.52}
 const atPoint=()=>page.evaluate(p=>{const r=document.querySelector('.pdf-book-page').getBoundingClientRect();return{x:(p.x-r.left)/r.width,y:(p.y-r.top)/r.height}},point)
 const before=await atPoint()
 await page.mouse.move(point.x,point.y);await page.keyboard.down('Control');await page.mouse.wheel(0,-100);await page.keyboard.up('Control')
 await page.waitForFunction(()=>Number(document.querySelector('.reader-zoom-value').textContent.replace('%',''))>190)
 const after=await atPoint();assert.ok(Math.abs(after.x-before.x)<.005&&Math.abs(after.y-before.y)<.005,JSON.stringify({before,after}))
 assert.equal(await page.evaluate(()=>window.visualViewport.scale),1,'Ctrl+wheel must not zoom the browser')
 const oldScroll=await viewport.evaluate(n=>({x:n.scrollLeft,y:n.scrollTop}))
 await page.mouse.move(point.x,point.y);await page.mouse.down();await page.mouse.move(point.x-100,point.y-120,{steps:12});await page.mouse.up()
 const newScroll=await viewport.evaluate(n=>({x:n.scrollLeft,y:n.scrollTop}))
 assert.ok(newScroll.x>oldScroll.x+85&&newScroll.y>oldScroll.y+105)
 await mkdir('tests/artifacts',{recursive:true});await page.screenshot({path:'tests/artifacts/pdf-zoom-desktop.png'})
 assert.equal(await page.evaluate(()=>{window.__watch=false;return window.__blankFrames}),0,'old raster stays visible during zoom')
 await page.getByRole('button',{name:'Наступна сторінка',exact:true}).click()
 await page.waitForFunction(()=>window.__qaPage===2&&!document.querySelector('.pdf-page-placeholder'))
 await page.getByRole('button',{name:'Виділення тексту',exact:true}).click()
 await page.getByText('Selectable text.',{exact:false}).waitFor()
 await setZoom(100);await page.setViewportSize({width:390,height:844})
 await page.waitForFunction(()=>{const p=document.querySelector('.pdf-book-page'),c=document.querySelector('.pdf-page-content');return p&&c&&p.clientWidth<=innerWidth-24&&Math.abs(p.clientWidth-c.clientWidth)<3})
 await page.screenshot({path:'tests/artifacts/pdf-zoom-mobile.png'})
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.setViewportSize({width:1300,height:1050});await page.getByRole('button',{name:'Виділення тексту',exact:true}).click()
 await page.getByRole('button',{name:'Книга',exact:true}).click()
 await page.locator('.study-flip-book').waitFor();await setZoom(150)
 await page.waitForFunction(()=>[...document.querySelectorAll('.pdf-book-page canvas')].some(c=>c.width>500),null,{timeout:15000})
 const bookPage=await page.evaluate(()=>window.__qaPage)
 await page.mouse.move(rect.x+rect.width*.35,rect.y+rect.height*.4);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.45,rect.y+rect.height*.48,{steps:8});await page.mouse.up()
 assert.equal(await page.evaluate(()=>window.__qaPage),bookPage,'zoomed dragging does not turn a book page')
 await page.screenshot({path:'tests/artifacts/pdf-zoom-book.png'})
 assert.equal(await page.locator('.reader-zoom-surface').count(),1)
 assert.deepEqual(errors,[])
 console.log('PASS PDF: cursor anchor, Ctrl+wheel browser prevention, drag pan, no blank zoom frames, page navigation, text layer, mobile width and book mode.')
}catch(error){await page.screenshot({path:'tests/artifacts/pdf-zoom-failure.png'});console.error(errors);throw error}
finally{await context.close();await browser.close()}
