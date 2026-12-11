import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const page=await browser.newPage({viewport:{width:1000,height:1100}})
await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const warnings=[];page.on('console',m=>{if(/warn|error/.test(m.type()))warnings.push(m.text())})
page.setDefaultTimeout(90000);page.setDefaultNavigationTimeout(90000)
await page.route('**/pdf-qa',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="background:#555"></body>'}))
try{
 await page.goto(process.env.STUDY_TEST_URL+'/pdf-qa',{waitUntil:'domcontentloaded'})
 await page.evaluate(()=>{document.body.replaceChildren();document.body.style.background='#555'})
 const result=await page.evaluate(async()=>{
   const {getDocument,GlobalWorkerOptions}=await import('/node_modules/pdfjs-dist/build/pdf.mjs')
   GlobalWorkerOptions.workerSrc='/node_modules/pdfjs-dist/build/pdf.worker.min.mjs'
   const {pdfDocumentOptions}=await import('/src/services/pdfDocumentOptions.ts')
   const pdf=await getDocument(pdfDocumentOptions('/textbooks/8-klas-istoria-ukr-schupak-2025.pdf')).promise
   const page=await pdf.getPage(12),viewport=page.getViewport({scale:1.5}),canvas=document.createElement('canvas')
   canvas.width=viewport.width;canvas.height=viewport.height;document.body.append(canvas)
   await page.render({canvas,viewport}).promise
   const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
   let colored=0;for(let i=0;i<pixels.length;i+=4)if(Math.max(pixels[i],pixels[i+1],pixels[i+2])-Math.min(pixels[i],pixels[i+1],pixels[i+2])>45)colored++
   return{colored,width:canvas.width,height:canvas.height}
 })
 await mkdir('tests/artifacts',{recursive:true});await page.locator('canvas').screenshot({path:'tests/artifacts/history-pdfjs-fixed.png'})
 const decodeWarnings=warnings.filter(w=>/Unable to decode|JpxError|instantiateWasm|Ignoring invalid character|ICC color space/.test(w))
 assert.deepEqual(decodeWarnings,[])
 assert.ok(result.colored>0)
 console.log('PASS history page 12: JPEG2000 decoded locally; no decoder warnings',JSON.stringify(result))
}finally{await browser.close()}
