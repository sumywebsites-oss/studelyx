import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}),context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(25000)
const go=route=>page.evaluate(route=>location.hash='#'+route,route),editor=page.locator('.home-studio'),dialog=page.locator('.dashboard-background-dialog'),wall=page.locator('.app-wallpaper > .dashboard-background')
const settings=uid=>page.evaluate(async uid=>(await import('/src/database/db.ts')).db.settings.get('settings-'+uid),uid)
const open=async()=>{await go('/settings?section=appearance&appearancePanel=editor');await editor.locator('.dashboard-background-trigger').click();await dialog.waitFor()}
const apply=async()=>{await dialog.getByRole('button',{name:'Применить к холсту',exact:true}).click();await dialog.waitFor({state:'hidden'});await editor.locator('.home-studio-footer').getByRole('button',{name:'Сохранить',exact:true}).click()}
const gif=Buffer.from('4749463839610100010080000020304f45305421ff0b4e45545343415045322e30030100000021f90404320000002c000000000100010000020244010021f90404320000002c00000000010001000002024c01003b','hex')
try{
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 const uid=await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{db}=await import('/src/database/db.ts');const id=await createUserProfile({name:'Animated wallpaper QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await db.settings.update('settings-'+id,{fontFamily:'Inter',reducedMotion:false,seasonalEffects:false,interfaceSounds:false});await useAppStore.getState().selectUser(id);useAppStore.getState().setDefaultUserId(id);return id})
 await open();await dialog.getByLabel('Где показывать фон',{exact:true}).selectOption('app')
 await dialog.getByLabel('Изображение фона',{exact:true}).setInputFiles({name:'secret-original.gif',mimeType:'image/gif',buffer:gif})
 await dialog.locator('[data-background-kind=gif][data-wallpaper-playing=true] img[src^="blob:"]').waitFor()
 assert.equal(await page.evaluate(async uid=>(await import('/src/database/db.ts')).db.files.where('userId').equals(uid).count(),uid),0,'preview does not persist media')
 await dialog.getByRole('button',{name:'Отмена',exact:true}).click()
 await open();await dialog.getByLabel('Где показывать фон',{exact:true}).selectOption('app');await dialog.getByLabel('Изображение фона',{exact:true}).setInputFiles({name:'animated.gif',mimeType:'image/gif',buffer:gif});await dialog.locator('[data-background-kind=gif] img[src^="blob:"]').waitFor();await apply()
 await waitForData(page,async uid=>(await import('/src/database/db.ts')).db.settings.get('settings-'+uid).then(s=>s.dashboardCanvas?.background?.kind==='gif'),uid)
 const b=(await settings(uid)).dashboardCanvas.background;assert.equal(b.scope,'app');assert.ok(b.mediaId.startsWith('wallpaper-'+uid));assert.equal(b.image,undefined)
 const headings={'/subjects':'Все предметы','/schedule':'Расписание','/homework':'Домашние задания','/books':'Учебники','/settings?section=general':'Общее'}
 for(const route of ['/','/subjects','/schedule','/homework','/books','/settings?section=general']){
  await go(route);await wall.locator('img[src^="blob:"]').waitFor();assert.equal(await wall.count(),1);assert.equal(await page.locator('.dashboard-page:not(.dashboard-embedded-preview) > .dashboard-background').count(),0)
  if(headings[route])await page.getByRole('heading',{name:headings[route],exact:true}).first().waitFor();else await page.locator('.dashboard-page:not(.dashboard-embedded-preview)').waitFor()
  await page.waitForFunction(()=>{const h=document.querySelector('.page-content h1, .page-content h2');if(!h)return false;for(let el=h;el&&el!==document.body;el=el.parentElement){if(Number(getComputedStyle(el).opacity)<.99)return false}return true})
  if(route==='/settings?section=general')await page.getByText('Показывать текущую погоду',{exact:true}).waitFor()
  if(route==='/subjects')await page.waitForFunction(()=>{const cards=[...document.querySelectorAll('.subject-card-wrap')].filter(e=>e.getBoundingClientRect().top<innerHeight);return cards.length>0&&cards.every(e=>Number(getComputedStyle(e).opacity)>=.99)})
  await page.screenshot({path:'tests/artifacts/wallpaper-'+(route==='/'?'home':route.split('?')[0].slice(1))+'.png'})
 }
 await page.reload();await wall.locator('img[src^="blob:"]').waitFor()
 const backup=await page.evaluate(async uid=>{const{exportFullBackup}=await import('/src/services/backup.ts'),{createProfileSnapshot}=await import('/src/services/sync.ts');const backup=await exportFullBackup(),snapshot=await createProfileSnapshot(uid);return {files:backup.files.filter(f=>f.userId===uid).map(f=>({name:f.name,data:f.data})),sync:snapshot.files.map(f=>f.id)}},uid)
 assert.ok(backup.files[0].data.startsWith('data:image/gif;base64,'));assert.ok(!backup.files[0].name.includes('secret'));assert.ok(backup.sync.includes(b.mediaId))
 await page.emulateMedia({reducedMotion:'reduce'});await wall.locator('img[src^="data:"]').waitFor();await page.emulateMedia({reducedMotion:'no-preference'});await wall.locator('img[src^="blob:"]').waitFor()
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});await wall.locator('img[src^="data:"]').waitFor()
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});await wall.locator('img[src^="blob:"]').waitFor()
 await open();await dialog.getByLabel('Воспроизводить анимацию',{exact:true}).uncheck();await apply();await wall.locator('img[src^="data:"]').waitFor()
 // Local generated video: no camera, microphone, network or real user files.
 const clips=await page.evaluate(async()=>{
  const results=[]
  for(const type of ['video/webm','video/mp4']){
   if(!MediaRecorder.isTypeSupported(type)){results.push({type,unsupported:true});continue}
   const c=document.createElement('canvas');c.width=320;c.height=180;const ctx=c.getContext('2d'),stream=c.captureStream(10),recorder=new MediaRecorder(stream,{mimeType:type}),parts=[]
   recorder.ondataavailable=e=>parts.push(e.data)
   const done=new Promise(resolve=>recorder.onstop=resolve);recorder.start();for(let frame=0;frame<12;frame++){ctx.fillStyle=frame%2?'#413269':'#194158';ctx.fillRect(0,0,320,180);await new Promise(r=>setTimeout(r,90))}recorder.stop();await done;stream.getTracks().forEach(t=>t.stop())
   const bytes=await new Blob(parts,{type}).arrayBuffer();results.push({type,base64:btoa(String.fromCharCode(...new Uint8Array(bytes)))})
  }return results
 })
 const webm=clips.find(c=>c.type==='video/webm');assert.ok(webm.base64)
 await open();await dialog.getByLabel('Изображение фона',{exact:true}).setInputFiles({name:'clip.webm',mimeType:'video/webm',buffer:Buffer.from(webm.base64,'base64')})
 await dialog.locator('[data-background-kind=video] video').waitFor({state:'attached'});await dialog.getByLabel('Воспроизводить анимацию',{exact:true}).check();await dialog.locator('[data-background-kind=video] video').waitFor();await apply()
 await go('/subjects');const video=wall.locator('video');await video.waitFor();await page.waitForFunction(()=>{const v=document.querySelector('.app-wallpaper video');return v&&!v.paused&&v.currentTime>0})
 assert.equal(await video.evaluate(v=>v.muted&&v.volume===0&&v.loop),true)
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('.app-wallpaper video')?.paused);await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>!document.querySelector('.app-wallpaper video')?.paused)
 const mp4=clips.find(c=>c.type==='video/mp4');if(mp4?.base64){await open();await dialog.getByLabel('Изображение фона',{exact:true}).setInputFiles({name:'clip.mp4',mimeType:'video/mp4',buffer:Buffer.from(mp4.base64,'base64')});await dialog.locator('[data-background-kind=video] video').waitFor();await apply();await go('/books');await video.waitFor();await page.waitForFunction(()=>!document.querySelector('.app-wallpaper video')?.paused)}
 await open();await dialog.screenshot({path:'tests/artifacts/wallpaper-editor.png'});await dialog.getByRole('button',{name:'Отмена',exact:true}).click()
 await editor.locator('.dashboard-gallery-trigger').click();const gallery=page.locator('.dashboard-gallery-dialog');await gallery.getByRole('button',{name:'Новый холст',exact:true}).click();const create=page.locator('.canvas-template-dialog');await create.getByLabel('Название холста',{exact:true}).fill('Живые обои');await create.getByRole('button',{name:'Создать холст',exact:true}).click()
 await waitForData(page,async uid=>(await import('/src/database/db.ts')).db.settings.get('settings-'+uid).then(s=>s.dashboardLayoutTemplates?.length===1),uid)
 await editor.locator('.dashboard-gallery-trigger').click();assert.equal(await gallery.locator('video').count(),0,'gallery shows still frames')
 const dl=page.waitForEvent('download');await gallery.getByRole('button',{name:'Скачать: Живые обои',exact:true}).click();const download=await dl,fileText=await readFile(await download.path(),'utf8'),file=JSON.parse(fileText)
 assert.equal(file.version,2);assert.ok(file.asset.startsWith('data:video/'));assert.ok(!fileText.includes(uid),'portable canvas does not leak profile ID')
 await gallery.getByRole('button',{name:'Закрыть',exact:true}).click()
 const newUid=await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const id=await createUserProfile({name:'Wallpaper import QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(id);return id})
 await go('/');await wall.waitFor({state:'hidden'});assert.equal((await settings(newUid)).dashboardCanvas?.background,undefined)
 await go('/settings?section=appearance&appearancePanel=editor');await editor.locator('.dashboard-gallery-trigger').click();await gallery.getByLabel('Файл холста',{exact:true}).setInputFiles({name:'animated.json',mimeType:'application/json',buffer:Buffer.from(fileText)})
 await create.getByRole('button',{name:'Создать холст',exact:true}).click();await waitForData(page,async uid=>(await import('/src/database/db.ts')).db.settings.get('settings-'+uid).then(s=>s.dashboardLayoutTemplates?.length===1),newUid)
 const imported=(await settings(newUid)).dashboardLayoutTemplates[0].layout.canvas.background;assert.ok(imported.mediaId.startsWith('wallpaper-'+newUid));assert.notEqual(imported.mediaId,b.mediaId)
 const guards=await page.evaluate(async ({id,foreign})=>{const{storeWallpaperMedia,importWallpaperCanvas,wallpaperMime}=await import('/src/services/wallpaperMedia.ts'),{db}=await import('/src/database/db.ts');const file=await db.files.get(id),s=await db.settings.where('userId').equals(file.userId).first();let owner=false,url=false;try{await storeWallpaperMedia(foreign,{file:new File([file.data],file.name,{type:file.type}),kind:'video',poster:s.dashboardLayoutTemplates[0].layout.canvas.background.poster})}catch{owner=true}try{await importWallpaperCanvas(file.userId,{kind:'studelyx-dashboard-canvas',version:2,name:'Unsafe',layout:s.dashboardLayoutTemplates[0].layout,asset:'https://example.com/private.mp4'})}catch{url=true}return {owner,url,fake:await wallpaperMime(new Blob(['<svg/>'],{type:'image/gif'}))}},{id:imported.mediaId,foreign:uid})
 assert.deepEqual(guards,{owner:true,url:true,fake:null})
 await editor.locator('.home-studio-footer').getByRole('button',{name:'Сохранить',exact:true}).click();await wall.locator('video').waitFor()
 await open();await dialog.getByLabel('Где показывать фон',{exact:true}).selectOption('home');await apply();await go('/subjects');await wall.waitFor({state:'hidden'})
 await go('/');await wall.locator('video').waitFor()
 await open();await dialog.locator('.wallpaper-files summary').click();await dialog.locator('.wallpaper-files').getByRole('button',{name:'Удалить',exact:true}).click();await waitForData(page,async id=>!(await (await import('/src/database/db.ts')).db.files.get(id)),imported.mediaId);await dialog.getByRole('button',{name:'Отмена',exact:true}).click()
 await go('/');await wall.locator('img[src^="data:"]').waitFor();assert.equal(await wall.locator('video').count(),0,'missing asset keeps a still fallback')
 assert.equal(await page.evaluate(async id=>!!await (await import('/src/database/db.ts')).db.files.get(id),b.mediaId),true,'other profile file is untouched')
 await open();await dialog.getByLabel('Где показывать фон',{exact:true}).selectOption('app');await dialog.getByRole('button',{name:'Живое сияние',exact:true}).click();await apply();await wall.locator('.wallpaper-live-aurora').waitFor()
 await page.setViewportSize({width:390,height:844});await open();await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1);await dialog.screenshot({path:'tests/artifacts/wallpaper-mobile.png'});await dialog.getByRole('button',{name:'Отмена',exact:true}).click()
 await page.evaluate(async()=>{(await import('/src/store/useAppStore.ts')).useAppStore.getState().logout()});await wall.waitFor({state:'hidden'})
 assert.deepEqual(errors,[]);console.log('PASS: all app routes, GIF, WebM '+(mp4?.base64?'and MP4':'(MP4 recording unavailable)')+', live preset, pause/reduced motion, reload, full backup/snapshot attachments, cross-profile portable canvas import, still gallery, home-only mode, lock/logout privacy and mobile')
}catch(error){await page.screenshot({path:'tests/artifacts/wallpaper-failure.png'});console.log(await dialog.locator('[role=alert]').allTextContents());throw error}finally{await context.close();await browser.close()}
