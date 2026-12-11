import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {waitForData} from './browserWait.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--mute-audio']});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
await context.route('**/*',r=>new URL(r.request().url()).origin===origin||r.request().url().startsWith('data:')?r.continue():r.abort());
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
const library=page.locator('.design-library-dialog'),create=page.locator('.design-create-dialog');
const openLibrary=()=>page.locator('.home-studio .design-library-trigger').click();
const upload=pkg=>page.getByLabel('Файл холста',{exact:true}).setInputFiles({name:'test.studelyx-design.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pkg))});
const snapshot=uid=>page.evaluate(async uid=>{const{db}=await import('/src/database/db.ts');return {settings:await db.settings.where('userId').equals(uid).first(),files:(await db.files.where('userId').equals(uid).toArray()).map(({data,...f})=>f)}},uid);
const font='data:font/otf;base64,'+(await readFile('Rodchenko Regular.otf')).toString('base64');
const wav=Buffer.alloc(44+1600);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(1600,40);
for(let i=0;i<800;i++)wav.writeInt16LE(Math.round(Math.sin(i*.2)*1000),44+i*2);
try {
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await page.locator('.onboarding-page').waitFor();
 const ids=await page.evaluate(async({font,audio})=>{
  const{db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');
  const{captureAppearance}=await import('/src/services/appearanceThemesModel.ts'),{captureNavigation}=await import('/src/services/designPresetsModel.ts'),{builtinDashboardTemplate}=await import('/src/services/dashboardTemplatesModel.ts'),{writeDashboardTemplate}=await import('/src/services/dashboardTemplates.ts');
  const make=name=>createUserProfile({name,grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});
  const source=await make('Design source QA'),target=await make('Design target QA');
  for(const uid of [source,target])await db.settings.update('settings-'+uid,{interfaceSounds:false,fontFamily:'Inter',seasonalEffects:false,lessonNotifications:false,homeworkNotifications:false});
  await useAppStore.getState().selectUser(source);useAppStore.getState().setDefaultUserId(source);
  const c=document.createElement('canvas');c.width=4;c.height=4;c.getContext('2d').fillRect(0,0,4,4);const image=c.toDataURL();
  const toBlob=(s,type)=>new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],{type});
  const sound='private-audio-'+source,wall='wallpaper-private-'+source,now=new Date().toISOString();
  for(const [id,data]of [[sound,toBlob(audio,'audio/wav')],[wall,toBlob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','image/gif')]])await db.files.add({id,userId:source,name:'asset',type:data.type,size:data.size,data,createdAt:now});
  const layout=builtinDashboardTemplate('compact');layout.canvas.background={kind:'gif',mediaId:wall,poster:image,scope:'app'};layout.canvas.cards={...layout.canvas.cards,clock:{clockStyle:'tiles',timeFormat:'12h',showSeconds:true}};
  const appearance=captureAppearance({theme:'light',fontFamily:'Studelyx Custom',customFontData:font,customFontName:'QA Font',customLogoData:image,customLogoName:'QA Logo',accentColor:'#234567',interfaceSounds:false,interfaceSoundSet:{preset:'system',clips:{success:{fileId:sound,name:'success.wav',duration:.1}}},homeAudio:{enabled:false,volume:17,source:'custom',clip:{fileId:sound,name:'music.wav',duration:.1}}});
  await writeDashboardTemplate(source,'Transfer all',layout,undefined,{appearance,navigation:captureNavigation({sidebarPosition:'right',navigationLabels:{'/books':'Portable books'}}),reducedMotion:true});
  return {source,target,sound,wall};
 },{font,audio:wav.toString('base64')});
 await page.evaluate(()=>location.hash='#/settings?section=appearance&appearancePanel=editor');await page.locator('.home-studio').waitFor();await openLibrary();
 await library.getByRole('button',{name:'Transfer all',exact:true}).click();
 const downloaded=page.waitForEvent('download');await library.getByRole('button',{name:'Экспорт оформления',exact:true}).click();
 const file=await downloaded,pkg=JSON.parse(await readFile(await file.path(),'utf8'));
 assert.ok(file.suggestedFilename().endsWith('.studelyx-design.json'));assert.equal(pkg.assets.length,2);assert.equal(pkg.appearance.customFontData,font);assert.equal(pkg.navigation.sidebarPosition,'right');assert.equal(pkg.layout.canvas.cards.clock.clockStyle,'tiles');
 assert.equal(JSON.stringify(pkg).includes(ids.source),false);assert.equal(JSON.stringify(pkg).includes(ids.sound),false);assert.equal(pkg.userId,undefined);
 // Existing canvas export remains independent and keeps its old format.
 const canvasDownload=page.waitForEvent('download');await library.getByRole('button',{name:'Экспорт только холста',exact:true}).click();
 const legacy=JSON.parse(await readFile(await(await canvasDownload).path(),'utf8'));assert.equal(legacy.kind,'studelyx-dashboard-canvas');assert.equal(legacy.appearance,undefined);
 await page.evaluate(async uid=>{const{useAppStore}=await import('/src/store/useAppStore.ts');await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)},ids.target);
 await page.evaluate(()=>location.hash='#/settings?section=appearance&appearancePanel=editor');await page.locator('.home-studio').waitFor();await openLibrary();
 const before=await snapshot(ids.target);
 await upload(pkg);await create.waitFor();assert.deepEqual(await snapshot(ids.target),before,'Preview performs no writes');
 await create.screenshot({path:'tests/artifacts/design-transfer-preview.png'});
 await create.getByRole('button',{name:'Отмена',exact:true}).click();assert.deepEqual(await snapshot(ids.target),before,'Cancel leaves no files or templates');
 for(const broken of [{...pkg,version:99},{...pkg,assets:[]},{...pkg,assets:pkg.assets.map(a=>({...a,data:'https://invalid.example/private'}))}]){
  await upload(broken);await library.locator('[role=alert]').waitFor();assert.equal(await create.count(),0);assert.deepEqual(await snapshot(ids.target),before);
 }
 await upload(pkg);await create.waitFor();await create.getByRole('button',{name:'Сохранить',exact:true}).click();await create.waitFor({state:'hidden'});
 const imported=await snapshot(ids.target),stored=imported.settings.dashboardLayoutTemplates.find(t=>t.name==='Transfer all');
 assert.ok(stored);assert.equal(imported.files.length-before.files.length,2);assert.equal(imported.settings.fontFamily,'Inter');assert.notEqual(stored.appearance.interfaceSoundSet.clips.success.fileId,ids.sound);assert.equal(stored.appearance.interfaceSoundSet.clips.success.fileId,stored.appearance.homeAudio.clip.fileId);assert.notEqual(stored.layout.canvas.background.mediaId,ids.wall);
 assert.ok(imported.files.every(f=>f.userId===ids.target));assert.equal(stored.appearance.customFontData,font);assert.equal(stored.appearance.customLogoName,'QA Logo');assert.equal(stored.appearance.accentColor,'#234567');
 // Duplicate-name and profile-switch failures cannot leave partially imported assets.
 const guards=await page.evaluate(async({pkg,ids})=>{
  const{db}=await import('/src/database/db.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{prepareDesignImport,saveImportedDesign,exportDesignPackage}=await import('/src/services/designTransfer.ts');
  const prepared=await prepareDesignImport(pkg),count=await db.files.count(),rejected=async fn=>{try{await fn();return false}catch{return true}};
  const duplicate=await rejected(()=>saveImportedDesign(ids.target,'Transfer all',prepared,pkg.layout));
  useAppStore.setState({userId:ids.source});const changed=await rejected(()=>saveImportedDesign(ids.target,'Other',prepared,pkg.layout));useAppStore.setState({userId:ids.target});
  const foreign=await rejected(()=>exportDesignPackage(ids.target,'Foreign',{...pkg,appearance:{...pkg.appearance,interfaceSoundSet:{preset:'system',clips:{success:{fileId:ids.sound,name:'foreign.wav',duration:.1}}}}}));
  return {duplicate,changed,foreign,atomic:await db.files.count()===count};
 },{pkg,ids});assert.ok(Object.values(guards).every(Boolean),JSON.stringify(guards));
 // Re-open if the profile-change guard remounted the settings page.
 if(!await library.isVisible())await openLibrary();
 await library.getByRole('button',{name:'Transfer all',exact:true}).click();
 await library.getByRole('button',{name:'Применить',exact:true}).click();await library.getByRole('button',{name:'Да, применить к редактору',exact:true}).click();await library.waitFor({state:'hidden'});
 assert.equal((await snapshot(ids.target)).settings.fontFamily,'Inter');
 await page.locator('.appearance-save-bar').getByRole('button',{name:'Сохранить',exact:true}).click();
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.settings.get('settings-'+uid)).fontFamily==='Studelyx Custom'},ids.target);
 await page.reload();await page.locator('.home-studio').waitFor();const applied=(await snapshot(ids.target)).settings;
 assert.equal(applied.customFontData,font);assert.equal(applied.sidebarPosition,'right');assert.equal(applied.navigationLabels['/books'],'Portable books');assert.equal(applied.dashboardCanvas.cards.clock.clockStyle,'tiles');assert.equal(applied.lessonNotifications,false);
 await openLibrary();await library.getByRole('button',{name:'Transfer all',exact:true}).click();
 for(const width of [1440,390]){await page.setViewportSize({width,height:950});assert.ok(await library.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await library.screenshot({path:`tests/artifacts/design-transfer-${width}.png`})}
 assert.deepEqual(errors,[]);console.log('PASS design transfer: UI export/import, font/logo/audio/GIF/menu/clock, 2 profiles, cancellation, missing assets/versions/URLs, owner and duplicate guards, atomic save, legacy export, apply/reload, desktop/mobile');
}catch(error){await page.screenshot({path:'tests/artifacts/design-transfer-failure.png'});console.log('Design transfer errors:',await page.locator('[role=alert]').allTextContents());throw error}finally{await context.close();await browser.close()}
