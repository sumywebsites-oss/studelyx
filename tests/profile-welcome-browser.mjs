import assert from 'node:assert/strict'
import {createServer} from 'vite'

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const server = await createServer({server:{host:'127.0.0.1',port:5198,strictPort:false,open:false},logLevel:'error'})
try {
  await server.listen()
  const origin = new URL(server.resolvedUrls.local[0]).origin
  const context = await browser.newContext({viewport:{width:1080,height:720}, timezoneId:'Europe/Kyiv', reducedMotion:'no-preference'})
  await context.route('**/*', route=>new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(()=>{
    window.welcomeAudio = []
    const values = new WeakMap()
    const setValue = AudioParam.prototype.setValueAtTime
    AudioParam.prototype.setValueAtTime = function(value,...args) {
      if (!values.has(this)) values.set(this,value)
      return setValue.call(this,value,...args)
    }
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function(...args) {
      window.welcomeAudio.push({frequency:values.get(this.frequency),state:this.context.state})
      return start.apply(this,args)
    }
    window.welcomeCount = 0
    new MutationObserver(records=>{
      for (const record of records) for (const node of record.addedNodes) {
        if (node instanceof Element && (node.matches('.profile-welcome') || node.querySelector('.profile-welcome'))) window.welcomeCount++
      }
    }).observe(document,{subtree:true,childList:true})
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  await page.clock.setFixedTime(new Date('2026-12-07T06:35:00Z'))
  await page.goto(origin,{waitUntil:'domcontentloaded'})
  await page.locator('.onboarding-page').waitFor()
  await page.mouse.click(1,1)
  const uid = await page.evaluate(async()=>{
    const {createUserProfile} = await import('/src/services/setup.ts')
    const {db} = await import('/src/database/db.ts')
    const {useAppStore} = await import('/src/store/useAppStore.ts')
    const uid = await createUserProfile({name:'Саша',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false})
    await db.settings.update('settings-'+uid,{reducedMotion:false,interfaceSounds:true,interfaceSoundVolume:28})
    useAppStore.getState().setDefaultUserId(uid)
    await useAppStore.getState().selectUser(uid)
    return uid
  })
  const welcome = page.locator('.profile-welcome')
  await welcome.waitFor()
  assert.equal(await welcome.locator('p').innerText(),'Доброе утро, Саша')
  assert.equal(await welcome.locator('.welcome-disc').evaluate(el=>getComputedStyle(el).animationName),'welcome-expand')
  await page.waitForFunction(()=>window.welcomeAudio.some(sound=>sound.frequency===392 && sound.state==='running'))
  assert.ok(await page.evaluate(()=>window.welcomeAudio.some(sound=>sound.frequency===392 && sound.state==='running')),JSON.stringify(await page.evaluate(()=>window.welcomeAudio)))
  await welcome.waitFor({state:'detached'})
  assert.equal(await page.evaluate(()=>window.welcomeCount),1)
  const go = route=>page.evaluate(route=>location.hash='#'+route,route)
  await go('/books')
  await page.locator('.books-page').waitFor()
  assert.equal(await page.locator('.empty-state > span svg').first().evaluate(el=>getComputedStyle(el).animationName),'welcome-inbox')
  await go('/subjects')
  await page.locator('.subject-grid').waitFor()
  assert.equal(await page.evaluate(()=>window.welcomeCount),1)
  await page.evaluate(async uid=>{
    const {db}=await import('/src/database/db.ts')
    await db.settings.update('settings-'+uid,{interfaceSounds:false})
  },uid)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:390,height:780})
  await page.clock.setFixedTime(new Date('2026-12-07T21:35:00Z'))
  await page.reload()
  await welcome.waitFor()
  assert.equal(await welcome.locator('p').innerText(),'Доброй ночи, Саша')
  assert.equal(await welcome.locator('.welcome-disc').evaluate(el=>getComputedStyle(el).animationName),'none')
  assert.ok(await welcome.evaluate(el=>el.scrollWidth<=el.clientWidth))
  await page.keyboard.press('Escape')
  await welcome.waitFor({state:'detached'})
  assert.equal(await page.evaluate(()=>window.welcomeAudio.length),0)
  await page.evaluate(async uid=>{
    const {db}=await import('/src/database/db.ts')
    await db.users.update(uid,{pinHash:'test-locked'})
  },uid)
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('input, .profile-page button') && !document.querySelector('.startup-screen'))
  assert.equal(await page.evaluate(()=>window.welcomeCount),0)
  assert.deepEqual(errors,[])
  console.log('PASS personalized morning/night, live Web Audio, reduced motion, skip, routing and locked profile')
} finally {
  await browser.close()
  await server.close()
}
