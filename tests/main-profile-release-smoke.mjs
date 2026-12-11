import assert from 'node:assert/strict'
import {mkdtemp, writeFile} from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import * as asar from '@electron/asar'

const unpacked=path.resolve(process.argv[2],'installer/win-unpacked')
const pkg=JSON.parse(asar.extractFile(path.join(unpacked,'resources/app.asar'),'package.json'))
assert.equal(pkg.studelyxVariant,'stable')
for(const file of ['overlay.html','overlay.css','overlay.js','overlay-voice.cjs','overlay-focus.cjs','overlay-recorder.js','overlay-audio-worklet.js','native/overlay-speech/whisper-cli.exe','native/Studelyx.OverlayFocus.exe']){
  assert.ok(asar.extractFile(path.join(unpacked,'resources/app.asar'),path.join('electron',file)).length)
}
for(const dll of ['vcruntime140.dll','vcruntime140_1.dll','msvcp140.dll','vcomp140.dll']){
  const packaged=asar.extractFile(path.join(unpacked,'resources/app.asar'),path.join('electron','native','overlay-speech',dll))
  assert.equal(packaged.toString('ascii',0,2),'MZ',dll)
}
const userData=await mkdtemp(path.resolve('tests/artifacts/main-smoke-'))
const {_electron}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const env={...process.env}
delete env.ELECTRON_RUN_AS_NODE
for(const pass of ['first-start','restart']) {
  const app=await _electron.launch({executablePath:path.join(unpacked,'Studelyx.exe'),args:[`--user-data-dir=${userData}`,'--mute-audio','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+path.resolve('tests/fixtures/overlay-dictation-ru.wav')],env})
  try {
    const identity=await app.evaluate(({app,session,BrowserWindow})=>{
      session.defaultSession.webRequest.onBeforeRequest((request,next)=>{
        const url=new URL(request.url)
        next({cancel:!['localhost','127.0.0.1'].includes(url.hostname) && ['http:','https:'].includes(url.protocol)})
      })
      BrowserWindow.getAllWindows().forEach(win=>win.hide())
      return {name:app.getName(),dir:app.getPath('userData'),packaged:app.isPackaged}
    })
    assert.equal(path.resolve(identity.dir),userData)
    assert.equal(identity.name.toLowerCase(),'studelyx')
    assert.ok(identity.packaged)
    const page=await app.firstWindow()
    if(pass==='first-start'){
      await page.getByRole('button',{name:'Продовжити без акаунта',exact:true}).click()
      await page.locator('input[name="profile-name"]').fill('Release QA')
      await page.locator('.onboarding-actions .onboarding-primary').click()
      await page.locator('.subject-select-grid').waitFor()
      await page.locator('.onboarding-actions .onboarding-primary').click()
      await page.locator('.setup-options').waitFor()
      for(const box of await page.locator('.setup-options input:checked').all())await box.locator('..').click()
      await page.locator('.onboarding-actions .onboarding-primary').click()
      await page.locator('.onboarding-page').waitFor({state:'hidden'})
    } else {
      await page.locator('.profile-select-main').click()
    }
    const header=page.locator('.dashboard-compact-widgets')
    await header.locator('[data-dashboard-item=time]').waitFor()
    await header.locator('[data-dashboard-item=date]').waitFor()
    if(pass==='first-start'){
      const initialHash=await page.evaluate(()=>location.hash)
      await page.evaluate(()=>{location.hash='#/settings?section=schedule'})
      await page.getByRole('button',{name:/Автоматизація уроків/}).click()
      await page.getByRole('tab',{name:'Алгоритм',exact:true}).click()
      await page.getByRole('tabpanel',{name:'Алгоритм'}).waitFor()
      await page.evaluate(hash=>{location.hash=hash},initialHash)
      await header.waitFor()
    }
    const version=await page.evaluate(()=>window.studyFlowDesktop.appUpdate.getVersion())
    if (version.variant) assert.equal(version.variant,'stable')
    assert.ok(version.version.includes(pkg.studelyxPrivateBuild))
    await app.evaluate(({shell})=>{globalThis.testOpened=[];shell.openExternal=async url=>{globalThis.testOpened.push(url)}})
    const next=app.waitForEvent('window',{timeout:10000})
    await page.getByRole('button',{name:'Відкрити оверлей',exact:true}).click()
    const overlay=await next
    overlay.on('pageerror',error=>console.error('Overlay script:',error.message))
    await overlay.waitForLoadState('domcontentloaded')
    console.log('Overlay window',overlay.url(),await overlay.evaluate(()=>({bridge:!!window.tray,controls:document.querySelectorAll('#engine').length})))
    const diagnostic=await overlay.context().newCDPSession(overlay)
    diagnostic.on('Runtime.exceptionThrown',({exceptionDetails:e})=>console.error('Renderer error',e.exception?.description||e.text))
    diagnostic.on('Log.entryAdded',({entry:e})=>console.error('Renderer log',e.text.slice(0,180)))
    await diagnostic.send('Runtime.enable');await diagnostic.send('Log.enable')
    console.log('Loaded overlay',await overlay.evaluate(()=>({script:typeof render,resources:performance.getEntriesByType('resource').map(e=>e.name.split('/').at(-1))})))
    await overlay.locator('#engine-list button[data-id=brave]').waitFor({state:'attached',timeout:6000})
    await diagnostic.detach()
    const native=await app.evaluate(({BrowserWindow,screen})=>{
      const win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/overlay.html'))
      return {bounds:win.getBounds(),display:screen.getDisplayMatching(win.getBounds()).bounds,top:win.isAlwaysOnTop()}
    })
    assert.deepEqual(native.bounds,native.display)
    assert.ok(native.top)
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.hide()))
    const registered=await app.evaluate(async({globalShortcut})=>{
      const end=Date.now()+5000
      while(!globalShortcut.isRegistered('Ctrl+Shift+L')&&Date.now()<end)await new Promise(done=>setTimeout(done,50))
      return globalShortcut.isRegistered('Ctrl+Shift+L')
    })
    assert.ok(registered,'Windows should hold the overlay shortcut while Studelyx is in the background')
    assert.ok(await page.evaluate(()=>window.studyFlowDesktop.background.openOverlay()))
    assert.match(await overlay.locator('#now').innerText(),/\d\d:\d\d:\d\d/)
    if(pass==='first-start'){
      const testProfile=await page.evaluate(async()=>{
        const db=await new Promise((ok,fail)=>{const req=indexedDB.open('study8-local');req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})
        const profileId=await new Promise((ok,fail)=>{const req=db.transaction('users').objectStore('users').getAllKeys();req.onsuccess=()=>ok(req.result[0]);req.onerror=()=>fail(req.error)})
        db.close()
        const start=Date.now()+300000,end=start+2400000,api=window.studyFlowDesktop.background
        await api.setLesson({phase:'next',title:'Алгебра',start,end})
        await api.setOverlayData({profileId,lessonStart:start,breakStart:start-600000,joinUrl:'https://example.org/classroom',style:{cards:[{title:'Кабінет',text:'Аудиторія 12'}]},homework:[{name:'Алгебра',count:2,late:1}],notices:['Початок заняття через 5 хв']})
        return profileId
      })
      await overlay.getByText('До кінця перерви').waitFor()
      await overlay.locator('#tasks summary').click()
      await overlay.getByText('Алгебра · 2').waitFor()
      await overlay.getByText('Аудиторія 12').waitFor()
      assert.ok(await overlay.locator('#progress').isVisible())
      await overlay.screenshot({path:path.join(userData,'overlay.png')})
      await overlay.locator('#join').click()
      await page.waitForTimeout(100)
      assert.deepEqual(await app.evaluate(()=>globalThis.testOpened),['https://example.org/classroom'])
      assert.ok(await page.evaluate(()=>window.studyFlowDesktop.background.openOverlay()))
      await app.evaluate(({session},partition)=>{
        const web=session.fromPartition(partition)
        globalThis.testSearch=[]
        web.protocol.handle('https',request=>{
          globalThis.testSearch.push(request.url)
          return new Response('<title>Test search</title><a href="https://example.org/lesson">Lesson result</a>',{headers:{'content-type':'text/html; charset=utf-8'}})
        })
      },'studelyx-web-'+createHash('sha256').update(testProfile).digest('hex'))
      await overlay.locator('#engine').click()
      assert.equal(await overlay.locator('#engine-list button').count(),9)
      await overlay.waitForFunction(()=>Array.from(document.querySelectorAll('#engine-list img')).every(img=>img.complete&&img.naturalWidth>0))
      await overlay.screenshot({path:path.join(userData,'search-engines.png')})
      await overlay.getByRole('button',{name:'Wikipedia',exact:true}).click()
      await overlay.locator('#query').fill('Київ & історія')
      await overlay.locator('#submit').click()
      await overlay.waitForFunction(()=>document.querySelector('#result-host').textContent==='uk.wikipedia.org'&&!document.querySelector('#result-status').textContent)
      assert.equal(await app.evaluate(()=>globalThis.testSearch.at(-1)),'https://uk.wikipedia.org/w/index.php?search='+encodeURIComponent('Київ & історія'))
      await overlay.locator('#result-close').click()
      await overlay.locator('#history summary').click()
      await overlay.locator('#clear').click()
      await app.evaluate(()=>{globalThis.testSearch.length=0})
      await overlay.locator('#engine').click()
      await overlay.locator('#engine-list').getByRole('button',{name:'Ecosia',exact:true}).click()
      assert.equal(await overlay.locator('#engine-name').innerText(),'Ecosia')
      await overlay.locator('#engine').press('ArrowDown')
      await overlay.locator('#engine-list').getByRole('button',{name:'Brave Search'}).click()
      await overlay.locator('#mic-settings').click()
      await overlay.waitForFunction(()=>!document.querySelector('#input-device').disabled)
      const microphone=overlay.locator('#input-device')
      assert.ok(await microphone.locator('option').count()>1)
      await microphone.selectOption({index:1})
      const deviceId=await overlay.evaluate(()=>localStorage.getItem('voice-input'))
      assert.ok(deviceId&&deviceId!=='default')
      await overlay.locator('#mic').click()
      try{
        await overlay.waitForFunction(()=>/уроке физики/i.test(document.querySelector('#query').value),{},{timeout:34000})
      }catch(error){
        console.error('Dictation status',await overlay.locator('#feedback').innerText(),'text',await overlay.locator('#query').inputValue())
        throw error
      }
      console.log('PASS local microphone transcription (recorded test phrase):',await overlay.locator('#query').inputValue())
      const recognized=await overlay.locator('#query').inputValue()
      await overlay.locator('#mic').click()
      await overlay.waitForFunction(()=>document.querySelector('#feedback').textContent.startsWith('Слухаю'))
      await overlay.locator('#dismiss').click()
      await overlay.waitForFunction(()=>document.querySelector('#mic').getAttribute('aria-pressed')==='false')
      assert.ok(await page.evaluate(()=>window.studyFlowDesktop.background.openOverlay()))
      assert.equal(await overlay.locator('#query').inputValue(),recognized)
      await overlay.locator('#query').fill('алгебра & урок')
      await overlay.locator('#submit').click()
      await overlay.waitForFunction(()=>JSON.parse(localStorage.getItem('searches')||'[]').length===1)
      await overlay.waitForFunction(()=>document.querySelector('#result-host').textContent==='search.brave.com' && !document.querySelector('#result-status').textContent)
      assert.equal(await app.evaluate(()=>globalThis.testSearch[0]),'https://search.brave.com/search?q='+encodeURIComponent('алгебра & урок'))
      await app.evaluate(async({webContents})=>{
        const results=webContents.getAllWebContents().find(w=>w.getURL().startsWith('https://search.brave.com/'))
        if(await results.executeJavaScript('Boolean(window.require || window.tray || window.studyFlowDesktop)'))throw Error('Unexpected page bridge')
        const {x,y}=await results.executeJavaScript("document.querySelector('a').getBoundingClientRect().toJSON()")
        results.focus()
        for(const type of ['mouseDown','mouseUp'])results.sendInputEvent({type,x:Math.ceil(x)+3,y:Math.ceil(y)+3,button:'left',clickCount:1})
      })
      await overlay.waitForFunction(()=>document.querySelector('#result-host').textContent==='example.org')
      await overlay.locator('#result-back').click()
      await overlay.waitForFunction(()=>document.querySelector('#result-host').textContent==='search.brave.com')
      await overlay.locator('#result-close').click()
      await overlay.locator('#results').waitFor({state:'hidden'})
      assert.deepEqual(await app.evaluate(()=>globalThis.testOpened),['https://example.org/classroom'])
    }else{
      await overlay.locator('#mic-settings').click()
      await overlay.waitForFunction(()=>!document.querySelector('#input-device').disabled)
      assert.equal(await overlay.locator('#input-device').inputValue(),await overlay.evaluate(()=>localStorage.getItem('voice-input')))
      assert.ok(await overlay.locator('#input-device option:checked').isEnabled(),'Saved input is available after restart')
      await overlay.locator('#mic-settings').click()
      assert.equal(await overlay.locator('#engine-name').innerText(),'Brave Search')
      await overlay.locator('#history summary').click()
      await overlay.locator('#entries').getByRole('button',{name:'алгебра & урок'}).click()
      assert.equal(await overlay.locator('#query').inputValue(),'алгебра & урок')
      await overlay.locator('#clear').click()
      assert.ok(await overlay.locator('#history').isHidden())
    }
    const openedLens=app.waitForEvent('window',{timeout:10000})
    await overlay.locator('#lens').click()
    const lens=await openedLens
    await lens.locator('#welcome').waitFor()
    assert.equal(await lens.evaluate(async()=>(await window.lens.state()).phase),'welcome')
    await lens.evaluate(()=>{void window.lens.close()})
    console.log('PASS',pass,identity.name,version.version,'overlay, search and Lens')
  } catch(error){
    console.error('Web history',await app.evaluate(({webContents})=>webContents.getAllWebContents().filter(w=>w.getURL().startsWith('https:')).map(w=>({entries:w.navigationHistory.getAllEntries().map(x=>x.url),back:w.navigationHistory.canGoBack()}))))
    console.error('Window diagnostics',await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().map(w=>({url:w.webContents.getURL(),title:w.getTitle(),visible:w.isVisible()}))))
    for(const w of app.windows())if(w.url().endsWith('/overlay.html')){
      console.error('Overlay data',await w.evaluate(async()=>({bridge:typeof window.tray?.state,options:document.querySelector('#engine-list')?.children.length,state:await window.tray?.state().then(x=>({ready:x.profileReady,providers:x.providers})).catch(e=>e.message)})))
    }
    throw error
  } finally {await app.close()}
}
await writeFile(path.join(userData,'result.json'),JSON.stringify({build:pkg.studelyxPrivateBuild,variant:pkg.studelyxVariant,verified:true}))
console.log(userData)
