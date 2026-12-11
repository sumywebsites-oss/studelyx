import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.STUDY_TEST_URL
assert.ok(origin,'Use the owned Vite test runner')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext(),page=await context.newPage(),errors=[]
page.on('pageerror',error=>errors.push(error.message))
await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort())
try{
 await page.goto(origin+'/tests/lens-launcher.html',{timeout:120000})
 const button=page.getByRole('button',{name:'Открыть Lens',exact:true})
 await button.waitFor();assert.equal(await page.evaluate(()=>qa.calls),0)
 await button.click();await page.waitForFunction(()=>qa.calls===1)
 await page.keyboard.press('Control+Shift+L');await page.waitForFunction(()=>qa.calls===2)
 await page.evaluate(()=>qa.mode='pending');await button.click();await page.waitForFunction(()=>qa.calls===3)
 assert.equal(await button.isDisabled(),true);await page.keyboard.press('Control+Shift+L');assert.equal(await page.evaluate(()=>qa.calls),3)
 await page.evaluate(()=>{qa.release(true);qa.mode='error'});await page.waitForFunction(()=>!document.querySelector('button').disabled)
 await button.click();await page.getByRole('alert').waitFor();assert.match(await page.getByRole('alert').innerText(),/Не удалось/)
 await page.evaluate(()=>{qa.mode='success';renderLauncher({lensSupported:true,profileReady:false})});await page.waitForFunction(()=>document.querySelector('button').disabled)
 const before=await page.evaluate(()=>qa.calls);await page.keyboard.press('Control+Shift+L');assert.equal(await page.evaluate(()=>qa.calls),before)
 await page.evaluate(()=>renderLauncher({lensSupported:false,profileReady:true}));await button.waitFor({state:'detached'});await page.keyboard.press('Control+Shift+L');assert.equal(await page.evaluate(()=>qa.calls),before)
 for(const [lang,label]of [['uk','Відкрити Lens'],['en','Open Lens']]){await page.evaluate(language=>renderLauncher({lensSupported:true,profileReady:true},language),lang);await page.getByRole('button',{name:label,exact:true}).waitFor()}
 await page.evaluate(()=>{delete window.studyFlowDesktop;renderLauncher({lensSupported:true,profileReady:true})});await page.getByRole('button').waitFor({state:'detached'})
 assert.deepEqual(errors,[])
 console.log('PASS Lens launcher: button/local shortcut, no eager opening, pending guard, error feedback, locked/unsupported/web hidden, 3 locales')
}finally{await context.close();await browser.close()}
