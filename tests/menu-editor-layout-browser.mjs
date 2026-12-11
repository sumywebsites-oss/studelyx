import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5198';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,args:['--mute-audio']}),context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
const menu=page.locator('.canvas-navigation-dialog');
async function geometry(){return menu.evaluate(dialog=>{
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
 const shell=dialog.querySelector('.sidebar-canvas-shell'),workbench=dialog.querySelector('.canvas-menu-workbench'),inspector=dialog.querySelector('.canvas-menu-inspector'),footer=dialog.querySelector('.design-library-footer');
 return {dialog:rect(dialog),shell:rect(shell),items:[...shell.querySelectorAll('.canvas-menu-item')].map(rect),workbench:{...rect(workbench),scrollHeight:workbench.scrollHeight,clientHeight:workbench.clientHeight,rows:getComputedStyle(workbench).gridTemplateRows},inspector:rect(inspector),footer:rect(footer),shellCSS:{height:getComputedStyle(shell).height,minHeight:getComputedStyle(shell).minHeight,rows:getComputedStyle(shell).gridTemplateRows},overflow:dialog.scrollWidth>dialog.clientWidth+1};
})}
try{
 await mkdir('tests/artifacts',{recursive:true});await page.goto(origin,{timeout:90000,waitUntil:'domcontentloaded'});await page.locator('.onboarding-page').waitFor();
 const uid=await page.evaluate(async()=>{const{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{db}=await import('/src/database/db.ts');const id=await createUserProfile({name:'Menu containment QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false});await db.settings.update('settings-'+id,{interfaceSounds:false,fontFamily:'Inter',reducedMotion:true,seasonalEffects:false,lessonNotifications:false,homeworkNotifications:false});await useAppStore.getState().selectUser(id);return id});
 await page.evaluate(()=>location.hash='#/settings?section=appearance&appearancePanel=editor');await page.locator('.canvas-menu-trigger').click();
 const cases=[{width:1280,height:720,font:'Inter',scale:100,size:'normal'},{width:1280,height:600,font:'Inter',scale:120,size:'large'},{width:1550,height:1150,font:'Inter',scale:100,size:'normal'},{width:390,height:700,font:'Inter',scale:100,size:'normal'},{width:1024,height:720,font:'Press Start 2P',scale:120,size:'large'}];
 for(const scenario of cases){
  await page.setViewportSize({width:scenario.width,height:scenario.height});
  await page.evaluate(async({uid,scenario})=>{const{db}=await import('/src/database/db.ts'),{useAppStore}=await import('/src/store/useAppStore.ts');await db.settings.update('settings-'+uid,{fontFamily:scenario.font,fontSize:scenario.size,uiScale:scenario.scale});useAppStore.setState({fontFamily:scenario.font})},{uid,scenario});
  await page.evaluate(()=>document.fonts.ready);
  for(const name of ['Слева','Справа','Сверху','Снизу']){
   await menu.getByRole('button',{name,exact:true}).click();
   const g=await geometry();
   assert.equal(g.overflow,false,JSON.stringify({scenario,name,g}));
   assert.ok(g.items.every(item=>item.y>=g.shell.y-1&&item.bottom<=g.shell.bottom+1),`Menu items must stay inside the card: ${JSON.stringify({scenario,name,g})}`);
   assert.ok(g.footer.bottom<=scenario.height+1&&g.footer.y>=0,'footer remains reachable');
   const last=menu.locator('.canvas-menu-item').last();await last.click();assert.equal(await last.getAttribute('aria-pressed'),'true','last item reachable by scrolling');
   const scrolled=await geometry();assert.ok(scrolled.items.at(-1).bottom<=scrolled.workbench.bottom+1,'last item scrolls into the workbench');
  }
  await menu.getByRole('button',{name:'Слева',exact:true}).click();await menu.locator('.sidebar-canvas-categories summary').click();
  const expanded=await geometry();assert.ok(expanded.items.every(item=>item.bottom<=expanded.shell.bottom+1),'expanded categories cannot shrink the card');
  await menu.locator('.sidebar-canvas-categories summary').click();
  await menu.locator('.canvas-menu-workbench').evaluate(el=>el.scrollTop=el.scrollHeight);
  await page.screenshot({path:`tests/artifacts/menu-containment-${scenario.width}-${scenario.height}-${scenario.font.replaceAll(' ','-')}.png`});
 }
 assert.deepEqual(errors,[]);console.log('PASS menu containment and scrolling: 4 positions, 5 viewport/font/scale combinations, expanded categories, last item reachable and footer visible.');
}catch(e){console.log(JSON.stringify(await geometry(),null,2));await page.screenshot({path:'tests/artifacts/menu-containment-failure.png'});throw e}finally{await context.close();await browser.close()}
