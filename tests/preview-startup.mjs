import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import path from 'node:path'
import * as asar from '@electron/asar'

// Launch only a packaged Preview, with fresh storage and a separate local port.
const stage = process.argv[2]
const testWelcome = process.argv.includes('--welcome')
const testPageTransitions = process.argv.includes('--page-transitions')
const testScrollEffects = testPageTransitions || process.argv.includes('--scroll-effects')
const testSearchMotion = process.argv.includes('--search-motion')
const testIcons = testSearchMotion || process.argv.includes('--icon-motion')
const testCircle = testIcons || process.argv.includes('--circle-search')
const testLensMedals = testCircle || process.argv.includes('--lens-medals')
const testClocks = testLensMedals || process.argv.includes('--atlas-clocks')
const testSky = testClocks || process.argv.includes('--atlas-sky')
const testAtlas = testWelcome || testScrollEffects || testSky || process.argv.includes('--atlas')
if (!stage) throw Error('Usage: node tests/preview-startup.mjs <build-directory> [--atlas | --atlas-sky | --atlas-clocks | --lens-medals | --circle-search | --icon-motion | --search-motion | --scroll-effects | --page-transitions | --welcome]')
const unpacked = path.resolve(stage, 'installer/win-unpacked')
const archive = path.join(unpacked, 'resources/app.asar')
const metadata = JSON.parse(asar.extractFile(archive, 'package.json').toString())
assert.equal(metadata.studelyxVariant, 'preview', 'Never run this smoke test against the main application')
const lensFiles = ['background.cjs', 'tray-popup.cjs', 'lens-window.cjs', 'lens-preload.cjs', 'lens-ocr.cjs', 'lens-image.cjs', 'lens-policy.cjs', 'lens-outline.cjs', 'lens.html', 'lens.js', 'lens.css', 'search-providers.cjs']
for (const file of lensFiles) assert.deepEqual(asar.extractFile(archive, 'electron/' + file), await readFile('electron/' + file), file)
const userData = await mkdtemp(path.resolve('tests/artifacts/preview-smoke-'))
const server = createServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
await new Promise(resolve => server.close(resolve))
await writeFile(path.join(userData, 'storage-origin.json'), JSON.stringify({ port }))
const { _electron } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const env = { ...process.env, STUDELYX_PREVIEW_USER_DATA: userData }
delete env.ELECTRON_RUN_AS_NODE
const passes = []
for (const pass of ['first-start', 'restart']) {
  const app = await _electron.launch({ executablePath: path.join(unpacked, 'Studelyx-Preview.exe'), args: ['--mute-audio'], env, timeout: 60000 })
  let page
  try {
    const identity = await app.evaluate(({ app, session, BrowserWindow }) => {
      session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
      session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
        const url = new URL(details.url)
        callback({ cancel: !['localhost', '127.0.0.1'].includes(url.hostname) && !['data:', 'blob:', 'devtools:'].includes(url.protocol) })
      })
      BrowserWindow.getAllWindows().forEach(win => win.hide())
      return { packaged: app.isPackaged, name: app.getName(), userData: app.getPath('userData') }
    })
    assert.equal(identity.packaged, true)
    assert.equal(identity.name, 'Studelyx Preview')
    assert.equal(path.resolve(identity.userData), userData)
    page = await app.firstWindow()
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('pageerror', error => errors.push(error.stack || error.message))
    if (!testAtlas || pass === 'first-start') await page.locator('.onboarding-page').waitFor({ timeout: 60000 })
    else await page.waitForFunction(() => window.studyFlowDesktop?.appUpdate)
    const version = await page.evaluate(() => window.studyFlowDesktop.appUpdate.getVersion())
    assert.equal(version.packaged, true)
    assert.equal(version.updatesSupported, false)
    assert.ok(version.version.includes(metadata.studelyxPrivateBuild))
    assert.equal(new URL(page.url()).port, String(port))
    await page.screenshot({ path: path.join(userData, pass + '.png') })
    if (testAtlas) {
      if (pass === 'first-start') {
        await page.getByRole('button', { name: 'Продовжити без акаунта', exact: true }).click()
        await page.locator('input[name="profile-name"]').fill('Preview atlas QA')
        await page.locator('.onboarding-actions .onboarding-primary').click()
        await page.locator('.subject-select-grid').waitFor()
        await page.locator('.onboarding-actions .onboarding-primary').click()
        await page.locator('.setup-options').waitFor()
        for (const label of await page.locator('.setup-options label').all()) {
          if (await label.locator('input').isChecked()) await label.click()
        }
        await page.locator('.onboarding-actions .onboarding-primary').click()
        await page.locator('.onboarding-page').waitFor({ state: 'hidden' })
        // The normal default is to ask which profile to open on every launch.
        // Set this synthetic profile as the default through the profile picker.
        await page.reload()
        await page.getByRole('button', { name: 'Зробити основним профілем', exact: true }).click()
        if (testWelcome) await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].showInactive())
        await page.locator('.profile-select-main').click()
        if (testWelcome) {
          const greeting = page.locator('.profile-welcome')
          await greeting.waitFor()
          assert.match(await greeting.innerText(),/Preview atlas QA/)
          await page.keyboard.press('Escape')
          await greeting.waitFor({state:'detached'})
          await page.locator('.dashboard-page').first().waitFor()
        }
      }
      await page.goto(`http://localhost:${port}/#/answers?tab=cheatsheets&sheet=world-atlas&atlasCountry=NP`)
      await page.locator('.atlas-country-details[data-country="NP"]').waitFor()
      const search = page.getByRole('searchbox', { name: 'Країна або столиця', exact: true })
      await search.fill('Берлін')
      await page.locator('.atlas-table').getByRole('button', { name: 'Німеччина', exact: true }).click()
      const card = page.locator('.atlas-country-details[data-country="DE"]')
      await card.waitFor()
      assert.equal(await search.inputValue(), 'Берлін')
      assert.match(await card.locator('.atlas-capital-time strong').innerText(), /^\d{2}:\d{2}$/)
      await page.screenshot({ path: path.join(userData, pass + '-atlas.png') })
      await page.reload()
      await card.waitFor()
      assert.equal(await search.inputValue(), 'Берлін')
      if (testSky) {
        await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].showInactive())
        await page.getByRole('button', { name: 'День і ніч', exact: true }).click()
        await page.locator('.atlas-daylight-legend time').waitFor()
        await page.locator('.atlas-layer-picker summary').click()
        await page.locator('.atlas-layer-menu').getByRole('button', { name: '3D Земля' }).click()
        await page.locator('.mode-globe .maplibregl-canvas').waitFor()
        const rotation = page.getByRole('combobox', { name: 'Обертання' })
        if (await rotation.isEnabled()) await rotation.selectOption('off')
        await page.locator('.atlas-map-shell').screenshot({ path: path.join(userData, pass + '-daylight.png') })
        await page.reload()
        await page.locator('.mode-globe .atlas-daylight-legend time').waitFor()
        assert.equal(await rotation.inputValue(), 'off')
      }
      if (testClocks) {
        await page.clock.setFixedTime(new Date('2025-01-01T07:00:00Z'))
        await page.goto(`http://localhost:${port}/#/answers?tab=cheatsheets&sheet=world-atlas&atlasCountry=US`)
        const clocks = page.locator('.atlas-country-details[data-country="US"] .atlas-capital-time')
        await clocks.locator('[data-zone="America/New_York"]').getByText('02:00', { exact: true }).waitFor()
        const honolulu = clocks.locator('[data-zone="Pacific/Honolulu"]')
        await honolulu.getByText('21:00', { exact: true }).waitFor()
        await honolulu.getByText(/31 грудня 2024/).waitFor()
        await clocks.locator('.atlas-clock-difference').waitFor()
        await clocks.screenshot({ path: path.join(userData, pass + '-city-clocks.png') })
      }
    }
    if (testLensMedals) {
      await page.goto(`http://localhost:${port}/#/settings?section=general&setting=shortcuts`)
      const panel = page.getByRole('region', {name:'Гарячі клавіші',exact:true})
      const edit = panel.getByRole('button',{name:'Відкрити оверлей · Змінити'})
      await edit.waitFor()
      if (pass === 'first-start') {
        await edit.click()
        await page.keyboard.press('Control+Shift+M')
      }
      await panel.locator('kbd').getByText('Ctrl+Shift+M').waitFor()
      await panel.scrollIntoViewIfNeeded()
      await panel.screenshot({path:path.join(userData,pass+'-shortcuts.png')})
      if (pass === 'first-start') {
        await page.goto(`http://localhost:${port}/#/settings?section=security`)
        const privacy = page.locator('.community-privacy-form')
        await privacy.locator('[name=presenceStatus]').waitFor()
        await privacy.screenshot({path:path.join(userData,'privacy-layout.png')})
      }
      await page.goto(`http://localhost:${port}/#/achievements`)
      await page.locator('[data-difficulty="easy"] progress').waitFor()
      const lensButton=page.getByRole('button',{name:'Відкрити оверлей',exact:true})
      await page.waitForFunction(()=>document.querySelector('.lens-launcher button')?.getAttribute('aria-keyshortcuts')==='Control+Shift+M')
      await lensButton.focus()
      const overlayOpened=app.waitForEvent('window')
      await page.keyboard.press('Control+Shift+M')
      const desktopOverlay=await overlayOpened
      const lensOpened=app.waitForEvent('window')
      await desktopOverlay.locator('#lens').click()
      const lens=await lensOpened
      await lens.locator('#welcome').waitFor()
      assert.equal(await lens.evaluate(async()=>(await window.lens.state()).phase),'welcome')
      assert.equal(await lens.locator('#visual-search').isVisible(),false)
      if(testCircle){
        await lens.locator('#circle-capture-label').waitFor()
        if (pass === 'first-start') {
          const rootMotion = await page.evaluate(() => document.documentElement.dataset.reduceMotion)
          await page.evaluate(() => { document.documentElement.dataset.reduceMotion = 'true' })
          await lens.locator('body[data-reduce-motion="true"]').waitFor()
          await page.evaluate(value => {
            if (value === undefined) delete document.documentElement.dataset.reduceMotion
            else document.documentElement.dataset.reduceMotion = value
          }, rootMotion)
          await lens.locator(`body[data-reduce-motion="${rootMotion === 'true'}"]`).waitFor()
        }
        if(pass==='first-start')await lens.screenshot({path:path.join(userData,'lens-welcome.png'),animations:'disabled'})
        await app.evaluate(({dialog,clipboard,shell},imagePath)=>{
          globalThis.circleQA={sizes:[],urls:[]}
          dialog.showOpenDialog=async()=>({canceled:false,filePaths:[imagePath]})
          clipboard.writeImage=image=>globalThis.circleQA.sizes.push(image.getSize())
          shell.openExternal=async url=>{globalThis.circleQA.urls.push(url)}
        },path.resolve('tests/artifacts/lens-ocr-en-US.png'))
        assert.equal(await lens.evaluate(async()=>(await window.lens.state()).visualProvider),pass==='restart'?'tineye':'bing')
        await lens.locator('#open-file').click()
        await lens.locator('#circle-fragment').click()
        await lens.waitForFunction(()=>document.getElementById('screen-image').naturalWidth>0)
        if(pass==='first-start')await lens.locator('#circle-provider').selectOption('tineye')
        const b=await lens.evaluate(()=>{
          const box=document.getElementById('selection-viewport').getBoundingClientRect(),image=document.getElementById('screen-image');
          const scale=Math.min(box.width/image.naturalWidth,box.height/image.naturalHeight);
          return {cx:box.x+box.width/2,cy:box.y+box.height/2,rx:scale*image.naturalWidth*.29,ry:scale*image.naturalHeight*.34}
        })
        // A separate touch pointer keeps the physical Windows cursor out of the test stroke.
        const input = await lens.context().newCDPSession(lens)
        try {
          await input.send('Emulation.setTouchEmulationEnabled',{enabled:true})
          for (let step=0; step<=32; step++) {
            const angle=step*Math.PI/16
            const point={x:b.cx+b.rx*Math.cos(angle), y:b.cy+b.ry*Math.sin(angle), id:1}
            await input.send('Input.dispatchTouchEvent',{type:step===0?'touchStart':'touchMove', touchPoints:[point]})
          }
          await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        } finally {
          await input.send('Emulation.setTouchEmulationEnabled',{enabled:false})
          await input.detach()
        }
        await lens.screenshot({path:path.join(userData,pass+'-circle.png')})
        await lens.locator('#circle-search').click()
        await app.evaluate(async()=>{
          const end=Date.now()+5000
          while(!globalThis.circleQA.urls.length&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,25))
        })
        await lens.waitForFunction(()=>document.querySelector('#fragment').naturalWidth>0)
        const output=await lens.locator('#fragment').evaluate(img=>({width:img.naturalWidth,height:img.naturalHeight}))
        assert.ok(output.width>650&&output.width<750&&output.height>150&&output.height<185)
        const handoff=await app.evaluate(()=>globalThis.circleQA)
        assert.deepEqual(handoff,{sizes:[output],urls:['https://tineye.com/']})
      }
      await lens.evaluate(()=>{ void window.lens.close() })
      if (pass === 'restart') {
        await page.goto(`http://localhost:${port}/#/settings?section=general&setting=shortcuts`)
        const globalToggle=panel.getByRole('checkbox')
        if(await globalToggle.isChecked())await globalToggle.uncheck()
        await globalToggle.check()
        await page.waitForFunction(()=>document.querySelector('[data-settings-block="shortcuts"] input[type=checkbox]')?.checked)
        await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().startsWith('http://localhost:')).hide())
        const registered=()=>app.evaluate(({globalShortcut})=>globalShortcut.isRegistered('Ctrl+Shift+M'))
        const end=Date.now()+5000
        while (!await registered() && Date.now()<end) await new Promise(resolve=>setTimeout(resolve,50))
        assert.ok(await registered(),'Windows should hold the opt-in accelerator while Preview is hidden')
        await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().startsWith('http://localhost:')).show())
        await globalToggle.click()
        await page.waitForFunction(()=>!document.querySelector('[data-settings-block="shortcuts"] input[type=checkbox]')?.checked)
        assert.equal(await registered(),false)
      }
    }
    if(testSearchMotion && pass==='first-start'){
      await page.setViewportSize({width:1180,height:820})
      await page.emulateMedia({reducedMotion:'no-preference'})
      await page.goto(`http://localhost:${port}/#/search?q=книги`)
      const row=page.locator('.search-filter-row')
      await row.locator('button[aria-pressed="true"] .search-filter-marker').waitFor()
      await row.locator('button').nth(1).click()
      await row.locator('button:nth-child(2)[aria-pressed="true"]').waitFor()
      const result=page.locator('.search-group a').first()
      await result.hover()
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.search-group a strong')).translate==='3px')
      await page.locator('.top-search').click()
      const overlay=page.locator('.command-search-dialog')
      await overlay.locator('input[name=query]').fill('книги')
      await overlay.locator('.search-group a').first().waitFor()
      await overlay.screenshot({path:path.join(userData,'search-filters.png')})
      await overlay.locator('.search-filter-row button').nth(2).click()
      await overlay.locator('button:nth-child(3)[aria-pressed="true"] .search-filter-marker').waitFor()
      await page.emulateMedia({reducedMotion:'reduce'})
      assert.equal(await overlay.locator('.search-filter-marker').isVisible(),false)
      await page.keyboard.press('Escape')
      await overlay.waitFor({state:'hidden'})
      assert.equal(await row.locator('button').nth(1).getAttribute('aria-pressed'),'true')
      await page.emulateMedia({reducedMotion:'no-preference'})
      await page.goto(`http://localhost:${port}/#/settings?section=appearance&setting=seasons`)
      const toggle=page.locator('[data-setting="seasons"] input.app-switch')
      await toggle.hover()
      const previous=await toggle.isChecked()
      await page.mouse.down()
      await page.waitForFunction(()=>new DOMMatrixReadOnly(getComputedStyle(document.querySelector('[data-setting="seasons"] input'),'::after').transform).a>1.1)
      await page.mouse.up()
      assert.equal(await toggle.isChecked(),!previous)
      await toggle.focus()
      await page.keyboard.press('Space')
      assert.equal(await toggle.isChecked(),previous)
      await page.goto(`http://localhost:${port}/#/achievements`)
    }
    if(testIcons && pass==='first-start'){
      await page.setViewportSize({width:1360,height:840})
      await page.emulateMedia({reducedMotion:'no-preference'})
      const gear=page.locator('.sidebar-system a:has(.lucide-settings)')
      const angle=()=>gear.locator('svg').evaluate(svg=>getComputedStyle(svg).rotate)
      await gear.hover()
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sidebar-system .lucide-settings')).rotate==='26deg')
      await page.mouse.down()
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sidebar-system .lucide-settings')).scale==='0.91')
      await page.mouse.move(0,0)
      await page.mouse.up()
      await gear.hover()
      await page.emulateMedia({reducedMotion:'reduce'})
      assert.ok(['none','0deg'].includes(await angle()))
      await page.emulateMedia({reducedMotion:'no-preference'})
      await page.evaluate(()=>document.documentElement.dataset.reduceMotion='true')
      assert.ok(['none','0deg'].includes(await angle()))
      await page.evaluate(()=>document.documentElement.dataset.reduceMotion='false')
      const books=page.locator('.side-nav a:has(.lucide-library-big)')
      await books.click()
      await page.locator('.side-nav a[aria-current="page"] > .lucide-library-big').waitFor()
      assert.equal(await books.locator('svg').evaluate(svg=>getComputedStyle(svg).animationName),'studelyx-section-arrival')
      const bell=page.locator('.notification-center-trigger')
      await bell.click()
      assert.equal(await bell.locator('svg').evaluate(svg=>getComputedStyle(svg).animationName),'studelyx-bell')
      await page.keyboard.press('Escape')
      await page.setViewportSize({width:390,height:820})
      const more=page.locator('.mobile-nav button[aria-controls="mobile-more-menu"]')
      const moreIcon=await more.locator('svg').elementHandle()
      const dots=await moreIcon.$eval('path',path=>path.getAttribute('d'))
      await more.click()
      assert.equal(await more.getAttribute('aria-expanded'),'true')
      await page.waitForFunction(([svg,before])=>svg.isConnected && svg.querySelector('path').getAttribute('d')!==before,[moreIcon,dots])
      await page.locator('#mobile-more-menu nav a').first().click()
      await page.locator('.mobile-nav button[aria-controls="mobile-more-menu"][aria-expanded="false"]').waitFor()
    }
    if (testScrollEffects) {
      await page.setViewportSize({width:1280,height:850})
      await page.emulateMedia({reducedMotion:'no-preference'})
      if (pass === 'first-start') {
        await page.goto(`http://localhost:${port}/#/settings?section=appearance&appearancePanel=editor`)
        await page.locator('.dashboard-card-styles-trigger').click()
        const dialog = page.locator('.dashboard-card-styles-dialog')
        await dialog.getByRole('tab',{name:'Анімації'}).click()
        const reduced = dialog.getByRole('checkbox')
        if (await reduced.isChecked()) await reduced.uncheck()
        const choices = dialog.locator('.scroll-option')
        assert.equal(await choices.count(),6)
        if (testPageTransitions) {
          const slide = dialog.locator('[data-transition-option=slide]')
          await slide.hover()
          await slide.locator('.transition-sheet[data-second]').waitFor()
          await slide.click()
        }
        const horizontal = dialog.locator('.scroll-option[data-effect=horizontal]')
        await horizontal.hover()
        await horizontal.click()
        await dialog.getByRole('button',{name:'Застосувати до полотна'}).click()
        await page.locator('.home-studio-footer').getByRole('button',{name:'Зберегти',exact:true}).click()
        await page.locator('.home-studio-footer .dirty').waitFor({state:'hidden'})
      }
      await page.goto(`http://localhost:${port}/#/subjects`)
      const catalog = page.locator('.app-shell[data-scroll-effect=horizontal] .subject-grid')
      await catalog.waitFor()
      if (testPageTransitions) {
        await page.locator('main[data-page-transition=slide]').waitFor()
        assert.equal(await page.locator('.topbar .theme-morph-icon').count(),1)
      }
      await catalog.locator('.subject-card').nth(4).waitFor({state:'attached'})
      await catalog.evaluate(el=>{el.scrollLeft=160})
      assert.ok(await catalog.evaluate(el=>el.scrollLeft)>0)
    }
    assert.deepEqual(errors, [])
    passes.push({ pass, identity, version, url: page.url() })
  } catch (error) {
    await page?.screenshot({ path: path.join(userData, pass + '-failure.png') }).catch(() => {})
    throw error
  } finally { await app.close() }
}
const result = { verified: true, build: metadata.studelyxPrivateBuild, lensFiles, atlas: testAtlas, daylight: testSky, cityClocks: testClocks, lensMedals:testLensMedals, circleSearch:testCircle, iconMotion:testIcons, searchMotion:testSearchMotion, scrollEffects:testScrollEffects, pageTransitions:testPageTransitions, welcome:testWelcome, userData, passes }
await writeFile(path.join(userData, 'result.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
