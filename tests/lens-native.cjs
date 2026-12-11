// Real Electron/preload/nativeImage + real local OCR. All windows stay hidden.
// Capture, clipboard and external browser are replaced: no user screen/data is read.
const electron=require('electron'),{app,BrowserWindow,nativeImage}=electron;
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createLensWindow}=require('../electron/lens-window.cjs');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'studelyx-lens-qa-')));
let lens,window;let scope='test-profile',captures=0,fixtureFile='lens-ocr-en-US.png';const browserCalls=[],clipboardCalls=[];
let cancelSave=false;
const savedPng=path.join(app.getPath('userData'),'circle.png');
const timeout=setTimeout(()=>{console.error('Native Lens test timed out');app.exit(1)},45000);
class HiddenWindow extends BrowserWindow {constructor(options){super({...options,show:false});window=this}show(){}focus(){}}
app.whenReady().then(async()=>{
 try{
  const screenshot=nativeImage.createFromPath(path.resolve('tests/artifacts/lens-ocr-en-US.png'));assert.equal(screenshot.isEmpty(),false,'Run lens-browser.mjs to generate the synthetic fixture first');
  lens=createLensWindow({electron:{...electron,BrowserWindow:HiddenWindow,dialog:{showSaveDialog:async()=>({canceled:cancelSave,filePath:savedPng}),showOpenDialog:async()=>({canceled:false,filePaths:[path.resolve('tests/artifacts',fixtureFile)]})},desktopCapturer:{getSources:async()=>{captures++;return [{display_id:'100',thumbnail:screenshot}]}},screen:{getAllDisplays:()=>[{id:100,label:'Synthetic test',bounds:{x:0,y:0,width:1000,height:400},workArea:{x:0,y:0,width:1000,height:720},scaleFactor:1}],getDisplayNearestPoint:()=>({workArea:{x:0,y:0,width:1000,height:720}}),getCursorScreenPoint:()=>({x:0,y:0})},clipboard:{writeText:t=>clipboardCalls.push(t),writeImage:i=>clipboardCalls.push(i.getSize())},shell:{openExternal:async url=>browserCalls.push(url)}},getState:()=>({profileReady:!!scope,language:'en'}),getScope:()=>scope,pause:async()=>{}});
  assert.equal(await lens.show(),true);assert.equal(window.isVisible(),false);assert.equal(captures,0);
  const run=code=>window.webContents.executeJavaScript(code);
  assert.equal(await run('typeof window.lens.capture'),'function');assert.equal(await run('typeof require'),'undefined');
  await run('window.lens.capture("100")');assert.equal(captures,1);assert.equal((await run('window.lens.state()')).phase,'selecting');
  await run('window.lens.select({x:0,y:0,width:.95,height:.8})');const state=await run('window.lens.state()');assert.equal(state.phase,'preview');
  const cropped=nativeImage.createFromDataURL(state.image);assert.ok(cropped.getSize().width<screenshot.getSize().width);
  assert.ok(state.languages.some(l=>l.tag==='en-US'),'English OCR is installed for this smoke test');
  await run('window.lens.recognize("en-US")');assert.match((await run('window.lens.state()')).text,/STUDELYX/);
  await run('window.lens.copyImage()');assert.deepEqual(clipboardCalls,[cropped.getSize()]);
  await assert.rejects(run('window.lens.search({text:"algebra",confirmed:false,provider:"google"})'));assert.equal(browserCalls.length,0);
  await run('window.lens.search({text:"algebra",confirmed:true,provider:"google"})');assert.deepEqual(browserCalls,['https://www.google.com/search?q=algebra']);
  await run('window.lens.setSearchProvider("duckduckgo")');assert.equal((await run('window.lens.state()')).searchProvider,'duckduckgo');await run('window.lens.search({text:"algebra",confirmed:true,provider:"duckduckgo"})');assert.equal(browserCalls.at(-1),'https://duckduckgo.com/?q=algebra');
  await run('window.lens.openFile()');const imported=await run('window.lens.state()');assert.equal(imported.phase,'preview');assert.equal(imported.text,'');assert.equal(captures,1);assert.deepEqual(nativeImage.createFromDataURL(imported.image).getSize(),screenshot.getSize());
  await run('window.lens.recrop()');assert.equal((await run('window.lens.state()')).phase,'cropping');await run('window.lens.cancelSelection()');assert.equal((await run('window.lens.state()')).image,imported.image);
  await run('window.lens.recrop()');await run('window.lens.select({x:0,y:0,width:.5,height:1})');assert.equal(nativeImage.createFromDataURL((await run('window.lens.state()')).image).getSize().width,Math.round(screenshot.getSize().width/2));assert.equal(captures,1);
  const fragment=await run('window.lens.state()');
  await run('document.getElementById("visual-search").click()');
  await new Promise((resolve,reject)=>{const end=Date.now()+5000;function check(){if(browserCalls.at(-1)==='https://www.bing.com/visualsearch')resolve();else if(Date.now()>end)reject(Error('visual-search button'));else setTimeout(check,25)}check()});
  assert.deepEqual(clipboardCalls.at(-1),nativeImage.createFromDataURL(fragment.image).getSize());
  fixtureFile='lens-ocr-en-US.jpg';await run('window.lens.openFile()');assert.deepEqual(nativeImage.createFromDataURL((await run('window.lens.state()')).image).getSize(),screenshot.getSize());assert.equal(captures,1);
  await run('window.lens.recrop()');
  const polygon=[{x:.1,y:.1},{x:.8,y:.35},{x:.1,y:.9}];
  await assert.rejects(run('window.lens.select({kind:"outline",points:[{x:0,y:0},{x:.5,y:.5},{x:1,y:1}]})'));
  assert.equal((await run('window.lens.state()')).phase,'cropping');
  await run('window.lens.select('+JSON.stringify({kind:'outline',points:polygon})+')');
  const masked=await run('window.lens.state()');
  await run('window.lens.setVisualProvider("google")');
  const google='window.lens.visualSearch('+JSON.stringify({revision:masked.contentRevision,provider:'google'})+')';
  cancelSave=true;await run(google);assert.equal(fs.existsSync(savedPng),false);
  assert.equal(browserCalls.at(-1),'https://www.bing.com/visualsearch');
  cancelSave=false;await run(google);assert.equal(browserCalls.at(-1),'https://images.google.com/');
  assert.deepEqual(fs.readFileSync(savedPng),nativeImage.createFromDataURL(masked.image).toPNG());
  // A solid source makes any unmasked corner or accidentally removed interior visible.
  const {cropOutline}=require('../electron/lens-outline.cjs');
  const solid=nativeImage.createFromBitmap(Buffer.alloc(40*40*4,85),{width:40,height:40});
  const result=cropOutline(solid,[{x:.25,y:.25},{x:.75,y:.25},{x:.25,y:.75}],nativeImage);
  assert.deepEqual(result.getSize(),{width:20,height:20});
  const pixels=result.toBitmap(),original=solid.toBitmap();
  for(let y=0;y<20;y++)for(let x=0;x<20;x++){
    const off=4*(y*20+x);
    assert.deepEqual(pixels.subarray(off,off+4),x+y<19?original.subarray(0,4):Buffer.alloc(4,255));
  }
  scope='other-test-profile';lens.sync();assert.equal(window.isDestroyed(),true);
  console.log('PASS real hidden Electron window, sandbox/preload IPC, native bitmap crop, local image decoding, recrop/cancel, local Windows OCR, explicit-only mocked search, profile cleanup. No real desktop capture, clipboard write or external browser.');
 }catch(error){console.error(error);process.exitCode=1}
 finally{clearTimeout(timeout);lens?.dispose();app.exit(process.exitCode||0)}
});
