import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1300,height:950},reducedMotion:'reduce'})
// Exercise the real editor without authenticating an admin or writing any publication.
await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
await context.route(origin+'/admin-draft-qa',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><link rel="stylesheet" href="/src/index.css"></head><body><div id="root"></div><script type="module">
import RefreshRuntime from '/@react-refresh'; RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$=()=>{}; window.$RefreshSig$=()=>(type)=>type; window.__vite_plugin_react_preamble_installed__=true;
document.documentElement.dataset.theme='dark';
</script></body></html>`}))
const page=await context.newPage(),errors=[],dialogs=[]
let accept=false
page.setDefaultTimeout(15000)
page.on('pageerror',e=>errors.push(e.message))
page.on('dialog',async d=>{dialogs.push(d.message());await (accept?d.accept():d.dismiss())})
const mount=async()=>page.evaluate(async()=>{
 const source=await(await fetch('/src/components/AdminContentEditor.tsx')).text()
 const reactUrl=source.match(/from\s+["']([^"']*\/react\.js[^"']*)["']/)?.[1]
 if(!reactUrl)throw Error('Missing Vite React runtime')
 const main=await(await fetch('/src/main.tsx')).text(),clientUrl=main.match(/from\s+["']([^"']*\/react-dom_client\.js[^"']*)["']/)?.[1]
 if(!clientUrl)throw Error('Missing Vite React DOM runtime')
 const module=await import(reactUrl),React=module.default??module,client=await import(clientUrl)
 const{AdminContentEditor}=await import('/src/components/AdminContentEditor.tsx'),{useAppStore}=await import('/src/store/useAppStore.ts')
 useAppStore.setState({language:'ru',fontFamily:'Inter'})
 window.__saveFails=false;window.__saved=[]
 function Harness(){const[open,setOpen]=React.useState(false),[owner,setOwner]=React.useState('admin-a');return React.createElement(React.Fragment,null,
  React.createElement('button',{onClick:()=>setOpen(true)},'Open editor'),
  React.createElement('button',{onClick:()=>setOwner(v=>v==='admin-a'?'admin-b':'admin-a')},'Switch account'),
  open&&React.createElement(AdminContentEditor,{key:owner,entry:'new',userId:'local-qa',ownerUid:owner,ru:true,onClose:()=>setOpen(false),onSave:async fields=>{if(window.__saveFails)throw Error('QA: network unavailable');window.__saved.push(fields)}}))}
 ;(client.default??client).createRoot(document.getElementById('root')).render(React.createElement(Harness))
})
const open=async()=>{await page.getByRole('button',{name:'Open editor',exact:true}).click();await page.locator('[name=title]').waitFor();await page.waitForFunction(()=>!document.querySelector('fieldset').disabled)}
const draft=()=>page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return db.adminDrafts.get(JSON.stringify(['local-qa','admin-a','new']))})
try {
 await page.goto(origin+'/admin-draft-qa#/admin');await mount();await open()
 await page.getByLabel('Название',{exact:true}).fill('Новость · черновик')
 await page.getByLabel('Описание',{exact:true}).fill('Текст, который не должен теряться.')
 await page.getByLabel('Изменения — по одному в строке',{exact:true}).fill('Первое изменение\nВторое изменение')
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.adminDrafts.toArray())[0]?.fields.changes==='Первое изменение\nВторое изменение'})
 await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),1);assert.match(dialogs.at(-1),/точно хотите выйти/)
 accept=true;await page.locator('.modal-header button').click();await page.getByRole('dialog').waitFor({state:'hidden'});assert.equal((await draft()).fields.title,'Новость · черновик')
 await open();assert.equal(await page.getByLabel('Описание',{exact:true}).inputValue(),'Текст, который не должен теряться.')
 // Clicking the backdrop follows the same confirmation path.
 await page.locator('.modal-layer').click({position:{x:5,y:5}});await page.getByRole('dialog').waitFor({state:'hidden'})
 await page.reload();await mount();await open();assert.equal(await page.getByLabel('Название',{exact:true}).inputValue(),'Новость · черновик')
 accept=false;await page.evaluate(()=>{history.pushState({idx:1},'',location.pathname+'#/admin');location.hash='/elsewhere'})
 await page.waitForFunction(()=>location.hash==='#/admin')
 assert.equal(await page.getByRole('dialog').count(),1)
 await page.evaluate(()=>window.__saveFails=true);await page.getByRole('button',{name:'Сохранить запись',exact:true}).click();await page.getByRole('alert').getByText('QA: network unavailable').waitFor();assert.ok(await draft())
 await mkdir('tests/artifacts',{recursive:true});await page.screenshot({path:'tests/artifacts/admin-draft-preserved.png'})
 accept=true;await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'})
 await page.getByRole('button',{name:'Switch account'}).click();await open();assert.equal(await page.getByLabel('Название',{exact:true}).inputValue(),'');await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'})
 await page.getByRole('button',{name:'Switch account'}).click();await open();await page.evaluate(()=>window.__saveFails=false);await page.getByRole('button',{name:'Сохранить запись',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'})
 assert.equal(await draft(),undefined);assert.equal(await page.evaluate(()=>window.__saved.length),1);assert.deepEqual(errors,[])
 console.log('PASS admin drafts: autosave, Escape/cross/backdrop confirmation, reload recovery, navigation cancel, failed save retention, account isolation, successful mock-save cleanup. No server publication.')
}catch(error){await mkdir('tests/artifacts',{recursive:true});await page.screenshot({path:'tests/artifacts/admin-draft-failure.png'});throw error}
finally{await context.close();await browser.close()}
