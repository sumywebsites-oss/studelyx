const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{pathToFileURL}=require('node:url');
const {notificationOptions,notificationDecision,toastBounds}=require('../electron/notification-policy.cjs');
const {createNotificationPopup}=require('../electron/notification-popup.cjs');
function fixture(){
 const windows=[],handlers=new Map(),opened=[],sounds=[];let ready=true,options=notificationOptions(),guard={};
 class Window extends EventEmitter{
  static fromWebContents(contents){return windows.find(w=>w.webContents===contents)}
  constructor(opts){super();this.options=opts;this.webContents=new EventEmitter();this.webContents.mainFrame={url:''};this.webContents.send=(channel,value)=>{this.payload=value};this.webContents.setWindowOpenHandler=fn=>this.openHandler=fn;this.webContents.session={setPermissionRequestHandler:fn=>this.permissions=fn};windows.push(this)}
  setMenu(){}isDestroyed(){return !!this.destroyed}setBounds(bounds){this.bounds=bounds}setIgnoreMouseEvents(value){this.passive=value}showInactive(){this.visible=true}show(){throw Error('Focus stealing show()')}focus(){throw Error('Focus stealing focus()')}restore(){throw Error('Focus stealing restore()')}destroy(){this.destroyed=true;this.emit('closed')}loadFile(file){this.webContents.mainFrame.url=pathToFileURL(file).href;return Promise.resolve()}
 }
 const screen=new EventEmitter(),powerMonitor=new EventEmitter();const displays=[{id:1,label:'Primary',workArea:{x:0,y:0,width:1280,height:720}},{id:2,label:'Left',workArea:{x:-900,y:0,width:900,height:600}}];
 Object.assign(screen,{getAllDisplays:()=>displays,getPrimaryDisplay:()=>displays[0],getCursorScreenPoint:()=>({x:-200,y:100}),getDisplayNearestPoint:()=>displays[1]});
 const manager=createNotificationPopup({electron:{BrowserWindow:Window,screen,powerMonitor,ipcMain:{handle:(n,f)=>handlers.set(n,f),removeHandler:n=>handlers.delete(n)}},getOptions:()=>options,isReady:()=>ready,onOpen:r=>opened.push(r),onSound:()=>sounds.push(1),readState:async()=>typeof guard==='function'?guard():guard});
 const event=w=>({sender:w.webContents,senderFrame:w.webContents.mainFrame});
 return {manager,windows,opened,sounds,powerMonitor,screen,handlers,setReady:v=>{ready=v},setOptions:v=>{options=notificationOptions({...options,...v})},setGuard:v=>{guard=v},call:(w,a)=>handlers.get('studelyx:notice:action')(event(w),a),finish:()=>{manager.dispose();assert.equal(handlers.size,0);assert.equal(powerMonitor.listenerCount('lock-screen'),0);assert.equal(screen.listenerCount('display-removed'),0)}};
}
const notice={title:'Lesson',body:'Starts in five minutes',path:'/schedule',important:true,sound:true,language:'ru'};
test('safe defaults, strict normalization and screen bounds including negative origin',()=>{
 assert.equal(notificationOptions().style,'custom');assert.equal(notificationOptions().gameMode,'defer');
 assert.deepEqual(notificationOptions({maxCount:200,duration:0,display:'file:///x',gameMode:'invalid'}),{...notificationOptions(),maxCount:5,duration:3});
 for(const corner of ['top-left','top-right','bottom-left','bottom-right']){const area={x:-900,y:20,width:900,height:600};const {capacity}=toastBounds(area,corner,0,5);assert.equal(capacity,3);for(let i=0;i<capacity;i++){const b=toastBounds(area,corner,i,5).bounds;assert.ok(b.x>=area.x&&b.y>=area.y&&b.x+b.width<=area.x+area.width&&b.y+b.height<=area.y+area.height)}}
});
test('exclusive fullscreen and lock always suppress; windowed game policies never enable input or sound',()=>{
 const options=notificationOptions({gameMode:'silent',respectSystem:false});
 for(const state of [{locked:true},{exclusive:true}])assert.equal(notificationDecision(options,state,true).allow,false);
 assert.deepEqual(notificationDecision(options,{fullscreen:true},true),{allow:true,silent:true,clickThrough:true});
 assert.equal(notificationDecision(notificationOptions(),{unknown:true}).allow,false);
 assert.equal(notificationDecision(notificationOptions(),{systemBlocked:true}).allow,false);
 assert.equal(notificationDecision(notificationOptions({gameMode:'important'}),{fullscreen:true},false).allow,false);
 assert.equal(notificationDecision(notificationOptions({enabled:false}),{}).reason,'disabled');
});
test('nonactivating secure windows; close never opens, only explicit open routes',async()=>{
 const f=fixture();try{
  assert.equal((await f.manager.show(notice)).delivery,'custom');const win=f.windows[0];
  assert.equal(win.options.focusable,false);assert.equal(win.options.show,false);assert.equal(win.options.skipTaskbar,true);assert.equal(win.options.webPreferences.focusOnNavigation,false);assert.equal(win.options.webPreferences.sandbox,true);assert.equal(win.visible,true);assert.equal(f.opened.length,0);assert.equal(f.sounds.length,1);
  assert.deepEqual(win.openHandler(),{action:'deny'});f.call(win,'dismiss');assert.equal(win.destroyed,true);assert.equal(f.opened.length,0);
  await f.manager.show(notice);f.call(f.windows[1],'open');assert.deepEqual(f.opened,['/schedule']);
  assert.throws(()=>f.handlers.get('studelyx:notice:action')({sender:{},senderFrame:{}},'open'),/Untrusted/);
 }finally{f.finish()}
});
test('bounded stack, all corners, chosen monitor, expiry and sanitized theme',async()=>{
 const f=fixture();try{
  f.setOptions({display:'2',maxCount:5});f.manager.theme({accent:'#eecc00',text:'url(https://evil.test)',bg:'rgb(20, 30, 40)'});
  for(let i=0;i<7;i++)await f.manager.show(notice);
  const active=f.windows.filter(w=>!w.destroyed);assert.equal(active.length,3);
  for(const w of active){assert.ok(w.bounds.x<0);assert.ok(w.bounds.y>=0&&w.bounds.y+w.bounds.height<=600);assert.equal(w.payload.palette.accent,'#eecc00');assert.equal(w.payload.palette.text,undefined)}
  f.screen.emit('display-removed');assert.ok(f.windows.every(w=>w.destroyed));
  f.setOptions({duration:3});await f.manager.show(notice);await new Promise(r=>setTimeout(r,3100));assert.ok(f.windows.at(-1).destroyed);
 }finally{f.finish()}
});
test('game silent and important cards are click-through, deferred cards do not create windows',async()=>{
 const f=fixture();try{
  f.setGuard({fullscreen:true});assert.equal((await f.manager.show(notice)).reason,'deferred');assert.equal(f.windows.length,0);
  f.setOptions({gameMode:'silent'});await f.manager.show(notice);const w=f.windows[0];assert.equal(w.passive,true);assert.equal(f.sounds.length,0);f.call(w,'open');assert.equal(f.opened.length,0);
  f.setGuard({exclusive:true});assert.equal((await f.manager.show(notice)).reason,'deferred');
  f.setGuard({});f.setOptions({manualGameMode:true,gameMode:'important'});assert.equal((await f.manager.show({...notice,important:false})).reason,'deferred');
 }finally{f.finish()}
});
test('profile lock/suspend invalidates queued attempts and closes visible windows',async()=>{
 const f=fixture();try{
  await f.manager.show(notice);f.powerMonitor.emit('lock-screen');assert.ok(f.windows[0].destroyed);assert.equal((await f.manager.show(notice)).reason,'locked');
  f.powerMonitor.emit('unlock-screen');let resolve;f.setGuard(()=>new Promise(r=>{resolve=r}));const pending=f.manager.show(notice);await new Promise(r=>setImmediate(r));f.manager.clear();resolve({});assert.equal((await pending).reason,'locked');
  f.setGuard({});f.setReady(false);assert.equal((await f.manager.show(notice)).reason,'locked');
 }finally{f.finish()}
});
