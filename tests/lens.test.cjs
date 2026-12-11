const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{pathToFileURL}=require('node:url');
const {cropRect,searchUrl}=require('../electron/lens-policy.cjs');
const {createLensWindow}=require('../electron/lens-window.cjs');
const {localOcr,helperPath}=require('../electron/lens-ocr.cjs');
const {searchProviders}=require('../electron/search-providers.cjs');
function fixture(options={}) {
  const handlers=new Map(),windows=[],calls={captures:0,ocr:[],external:[],clipboard:[],crop:[],providers:[]};let scope='alice',savedProvider=options.searchProvider;
  class Image {
    constructor(width=2400,height=1600,cropped=false){this.width=width;this.height=height;this.cropped=cropped}
    isEmpty(){return false}getSize(){return {width:this.width,height:this.height}}toPNG(){return Buffer.from(this.cropped?'CROP':'FRAME')}
    toDataURL(){return 'data:image/png;base64,'+this.toPNG().toString('base64')}
    crop(rect){calls.crop.push(rect);return new Image(rect.width,rect.height,true)}resize({width}){return new Image(width,Math.round(this.height*width/this.width),this.cropped)}
  }
  class Window extends EventEmitter {
    constructor(config){super();this.config=config;this.dead=false;this.webContents=new EventEmitter();this.webContents.mainFrame={url:''};this.webContents.session={setPermissionRequestHandler:fn=>this.permission=fn};this.webContents.setWindowOpenHandler=fn=>this.openHandler=fn;this.webContents.send=(_c,state)=>this.last=state;windows.push(this)}
    setMenu(){}setResizable(){}setBounds(bounds){this.bounds=bounds}isDestroyed(){return this.dead}show(){}focus(){}hide(){}destroy(){this.dead=true;this.emit('closed')}async loadFile(file){this.webContents.mainFrame.url=pathToFileURL(file).href}
  }
  const display={id:22,label:'DPI test',bounds:{x:-1200,y:0,width:1200,height:800},workArea:{x:-1200,y:0,width:1200,height:760},scaleFactor:2};
  const electron={BrowserWindow:Window,screen:{getAllDisplays:()=>[display],getDisplayNearestPoint:()=>display,getCursorScreenPoint:()=>({x:0,y:0})},desktopCapturer:{getSources:async()=>{calls.captures++;return options.capture?options.capture():[{display_id:'77',thumbnail:new Image(20,20)},{display_id:'22',thumbnail:new Image()}]}},nativeImage:{createFromBuffer:()=>new Image()},ipcMain:{handle:(id,fn)=>handlers.set(id,fn),removeHandler:id=>handlers.delete(id)},clipboard:{writeText:text=>calls.clipboard.push(text),writeImage:image=>calls.clipboard.push(image.toPNG().toString())},shell:{openExternal:async url=>calls.external.push(url)}};
  electron.dialog={showOpenDialog:async(_win,config)=>{assert.ok(config.properties.includes('dontAddToRecent'));return options.dialog?options.dialog():{canceled:false,filePaths:['selected-by-dialog.png']}}};
  const lens=createLensWindow({electron,getState:()=>({profileReady:!!scope,language:'ru',lensSearchProvider:savedProvider}),saveSearchProvider:id=>{if(options.failSave)throw Error('disk failure');savedProvider=id;calls.providers.push(id)},getScope:()=>scope,platform:'win32',pause:async()=>{},readImage:options.readImage|| (async file=>{assert.equal(file,'selected-by-dialog.png');return Buffer.from('test-image')}),recognize:async(request,ctx)=>{calls.ocr.push(request);return options.ocr?options.ocr(request,ctx):request.action==='languages'?{ok:true,languages:[{tag:'ru',name:'Русский'}]}:{ok:true,text:'Площадь круга',language:'ru'}}});
  const event=()=>({sender:windows.at(-1).webContents,senderFrame:windows.at(-1).webContents.mainFrame});
  const call=(name,value,e=event())=>handlers.get('studelyx:lens:'+name)(e,value);
  return {lens,calls,windows,handlers,call,setScope:value=>{scope=value},async preview(){await lens.show();await call('capture','22');call('select',{x:.25,y:.25,width:.5,height:.25})}};
}
test('normalized selections use actual pixels across DPI and reject invalid/tiny regions',()=>{
  assert.deepEqual(cropRect({x:.25,y:.25,width:.5,height:.25},{width:2400,height:1600}),{x:600,y:400,width:1200,height:400});
  for(const rect of [null,{}, {x:NaN,y:0,width:1,height:1},{x:-.1,y:0,width:1,height:1},{x:0,y:0,width:2,height:1},{x:0,y:0,width:.001,height:1}])assert.throws(()=>cropRect(rect,{width:2400,height:1600}));
});
test('visual search copies only the current preview and opens a fixed empty provider page',async()=>{
  const f=fixture();
  await f.lens.show();
  await assert.rejects(f.call('visual-search',0));
  await f.preview();
  const revision=f.call('state').contentRevision;
  await assert.rejects(f.call('visual-search',revision-1));
  assert.deepEqual(f.calls.clipboard,[]);
  await f.call('visual-search',revision);
  assert.deepEqual(f.calls.clipboard,['CROP']);
  assert.deepEqual(f.calls.external,['https://www.bing.com/visualsearch']);
  assert.throws(()=>f.call('visual-provider','https://example.org/'));
  f.call('visual-provider','tineye');
  await assert.rejects(f.call('visual-search',{revision,provider:'bing'}));
  await f.call('visual-search',{revision,provider:'tineye'});
  assert.deepEqual(f.calls.external,['https://www.bing.com/visualsearch','https://tineye.com/']);
  assert.equal(f.call('state').searchProvider,'google');
  f.lens.dispose();
});
test('search requires per-request confirmation, bounds text and uses only fixed provider URLs',()=>{
  assert.equal(searchUrl('x & private=1',true),'https://www.google.com/search?q=x%20%26%20private%3D1');
  for(const [text,consent]of [['secret',false],['',true],['a'.repeat(1501),true],[{},true]])assert.throws(()=>searchUrl(text,consent));
  const query='Площа & x=1 # https://example.test/ !g',params={wikipedia:'search',startpage:'query',yahoo:'p'},expected={wikipedia:'https://en.wikipedia.org/w/index.php',ecosia:'https://www.ecosia.org/search',qwant:'https://www.qwant.com/',startpage:'https://www.startpage.com/sp/search',yahoo:'https://search.yahoo.com/search',google:'https://www.google.com/search',bing:'https://www.bing.com/search',duckduckgo:'https://duckduckgo.com/',brave:'https://search.brave.com/search'};
  for(const {id}of searchProviders()){const url=new URL(searchUrl(query,true,id));assert.equal(url.origin+url.pathname,expected[id]);assert.equal(url.searchParams.get(params[id]||'q'),query);assert.deepEqual([...url.searchParams.keys()],[params[id]||'q']);assert.throws(()=>searchUrl(query,false,id))}
  for(const id of ['__proto__','constructor','https://evil.test/?q=', 'javascript:alert(1)', '',null,{},['google']])assert.throws(()=>searchUrl('query',true,id));
});
test('opening never captures; only crop enters OCR/clipboard, text only enters explicit search',async()=>{
  const f=fixture();try{
    await f.lens.show();assert.equal(f.calls.captures,0);assert.deepEqual(f.calls.ocr,[{action:'languages'}]);
    await f.call('capture','22');assert.equal(f.call('state').phase,'selecting');assert.equal(f.windows[0].bounds.x,-1200);
    f.call('select',{x:.25,y:.25,width:.5,height:.25});assert.equal(f.call('state').image,'data:image/png;base64,Q1JPUA==');
    assert.equal(f.calls.ocr.length,1);assert.equal(f.calls.external.length,0);await f.call('ocr','ru');
    assert.equal(Buffer.from(f.calls.ocr.at(-1).image,'base64').toString(),'CROP');assert.equal(f.call('state').text,'Площадь круга');
    f.call('copy-image');assert.deepEqual(f.calls.clipboard,['CROP']);
    await assert.rejects(f.call('search',{text:'test',confirmed:false,provider:'google'}));await f.call('search',{text:'Площадь круга',confirmed:true,provider:'google'});assert.equal(f.calls.external.length,1);
    f.call('clear');assert.equal(f.call('state').image,'');assert.equal(f.call('state').text,'');assert.equal(f.call('state').ocrReady,true);
  }finally{f.lens.dispose();assert.equal(f.handlers.size,0)}
});
test('untrusted senders/subframes and invalid display cannot capture',async()=>{
  const f=fixture();try{await f.lens.show();assert.throws(()=>f.call('state',null,{sender:{},senderFrame:{}}));const win=f.windows[0];assert.throws(()=>f.call('state',null,{sender:win.webContents,senderFrame:{url:win.webContents.mainFrame.url}}));await assert.rejects(f.call('capture','unknown'));assert.equal(f.calls.captures,0);assert.equal(win.config.webPreferences.sandbox,true);assert.equal(win.config.webPreferences.nodeIntegration,false);assert.equal(win.openHandler().action,'deny')}finally{f.lens.dispose()}
});
test('lock/profile switch closes Lens and discards pending capture',async()=>{
  let finish;const f=fixture({capture:()=>new Promise(r=>finish=r)});try{await f.lens.show();const pending=f.call('capture','22');await new Promise(r=>setImmediate(r));f.setScope('bob');f.lens.sync();finish([]);await pending;assert.equal(f.windows[0].dead,true);await f.lens.show();assert.equal(f.call('state').image,'');assert.equal(f.call('state').text,'');f.setScope('');f.lens.sync();assert.equal(await f.lens.show(),false);assert.equal(f.calls.external.length,0)}finally{f.lens.dispose()}
});
test('close aborts pending OCR and never resurrects a result',async()=>{
  let finish,signal;const f=fixture({ocr:(r,c)=>r.action==='languages'?{ok:true,languages:[{tag:'ru',name:'Russian'}]}:new Promise(resolve=>{finish=resolve;signal=c.signal})});try{await f.preview();const pending=f.call('ocr','ru');f.call('close');assert.equal(signal.aborted,true);finish({ok:true,text:'stale private text'});await pending;await f.lens.show();assert.equal(f.call('state').text,'');assert.equal(f.call('state').image,'')}finally{f.lens.dispose()}
});
test('missing OCR languages and capture failure remain recoverable without network',async()=>{
  const f=fixture({ocr:()=>({ok:false,error:'ocr-unavailable'}),capture:async()=>[]});try{await f.lens.show();assert.equal(f.call('state').ocrReady,false);await f.call('capture','22');assert.equal(f.call('state').phase,'welcome');assert.equal(f.call('state').error,'capture-failed');assert.deepEqual(f.calls.external,[])}finally{f.lens.dispose()}
});
test('local OCR adapter fails closed on unsupported OS or cancellation',async()=>{
  assert.equal((await localOcr({action:'languages'},{platform:'linux'})).ok,false);const c=new AbortController();c.abort();assert.equal((await localOcr({action:'languages'},{signal:c.signal})).error,'cancelled');
});
test('packaged helper is passed to PowerShell outside ASAR, development remains unchanged',()=>{
  assert.match(helperPath('C:/Program Files/Studelyx/resources/app.asar/electron'),/app\.asar\.unpacked[\\/]electron[\\/]native[\\/]LensOcr\.ps1$/);
  assert.doesNotMatch(helperPath('E:/project/Study8/electron'),/asar/);
  assert.doesNotMatch(helperPath('C:/a/app.asar.unpacked/electron'),/unpacked\.unpacked/);
});
test('file import never captures or sends an image, only trusts the native picker, clears old text',async()=>{
 const f=fixture();try{await f.preview();await f.call('ocr','ru');const before=f.call('state').contentRevision;await f.call('open-file',{path:'arbitrary-path-from-renderer'});const state=f.call('state');assert.equal(state.phase,'preview');assert.equal(state.text,'');assert.ok(state.contentRevision>before);assert.equal(f.calls.captures,1);assert.equal(f.calls.external.length,0);assert.equal(f.calls.ocr.length,2)}finally{f.lens.dispose()}
});
test('cancelled/failed imports preserve the previous image, text and content revision',async()=>{
 for(const options of [{dialog:async()=>({canceled:true,filePaths:[]})},{readImage:async()=>{throw Error('image-too-large')}}]){
  const f=fixture(options);try{await f.preview();await f.call('ocr','ru');const before=f.call('state');await f.call('open-file');const after=f.call('state');for(const key of ['image','text','contentRevision'])assert.equal(after[key],before[key]);assert.equal(after.phase,'preview')}finally{f.lens.dispose()}
 }
});
test('file picker/result cannot leak into another profile or a cleared session',async()=>{
 let finish,reads=0;const f=fixture({dialog:()=>new Promise(r=>finish=r),readImage:async()=>{reads++;return Buffer.from('x')}});
 try{await f.lens.show();const pending=f.call('open-file');f.setScope('bob');f.lens.sync();finish({canceled:false,filePaths:['old.png']});await pending;assert.equal(reads,0);await f.lens.show();assert.equal(f.call('state').image,'')}finally{f.lens.dispose()}
});
test('refining uses only the existing crop and cancel preserves it; confirmation invalidates old text',async()=>{
 const f=fixture();try{await f.preview();await f.call('ocr','ru');const before=f.call('state');f.call('recrop');assert.equal(f.call('state').phase,'cropping');assert.equal(f.call('state').image,before.image);f.call('cancel-selection');assert.equal(f.call('state').text,before.text);assert.equal(f.call('state').contentRevision,before.contentRevision);f.call('recrop');f.call('select',{x:0,y:0,width:.5,height:1});assert.equal(f.call('state').text,'');assert.ok(f.call('state').contentRevision>before.contentRevision);assert.equal(f.calls.captures,1);await f.call('capture','22');f.call('cancel-selection');assert.equal(f.call('state').phase,'welcome');assert.equal(f.call('state').image,'')}finally{f.lens.dispose()}
});
test('clearing while an image is being read discards the late result',async()=>{
 let finish;const f=fixture({readImage:()=>new Promise(resolve=>finish=resolve)});
 try{await f.lens.show();const pending=f.call('open-file');await new Promise(resolve=>setImmediate(resolve));assert.equal(f.call('state').phase,'importing');f.call('clear');finish(Buffer.from('late'));await pending;assert.equal(f.call('state').phase,'welcome');assert.equal(f.call('state').image,'');assert.equal(f.call('state').text,'')}finally{f.lens.dispose()}
});
test('provider selection persists only its ID and rejects mismatched or untrusted search requests',async()=>{
 const f=fixture();try{
  await f.preview();assert.deepEqual(f.call('state').searchProviders,searchProviders('ru'));
  for(const {id,host}of searchProviders('ru')){
   f.call('provider',id);assert.equal(f.call('state').searchProvider,id);const count=f.calls.external.length;
   await assert.rejects(f.call('search',{text:'text',confirmed:false,provider:id}));assert.equal(f.calls.external.length,count);
   await f.call('search',{text:'text',confirmed:true,provider:id});assert.equal(new URL(f.calls.external.at(-1)).hostname,host);
  }
  await assert.rejects(f.call('search',{text:'old consent',confirmed:true,provider:'google'}));
  assert.throws(()=>f.call('provider','https://evil.test/'));assert.throws(()=>f.call('provider','bing',{sender:{},senderFrame:{}}));
  assert.deepEqual(f.calls.providers,searchProviders().map(item=>item.id));f.call('clear');assert.equal(f.call('state').searchProvider,'brave');f.call('close');await f.lens.show();assert.equal(f.call('state').searchProvider,'brave');assert.equal(f.call('state').text,'');assert.equal(f.call('state').image,'');
 }finally{f.lens.dispose()}
});
test('invalid saved provider falls back safely and save failures keep the prior provider',async()=>{
 const f=fixture({searchProvider:'https://evil.test/',failSave:true});try{await f.preview();assert.equal(f.call('state').searchProvider,'google');assert.throws(()=>f.call('provider','bing'),/search-provider-save-failed/);assert.equal(f.call('state').searchProvider,'google');assert.deepEqual(f.calls.external,[])}finally{f.lens.dispose()}
});
