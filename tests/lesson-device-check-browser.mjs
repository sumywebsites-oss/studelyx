import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5173'
// Synthetic Chromium devices only. This test never opens the user's hardware.
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const context=await browser.newContext({viewport:{width:1440,height:1100},timezoneId:'Europe/Kyiv',reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
await context.addInitScript(()=>{
 const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);window.__streams=[];window.__mediaRequests=0
 navigator.mediaDevices.getUserMedia=async constraints=>{
   window.__mediaRequests++;if(window.__denyMedia)throw new DOMException('Denied for test','NotAllowedError')
   let stream=await original(constraints)
   if(constraints.audio){
     // Feed a synthetic tone to the real analyser, never to speakers.
     stream.getTracks().forEach(t=>t.stop());const audio=new AudioContext(),tone=audio.createOscillator(),gain=audio.createGain(),destination=audio.createMediaStreamDestination()
     gain.gain.value=.12;tone.connect(gain).connect(destination);tone.start();await audio.resume();stream=destination.stream
     for(const track of stream.getTracks()){const stop=track.stop.bind(track);track.stop=()=>{stop();tone.stop();void audio.close()}}
   }
   window.__streams.push(stream);if(window.__deferMedia)await new Promise(resolve=>{window.__deliverMedia=resolve});return stream
 }
})
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
const alive=()=>page.evaluate(()=>window.__streams.flatMap(s=>s.getTracks()).filter(t=>t.readyState==='live').length)
try{
 await mkdir('tests/artifacts',{recursive:true});await page.clock.setFixedTime(new Date('2026-09-28T05:05:00Z'))
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor()
 await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{createTestProfile}=await import('/src/services/testProfile.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');const owner=await createUserProfile({name:'Devices QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await useAppStore.getState().selectUser(owner);const uid=await createTestProfile(owner,'ru');const lesson=await db.scheduleLessons.where('userId').equals(uid).filter(l=>l.dayOfWeek===1&&l.lessonNumber===1).first();await db.scheduleLessons.update(lesson.id,{online:true,onlineUrl:'https://example.invalid/test-lesson'});await useAppStore.getState().selectUser(uid)})
 const card=page.locator('.current-card'),join=card.getByRole('button',{name:'Присоединиться',exact:true})
 await join.waitFor();assert.equal(await card.getByRole('button',{name:'Проверить устройства',exact:true}).count(),0)
 const gap=await page.evaluate(()=>document.querySelector('.current-join-actions').getBoundingClientRect().top-document.querySelector('.current-lesson-meta').getBoundingClientRect().bottom);assert.ok(gap>=16)
 await join.click();let dialog=page.getByRole('dialog',{name:'Подключение к уроку',exact:true});await dialog.waitFor()
 assert.equal(await page.evaluate(()=>window.__mediaRequests),0,'Opening preparation must not request media')
 assert.equal(await dialog.getByRole('link',{name:'Войти в урок',exact:true}).getAttribute('href'),'https://example.invalid/test-lesson')
 await dialog.getByRole('button',{name:'Включить камеру',exact:true}).click();await dialog.getByRole('button',{name:'Выключить камеру',exact:true}).waitFor()
 await page.waitForFunction(()=>document.querySelector('.lesson-camera-preview video')?.videoWidth>0);assert.equal(await alive(),1)
 await dialog.getByRole('region',{name:'Проверка камеры',exact:true}).getByRole('combobox').selectOption({index:1});await dialog.getByRole('button',{name:'Выключить камеру',exact:true}).waitFor();assert.equal(await alive(),1,'Changing camera releases the preceding track')
 await dialog.getByRole('button',{name:'Проверить микрофон',exact:true}).click();await dialog.getByRole('button',{name:'Выключить микрофон',exact:true}).waitFor();assert.equal(await alive(),2)
 await page.waitForFunction(()=>document.querySelector('.lesson-mic-preview meter')?.value>5)
 await dialog.screenshot({path:'tests/artifacts/lesson-prejoin-devices.png'})
 await dialog.getByRole('button',{name:'Выключить камеру',exact:true}).click();assert.equal(await alive(),1)
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await alive(),0,'Close releases both devices')
 await join.click();await page.evaluate(()=>window.__denyMedia=true);await dialog.getByRole('button',{name:'Включить камеру',exact:true}).click();await dialog.getByRole('alert').filter({hasText:'Доступ запрещён'}).waitFor();assert.equal(await alive(),0)
 await page.evaluate(()=>{window.__denyMedia=false;window.__deferMedia=true});await dialog.getByRole('button',{name:'Включить камеру',exact:true}).click();await page.waitForFunction(()=>typeof window.__deliverMedia==='function');await page.keyboard.press('Escape');await page.evaluate(()=>{window.__deferMedia=false;window.__deliverMedia()});await page.waitForFunction(()=>window.__streams.flatMap(s=>s.getTracks()).every(t=>t.readyState==='ended'))
 await join.click();await dialog.getByRole('button',{name:'Включить камеру',exact:true}).click();await dialog.getByRole('button',{name:'Выключить камеру',exact:true}).waitFor()
 const popup=page.waitForEvent('popup');await dialog.getByRole('link',{name:'Войти в урок',exact:true}).click();await(await popup).close();assert.equal(await alive(),0,'Joining releases camera before external navigation')
 await page.setViewportSize({width:390,height:844});await join.click();await dialog.waitFor();await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1);const enter=await dialog.getByRole('link',{name:'Войти в урок',exact:true}).boundingBox();assert.ok(enter.y>=0&&enter.y+enter.height<=844,'Join remains visible without scrolling through devices');await page.screenshot({path:'tests/artifacts/lesson-prejoin-mobile.png'});await page.keyboard.press('Escape')
 await page.getByRole('button',{name:'Погода и источник',exact:true}).click();const weather=page.getByRole('dialog',{name:'Погода и источник',exact:true});await weather.waitFor();assert.equal(await weather.getByRole('heading',{name:'Погода',exact:true}).count(),0);await weather.getByRole('switch').check();await weather.getByRole('button',{name:'Обновить прогноз',exact:true}).waitFor();await weather.screenshot({path:'tests/artifacts/weather-dialog-mobile.png'});await page.setViewportSize({width:1440,height:1100});await weather.screenshot({path:'tests/artifacts/weather-dialog-desktop.png'})
 assert.deepEqual(errors,[]);console.log('PASS: one join button, preparation first, no automatic media access, synthetic camera/mic, video preview, denial/retry, close/late permission/join cleanup, mobile and weather layout')
}catch(e){await page.screenshot({path:'tests/artifacts/lesson-prejoin-failure.png'});console.error(errors);throw e}finally{await context.close();await browser.close()}
