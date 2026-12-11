import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),{localOcr}=require('../electron/lens-ocr.cjs'),{searchProviders,visualProviders}=require('../electron/search-providers.cjs')
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:880,height:760}}),page=await context.newPage(),errors=[]
page.on('pageerror',e=>errors.push(e.message))
const assets=Object.fromEntries(await Promise.all(['lens.html','lens.css','lens.js'].map(async file=>[file,await readFile('electron/'+file,'utf8')])))
await context.route('**/*',route=>{const file=new URL(route.request().url()).pathname.slice(1);return assets[file]?route.fulfill({body:assets[file],contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'}):route.abort()})
try{
 await mkdir('tests/artifacts',{recursive:true})
 await page.addInitScript(({providers,visual})=>{
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=600;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,900,600);ctx.fillStyle='#111';ctx.font='36px Arial';ctx.fillText('STUDELYX LENS — Algebra',70,150);ctx.fillText('Area of a circle: S = pi r squared',70,250)
  ctx.beginPath();ctx.arc(450,372,53,0,2*Math.PI);ctx.fillStyle='#d8edf5';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#24687a';ctx.stroke()
  ctx.beginPath();ctx.moveTo(450,372);ctx.lineTo(503,372);ctx.stroke();ctx.font='italic 22px Georgia';ctx.fillStyle='#163f50';ctx.fillText('r',470,365)
  window.qa={calls:[],image:canvas.toDataURL(),state:{phase:'welcome',contentRevision:0,canOpenFile:true,searchProvider:'google',searchProviders:providers,visualProviders:visual,visualProvider:'bing',language:'ru',languages:[{tag:'ru',name:'Русский'},{tag:'en-US',name:'English'}],ocrReady:true,displays:[{id:'1',name:'Test screen',width:1920,height:1080}],text:'',error:''}}
  const emit=patch=>{qa.state={...qa.state,...patch};qa.update({...qa.state})},revision=()=>qa.state.contentRevision+1
  window.lens={state:async()=>({...qa.state}),onState:cb=>qa.update=cb,
   setVisualProvider:async id=>{if(qa.failProvider)throw Error('search-provider-save-failed');emit({visualProvider:id})},
   visualSearch:async input=>{qa.calls.push({visual:input});await new Promise(resolve=>setTimeout(resolve,40));if(qa.visualFailure)throw Error('visual-browser-failed')},
   setSearchProvider:async id=>{qa.calls.push({provider:id});await new Promise(r=>setTimeout(r,20));if(qa.failProvider)throw Error('search-provider-save-failed');emit({searchProvider:id})},
   capture:async id=>{qa.calls.push({capture:id});emit({phase:'selecting',image:qa.image,text:'',contentRevision:revision()})},
   select:async rect=>{qa.calls.push({selection:rect});if(qa.invalidSelection)throw Error('invalid-selection');emit({phase:'preview',image:qa.image,text:'',contentRevision:revision()});return qa.state.contentRevision},
   openFile:async()=>{qa.calls.push('open-file');emit({phase:'importing'});await new Promise(r=>setTimeout(r,20));emit(qa.cancelFile?{phase:'preview'}:{phase:'preview',image:qa.image,text:'',contentRevision:revision()})},
   recrop:async()=>{qa.calls.push('recrop');emit({phase:'cropping'})},cancelSelection:async()=>emit(qa.state.phase==='cropping'?{phase:'preview'}:{phase:'welcome',image:'',text:'',contentRevision:revision()}),
   recognize:async lang=>{qa.calls.push({ocr:lang});emit({phase:'recognizing'});await new Promise(r=>setTimeout(r,20));emit({phase:'preview',text:'Площадь круга S = πr²',contentRevision:revision()})},copyImage:async()=>qa.calls.push('copy-image'),copyText:async text=>qa.calls.push({copyText:text}),search:async input=>qa.calls.push({search:input}),clear:async()=>emit({phase:'welcome',image:'',text:'',contentRevision:revision()}),close:async()=>{qa.calls.push('close');emit({phase:'welcome',image:'',text:'',contentRevision:revision()})}}
 },{providers:searchProviders(),visual:visualProviders})
 await page.goto('http://lens.local/lens.html')
 await page.getByRole('heading',{name:'Что найти на экране?'}).waitFor();assert.deepEqual(await page.evaluate(()=>qa.calls),[])
 await page.evaluate(()=>qa.update({...qa.state,colorScheme:'light',palette:{bg:'#f0f4fb',accent:'#386ab6'}}))
 assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(240, 244, 251)')
 assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme),'light')
 await page.evaluate(()=>qa.update({...qa.state}))
 assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--accent').trim()),'#80a9ee')
 const motion=()=>page.locator('#welcome').evaluate(node=>getComputedStyle(node).animationName)
 assert.equal(await motion(),'reveal')
 await page.emulateMedia({reducedMotion:'reduce'})
 assert.equal(await motion(),'none')
 await page.getByText('Как Lens работает со снимком',{exact:true}).click()
 assert.equal(await page.locator('#privacy p').isVisible(),true)
 await page.locator('#privacy summary').click()
 await page.setViewportSize({width:380,height:600})
 const tiles=await page.locator('.tool').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()))
 assert.ok(tiles[1].top>=tiles[0].bottom&&tiles[2].top>=tiles[1].bottom&&tiles.every(t=>t.right<=380))
 await page.setViewportSize({width:880,height:760})
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.locator('#welcome').evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished)))
 await page.screenshot({path:'tests/artifacts/lens-welcome.png'})
 await page.getByRole('button',{name:'Выделить область',exact:true}).click();await page.locator('body.selecting').waitFor()
 const glow = page.locator('.lens-edge-light')
 const glowMotion = () => glow.evaluate(node => getComputedStyle(node).animationName)
 assert.equal(await glowMotion(),'lens-edge-arrive')
 assert.equal(await glow.evaluate(node => getComputedStyle(node).pointerEvents),'none')
 await page.evaluate(()=>qa.update({...qa.state,reducedMotion:true}))
 assert.equal(await glowMotion(),'none')
 await page.evaluate(()=>qa.update({...qa.state,reducedMotion:false}))
 await page.emulateMedia({reducedMotion:'reduce'})
 assert.equal(await glowMotion(),'none')
 await page.emulateMedia({reducedMotion:'no-preference'})
 assert.equal(await page.locator('#use-selection').isEnabled(),false)
 await page.mouse.move(100,180);await page.mouse.down();await page.mouse.move(700,420);await page.mouse.up();await page.keyboard.press('Enter');await page.locator('#preview').waitFor()
 const calls=await page.evaluate(()=>qa.calls);assert.ok(calls[1].selection.width>.6);assert.equal(calls.some(c=>c.ocr||c.search),false)
 const visual=page.getByRole('button',{name:'Скопировать фрагмент и открыть Bing',exact:true})
 assert.equal(await page.locator('#recognized').inputValue(),'')
 await visual.evaluate(button=>{button.click();button.click()})
 await page.waitForFunction(()=>!document.getElementById('visual-search').disabled)
 assert.deepEqual(await page.evaluate(()=>qa.calls.filter(c=>c.visual!==undefined)),[{visual:{revision:await page.evaluate(()=>qa.state.contentRevision),provider:'bing'}}])
 await page.evaluate(()=>qa.visualFailure=true)
 await visual.click();await page.locator('#error').getByText(/браузер не открылся/).waitFor()
 await page.getByRole('button',{name:'Распознать',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#recognized').value.includes('Площадь'))
 assert.equal(await page.locator('#search').isEnabled(),false);await page.locator('#consent').check();assert.equal(await page.locator('#search').isEnabled(),true)
 await page.locator('#recognized').fill('Исправленный текст');assert.equal(await page.locator('#consent').isChecked(),false)
 await page.locator('#consent').check();await page.locator('#search').click();assert.deepEqual((await page.evaluate(()=>qa.calls)).at(-1),{search:{text:'Исправленный текст',confirmed:true,provider:'google'}});assert.equal(await page.locator('#consent').isChecked(),false)
 for(const {id,name,host}of searchProviders()){
  await page.locator('#consent').check();const sent=await page.evaluate(()=>qa.calls.filter(c=>c.search).length);await page.locator('#search-provider').selectOption(id);await page.waitForFunction(()=>!document.querySelector('#search-provider').disabled);
  assert.equal(await page.locator('#consent').isChecked(),false);assert.equal(await page.locator('#search').isEnabled(),false);assert.equal(await page.evaluate(()=>qa.calls.filter(c=>c.search).length),sent);assert.equal(await page.locator('#recognized').inputValue(),'Исправленный текст');
  assert.ok((await page.locator('#search-consent').innerText()).includes(name));assert.equal(await page.locator('#provider-host').innerText(),host);
  await page.locator('#consent').check();await page.locator('#search').click();assert.deepEqual((await page.evaluate(()=>qa.calls)).at(-1),{search:{text:'Исправленный текст',confirmed:true,provider:id}})
 }
 await page.evaluate(()=>qa.visualFailure=false);
 await page.evaluate(()=>qa.failProvider=true);await page.locator('#search-provider').selectOption('bing');await page.waitForFunction(()=>!document.querySelector('#search-provider').disabled);assert.equal(await page.locator('#search-provider').inputValue(),'brave');assert.match(await page.locator('#error').innerText(),/Не удалось сохранить/);assert.equal(await page.locator('#consent').isChecked(),false);await page.evaluate(()=>qa.failProvider=false)
 await page.getByRole('button',{name:'Копировать текст',exact:true}).click();assert.deepEqual((await page.evaluate(()=>qa.calls)).at(-1),{copyText:'Исправленный текст'})
 await page.locator('#recognized').fill('x'.repeat(1501));await page.locator('#consent').check();assert.equal(await page.locator('#search').isEnabled(),false)
 await page.locator('#recognized').fill('Площадь круга S = πr²');await page.screenshot({path:'tests/artifacts/lens-preview.png',fullPage:true})
 await page.evaluate(()=>qa.cancelFile=true);await page.locator('#open-file').click();await page.waitForFunction(()=>qa.state.phase==='preview');assert.equal(await page.locator('#recognized').inputValue(),'Площадь круга S = πr²')
 await page.locator('#recrop').click();await page.locator('body.cropping').waitFor();await page.keyboard.press('Escape');assert.equal(await page.locator('#recognized').inputValue(),'Площадь круга S = πr²');assert.equal(await page.locator('#preview').isVisible(),true)
 await page.evaluate(()=>qa.cancelFile=false);await page.locator('#open-file').click();await page.waitForFunction(()=>qa.state.phase==='preview');assert.equal(await page.locator('#recognized').inputValue(),'')
 const captureCount=(await page.evaluate(()=>qa.calls)).filter(c=>c.capture).length
 await page.locator('#recrop').click();await page.locator('body.cropping').waitFor();await page.waitForFunction(()=>document.querySelector('#screen-image').naturalWidth>0)
 await page.locator('#select-all').click();await page.keyboard.press('Alt+Shift+ArrowLeft');await page.keyboard.press('ArrowRight')
 await page.evaluate(()=>qa.invalidSelection=true);await page.locator('#use-selection').click();assert.notEqual(await page.locator('#selection-error').innerText(),'');assert.equal(await page.locator('#selection-error').isVisible(),true)
 await page.evaluate(()=>qa.invalidSelection=false);await page.locator('#use-selection').click();await page.locator('#preview').waitFor()
 const adjusted=(await page.evaluate(()=>qa.calls)).at(-1).selection;assert.ok(adjusted.width<1&&adjusted.width>.9);assert.ok(adjusted.x>0&&adjusted.x+adjusted.width<=1)
 await page.locator('#recrop').click();await page.waitForFunction(()=>document.querySelector('#screen-image').naturalWidth>0)
 const bounds=await page.evaluate(()=>{const box=document.querySelector('#selection-viewport').getBoundingClientRect(),img=document.querySelector('#screen-image'),scale=Math.min(box.width/img.naturalWidth,box.height/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;return{x:box.x+(box.width-w)/2,y:box.y+(box.height-h)/2,w,h}})
 await page.mouse.move(bounds.x+1,bounds.y+1);await page.mouse.down();await page.mouse.move(bounds.x+bounds.w/2,bounds.y+bounds.h-1);await page.mouse.up()
 await page.screenshot({path:'tests/artifacts/lens-recrop.png'});await page.locator('#use-selection').click();const half=(await page.evaluate(()=>qa.calls)).at(-1).selection;assert.ok(Math.abs(half.width-.5)<.01);assert.ok(half.height>.98)
 assert.equal((await page.evaluate(()=>qa.calls)).filter(c=>c.capture).length,captureCount)
 // The same gesture works on a letterboxed file and on a screen capture.
 for(const source of ['circle-fragment','circle-capture']){
  await page.locator('#'+source).click()
  await page.waitForFunction(()=>document.querySelector('#screen-image').naturalWidth>0)
  if(source==='circle-fragment'){
   await page.evaluate(()=>qa.failProvider=true)
   await page.locator('#circle-provider').selectOption('google')
   await page.locator('#selection-error').getByText(/Не удалось сохранить/).waitFor()
   assert.equal(await page.locator('#circle-provider').inputValue(),'bing')
   await page.evaluate(()=>qa.failProvider=false)
  }
  await page.locator('#circle-provider').selectOption('tineye')
  assert.equal(await page.locator('#circle-search').isEnabled(),false)
  const box=await page.locator('#selection-viewport').boundingBox()
  const toolbar=await page.locator('.selection-toolbar').boundingBox()
  assert.ok(box.y>toolbar.y+toolbar.height,'The entire image fits below the toolbar')
  const cx=box.x+box.width/2,cy=box.y+box.height*.62,rx=box.width*.14,ry=box.height*.13
  await page.mouse.move(cx+rx,cy);await page.mouse.down()
  for(let i=1;i<=36;i++){const a=i*Math.PI/18;await page.mouse.move(cx+rx*Math.cos(a),cy+ry*Math.sin(a))}
  await page.mouse.up()
  assert.ok((await page.locator('#outline-path').getAttribute('d')).endsWith('Z'))
  if(source==='circle-fragment')await page.screenshot({path:'tests/artifacts/lens-circle-search.png'})
  await page.locator('#circle-search').click()
  await page.waitForFunction(()=>!document.querySelector('#preview').hidden&&!document.querySelector('#visual-search').disabled)
  const recent=await page.evaluate(()=>qa.calls.slice(-2))
  assert.equal(recent[0].selection.kind,'outline');assert.ok(recent[0].selection.points.length>=30)
  assert.equal(recent[1].visual.provider,'tineye')
 }
 await page.locator('#visual-provider').selectOption('google')
 assert.match(await page.locator('#visual-search').innerText(),/Сохранить PNG/)
 assert.match(await page.locator('#visual-note').innerText(),/камеры/)
 assert.equal(await page.locator('#search-provider').inputValue(),'brave')
 for(const lang of ['uk','en','ru']){await page.evaluate(language=>{qa.state.language=language;qa.update({...qa.state})},lang);await page.setViewportSize({width:560,height:720});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok((await page.locator('#search').innerText()).includes('Brave Search'));assert.ok(!(await page.locator('#search-consent').innerText()).includes('{provider}'))}
 await page.screenshot({path:'tests/artifacts/lens-preview-narrow.png',fullPage:true})
 await page.locator('#clear').click();assert.equal(await page.locator('#recognized').inputValue(),'');assert.equal(await page.locator('#fragment').getAttribute('src'),'')
 await page.keyboard.press('Escape');assert.equal((await page.evaluate(()=>qa.calls)).at(-1),'close')
 await page.evaluate(()=>qa.update({...qa.state,languages:[],ocrReady:false,phase:'preview',image:qa.image}));assert.equal(await page.locator('#recognize').isEnabled(),false);assert.match(await page.locator('#ocr-note').innerText(),/недоступен/)
 assert.deepEqual(errors,[])
 console.log('PASS Lens UI: freehand screen/file selection, engine switching, provider error recovery, capture/OCR, file import/cancel, recrop/cancel, letterbox coordinates, keyboard adjustment, visible crop errors, edited text, fresh consent, text bound, clear/Escape, unavailable languages, 3 locales and narrow layout')
 // Real Windows OCR uses only this synthetic test image, never the desktop or clipboard.
 if(process.platform==='win32'){
  const capabilities=await localOcr({action:'languages'});assert.equal(capabilities.ok,true)
  const fixture=await browser.newPage({viewport:{width:1200,height:250}})
  for(const [tag,label,expected]of [['en-US','STUDELYX LENS 1234','STUDELYX'],['ru','Площадь круга 1234','Площадь']]){
   if(!capabilities.languages.some(l=>l.tag===tag)){console.log('SKIP missing local OCR language:',tag);continue}
   await fixture.setContent(`<body style="margin:0;padding:40px;background:white;color:black;font:54px Arial"><p style="margin:0">${label}</p></body>`)
   const png=await fixture.screenshot({path:`tests/artifacts/lens-ocr-${tag}.png`});const result=await localOcr({action:'recognize',language:tag,image:png.toString('base64')})
   if(tag==='en-US')await fixture.screenshot({path:'tests/artifacts/lens-ocr-en-US.jpg',type:'jpeg'})
   assert.equal(result.ok,true,JSON.stringify(result));assert.ok(result.text.includes(expected),`Real ${tag} OCR: ${result.text}`);console.log('PASS real local Windows OCR:',tag,result.text)
  }
  await fixture.close()
 }
}catch(error){await page.screenshot({path:'tests/artifacts/lens-failure.png',fullPage:true});throw error}finally{await context.close();await browser.close()}
