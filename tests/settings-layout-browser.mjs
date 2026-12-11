import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1600,height:1100},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(20000)
const go=route=>page.evaluate(route=>location.hash='#'+route,route)
const studio=page.locator('.settings-layout-studio'),canvas=scope=>studio.locator('[data-layout-scope="'+scope+'"]')
const read=uid=>page.evaluate(async uid=>(await import('/src/database/db.ts')).db.settings.get('settings-'+uid),uid)
const open=async()=>{await go('/settings?section=appearance&appearancePanel=editor');await page.getByRole('tab',{name:'Настройки',exact:true}).click();await studio.waitFor()}
const edit=async scope=>{await studio.getByLabel('Раздел настроек',{exact:true}).selectOption(scope);await canvas(scope).locator('.settings-free-area.is-editing').waitFor()}
let uid
try{
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 uid=await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{db}=await import('/src/database/db.ts');const uid=await createUserProfile({name:'Central settings editor QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await db.settings.update('settings-'+uid,{fontFamily:'Inter',seasonalEffects:false,interfaceSounds:false});await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid);return uid})
 for(const section of ['general','profile','security','notifications','data','schedule']){
  await go('/settings?section='+section);assert.equal(await page.locator('.settings-layout-toolbar:visible').count(),0,'normal settings contain no layout toolbar: '+section)
 }
 await open();await edit('general');const g=canvas('general')
 assert.equal(await g.getByRole('button',{name:'Редактировать расположение',exact:true}).count(),0)
 assert.equal(await g.getByRole('button',{name:'Сохранить макет',exact:true}).isDisabled(),true,'opening the editor does not change the layout')
 assert.equal((await read(uid)).settingsLayouts?.scopes?.general,undefined)
 await studio.screenshot({path:'tests/artifacts/settings-studio-default.png'})
 await g.getByLabel('Масштаб настроек',{exact:true}).selectOption('1')
 assert.equal(await g.locator('.settings-layout-templates').count(),0)
 await g.getByLabel('Выбранный блок',{exact:true}).selectOption('weather');await g.getByLabel('Y',{exact:true}).fill('2200');await g.getByLabel('Ширина блока',{exact:true}).fill('45')
 const handle=g.getByRole('button',{name:'Переместить: Погода',exact:true});await handle.scrollIntoViewIfNeeded();const box=await handle.boundingBox();await page.mouse.move(box.x+20,box.y+15);await page.mouse.down();await page.mouse.move(box.x+20,box.y+65,{steps:5});await page.mouse.up()
 assert.equal(Number(await g.getByLabel('Y',{exact:true}).inputValue()),2250)
 await handle.press('Control+z');assert.equal(Number(await g.getByLabel('Y',{exact:true}).inputValue()),2200)
 await handle.press('ArrowDown');assert.equal(Number(await g.getByLabel('Y',{exact:true}).inputValue()),2210)
 await g.getByRole('button',{name:'Сохранить макет',exact:true}).click();await g.getByText('Макет настроек сохранён.',{exact:true}).waitFor()
 const saved=(await read(uid)).settingsLayouts
 await go('/settings?section=general');const actual=page.locator('.general-settings-card [data-settings-block=weather]')
 await actual.waitFor();assert.equal(await actual.evaluate(n=>n.style.getPropertyValue('--settings-block-y')),'2210px');assert.equal(await actual.evaluate(n=>n.inert),false)
 assert.equal(await page.locator('.settings-layout-toolbar:visible').count(),0)
 await page.reload();await actual.waitFor();assert.deepEqual((await read(uid)).settingsLayouts,saved)
 await open();await edit('general');await g.getByLabel('Выбранный блок',{exact:true}).selectOption('weather');await g.getByLabel('Y',{exact:true}).fill('186');await g.getByLabel('Ширина блока',{exact:true}).fill('100')
 assert.equal(await g.getByRole('button',{name:'Сохранить макет',exact:true}).isDisabled(),true)
 await g.getByRole('button',{name:'Отменить',exact:true}).click()
 for(const scope of ['overview','profile','lock','privacy','appearance','notifications','data','connections','sources','about','schedule-categories','schedule-general','schedule-appearance','schedule-notifications','schedule-meals','schedule-clock']){
  await edit(scope);assert.equal(await canvas(scope).getByRole('button',{name:'Сохранить макет',exact:true}).isDisabled(),true,scope)
  assert.equal(await canvas(scope).locator('.settings-free-area > [data-settings-block]').evaluateAll(nodes=>nodes.every(n=>n.inert)),true)
 }
 await edit('general');await g.getByLabel('Выбранный блок',{exact:true}).selectOption('desktop');await g.getByLabel('Y',{exact:true}).fill('2800')
 await studio.getByLabel('Раздел настроек',{exact:true}).selectOption('notifications')
 await studio.getByLabel('Раздел настроек',{exact:true}).selectOption('general')
 assert.equal(await g.getByLabel('Y',{exact:true}).count(),1)
 await g.getByLabel('Выбранный блок',{exact:true}).selectOption('desktop');assert.equal(await g.getByLabel('Y',{exact:true}).inputValue(),'2800')
 await g.getByRole('button',{name:'Отменить',exact:true}).click()
 await edit('general')
 for(const [id,x,y,w,h] of [['weather',0,0,48,300],['desktop',52,0,48,300],['readability',0,320,100,170]]){
  await g.getByLabel('Выбранный блок',{exact:true}).selectOption(id)
  for(const [label,value] of [['Ширина блока',w],['X',x],['Y',y],['Высота блока',h]])await g.getByLabel(label,{exact:true}).fill(String(value))
 }
 await studio.screenshot({path:'tests/artifacts/settings-central-editor.png'})
 await g.getByRole('button',{name:'Сохранить макет',exact:true}).click();await g.getByText('Макет настроек сохранён.',{exact:true}).waitFor()
 await go('/settings?section=general');await page.screenshot({path:'tests/artifacts/settings-central-applied.png',fullPage:true})
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1)
 await page.waitForFunction(()=>{const node=document.querySelector('.general-settings-card [data-settings-block="weather"]');return node&&getComputedStyle(node).position!=='absolute'})
 assert.notEqual(await actual.evaluate(n=>getComputedStyle(n).position),'absolute','mobile form uses normal document flow')
 await page.screenshot({path:'tests/artifacts/settings-central-mobile.png',fullPage:true})
 await page.setViewportSize({width:1600,height:1100});await open();await edit('general')
 await g.getByRole('button',{name:'Сбросить',exact:true}).click();await g.getByRole('button',{name:'Сохранить макет',exact:true}).click();await g.getByText('Макет настроек сохранён.',{exact:true}).waitFor()
 assert.equal((await read(uid)).settingsLayouts.scopes.general,undefined)
 await edit('overview')
 await page.setViewportSize({width:1280,height:1024})
 await page.waitForFunction(()=>{const v=document.querySelector('.settings-studio-viewport'),f=document.querySelector('.settings-studio-stage-frame');return v&&f&&f.getBoundingClientRect().width<=v.clientWidth})
 const workspace=await canvas('overview').locator('.settings-studio-workspace').boundingBox();assert.ok(workspace.height>=350)
 await studio.screenshot({path:'tests/artifacts/settings-studio-inline.png'})
 await canvas('overview').getByRole('button',{name:'Переместить: Общее',exact:true}).press('ArrowRight')
 await canvas('overview').getByRole('button',{name:'В две колонки',exact:true}).click()
 assert.equal(await canvas('overview').getByRole('alert').count(),0)
 await canvas('overview').getByRole('button',{name:'Отменить перемещение',exact:true}).click()
 await page.setViewportSize({width:390,height:844})
 await canvas('overview').getByRole('button',{name:'Параметры',exact:true}).click()
 await canvas('overview').getByLabel('Выбранный блок',{exact:true}).selectOption('general')
 await canvas('overview').getByLabel('Y',{exact:true}).fill('1900')
 await canvas('overview').getByRole('button',{name:'К холсту',exact:true}).click()
 await canvas('overview').getByRole('button',{name:'В две колонки',exact:true}).click()
 await canvas('overview').getByRole('button',{name:'Сохранить макет',exact:true}).click()
 await canvas('overview').getByText('Макет настроек сохранён.',{exact:true}).waitFor()
 assert.ok((await read(uid)).settingsLayouts.scopes.overview.general)
 await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1)
 await studio.screenshot({path:'tests/artifacts/settings-studio-mobile.png'})
 await page.setViewportSize({width:1600,height:1100});await edit('general')
 await g.getByLabel('Выбранный блок',{exact:true}).selectOption('weather');await g.getByLabel('Y',{exact:true}).fill('3000')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');window.__restoreSettingsUpdate=db.settings.update;db.settings.update=async()=>{throw new DOMException('QA quota','QuotaExceededError')}})
 await g.getByRole('button',{name:'Сохранить макет',exact:true}).click()
 await g.getByRole('status').filter({hasText:'QA quota'}).waitFor()
 assert.equal(await g.getByLabel('Y',{exact:true}).inputValue(),'3000','failed save keeps edits')
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');db.settings.update=window.__restoreSettingsUpdate})
 assert.equal((await read(uid)).settingsLayouts.scopes.general,undefined)
 await waitForData(page,uid=>JSON.parse(sessionStorage.getItem('studelyx:settings-layout-draft:'+uid+':general')??'null')?.layout?.weather?.y===3000,uid)
 await page.reload();await open();await edit('general')
 await g.getByLabel('Выбранный блок',{exact:true}).selectOption('weather');assert.equal(await g.getByLabel('Y',{exact:true}).inputValue(),'3000')
 await g.getByRole('button',{name:'Отменить',exact:true}).click();assert.equal(await g.getByRole('button',{name:'Сохранить макет',exact:true}).isDisabled(),true)
 const checks=await page.evaluate(async uid=>{
  const{db}=await import('/src/database/db.ts'),{saveSettingsScopeLayout}=await import('/src/services/settingsLayouts.ts'),{settingsFile}=await import('/src/services/settingsTransferModel.ts'),{exportFullBackup}=await import('/src/services/backup.ts')
  const before=await db.settings.get('settings-'+uid),r={x:0,y:0,w:1000,h:100};let conflict=false,owner=false
  try{await saveSettingsScopeLayout(uid,'general',{sound:r},{unexpected:r})}catch{conflict=true}
  try{await saveSettingsScopeLayout('someone-else','overview',{sound:r},undefined)}catch{owner=true}
  const backup=await exportFullBackup(),file=settingsFile(before,['layout'])
  return {conflict,owner,roundTrip:JSON.stringify(file.settings.settingsLayouts)===JSON.stringify(before.settingsLayouts),backup:JSON.stringify(backup.settings.find(s=>s.userId===uid).settingsLayouts)===JSON.stringify(before.settingsLayouts)}
 },uid)
 assert.deepEqual(checks,{conflict:true,owner:true,roundTrip:true,backup:true})
 assert.deepEqual(errors,[]);console.log('PASS: settings customization only in unified editor, all scopes, drag/keyboard undo, preview/apply/reload, inert previews, collision, drafts, mobile, reset, ownership, backup/export')
}catch(e){await page.screenshot({path:'tests/artifacts/settings-layout-failure.png',fullPage:true}).catch(()=>{});console.error(e);process.exitCode=1}finally{await browser.close()}
