const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{pathToFileURL}=require('node:url');
const {createTrayPopup}=require('../electron/tray-popup.cjs');
test('overlay IPC is window-bound, provider-aware, explicit and disabled while locked',async()=>{
 const windows=[],handlers=new Map(),opened=[],restored=[];let ready=true;
 class View{
  constructor(){
   const contents=this.webContents=new EventEmitter();contents.session=Object.assign(new EventEmitter(),{setPermissionCheckHandler(){},setPermissionRequestHandler(){}});
   contents.navigationHistory={canGoBack:()=>false};contents.setWindowOpenHandler=()=>{};contents.getURL=()=>opened.at(-1)||'';
   contents.isDestroyed=()=>false;contents.close=()=>{};contents.loadURL=async url=>{opened.push(url);contents.emit('did-finish-load')};
  }
  setVisible(){}setBounds(){}
 }
 class Window extends EventEmitter{
  constructor(options){super();this.options=options;this.contentView={addChildView(){},removeChildView(){}};this.webContents=new EventEmitter();this.webContents.mainFrame={url:''};this.webContents.focus=()=>{};this.webContents.send=()=>{};this.webContents.setWindowOpenHandler=fn=>this.windowOpen=fn;this.webContents.session={setPermissionRequestHandler:fn=>this.permissions=fn,setPermissionCheckHandler:fn=>this.checkPermission=fn};windows.push(this)}
  setMenu(){}isDestroyed(){return false}isVisible(){return false}setBounds(bounds){this.bounds=bounds}show(){}focus(){}hide(){}destroy(){this.emit('closed')}loadFile(file){this.webContents.mainFrame.url=pathToFileURL(file).href;return Promise.resolve()}
 }
 const popup=createTrayPopup({electron:{BrowserWindow:Window,WebContentsView:View,screen:{getCursorScreenPoint:()=>({x:0,y:0}),getDisplayNearestPoint:()=>({bounds:{x:-1000,y:0,width:1000,height:900},workArea:{x:-1000,y:0,width:1000,height:800}})},ipcMain:{handle:(name,fn)=>handlers.set(name,fn),removeHandler:name=>handlers.delete(name)},shell:{openExternal:async url=>opened.push(url)}},focus:{capture:async()=>['42','91'],restore:async(_win,target)=>restored.push(target)},getTray:()=>undefined,getState:()=>({profileReady:ready}),act:()=>{},fallbackMenu:()=>{},log:()=>{}});
 const event=win=>({sender:win.webContents,senderFrame:win.webContents.mainFrame});
 await popup.show();await popup.showOverlay();assert.equal(windows.length,2);assert.deepEqual(windows[1].bounds,{x:-1000,y:0,width:1000,height:900});assert.ok(windows[1].options.transparent);assert.equal(windows[1].options.alwaysOnTop,true);assert.equal(windows[1].options.webPreferences.nodeIntegration,false);assert.equal(windows[1].options.webPreferences.sandbox,true);
 const voice=handlers.get('studelyx:tray:voice'),overlay=windows[1];
 const request=(win,types)=>new Promise(ok=>win.permissions(win.webContents,'media',ok,{isMainFrame:true,mediaTypes:types}));
 assert.equal(await request(overlay,['audio']),false);
 overlay.isVisible=()=>true;overlay.isFocused=()=>true;
 await voice(event(overlay),'begin');
 assert.equal(await request(overlay,['audio']),true);
 assert.equal(await request(overlay,['audio','video']),false);
 assert.equal(await request(windows[0],['audio']),false);
 assert.equal(overlay.checkPermission(overlay.webContents,'media','file://',{mediaType:'video'}),false);
 await assert.rejects(voice(event(overlay),'transcribe',new ArrayBuffer(3)),/invalid-audio/);
 await voice(event(overlay),'begin');await voice(event(overlay),'cancel');
 assert.equal(await request(overlay,['audio']),false);
 await assert.rejects(voice(event(overlay),'transcribe',new ArrayBuffer(8192)),/inactive-microphone/);
 const search=handlers.get('studelyx:tray:search');await assert.rejects(search(event(windows[0]),'query'));await assert.rejects(search({sender:{},senderFrame:{}},'query'));await assert.rejects(search({...event(windows[1]),senderFrame:{url:windows[1].webContents.mainFrame.url}},'query'));
 await search(event(windows[1]),'x & private=1');assert.deepEqual(opened,['https://www.google.com/search?q=x%20%26%20private%3D1']);await search(event(windows[1]),'t','duckduckgo');assert.equal(opened[1],'https://duckduckgo.com/?q=t');await assert.rejects(search(event(windows[1]),'q','file'));await handlers.get('studelyx:tray:action')(event(windows[1]),'dismiss');assert.deepEqual(restored,[['42','91']]);ready=false;await assert.rejects(search(event(windows[1]),'do not send'));assert.equal(opened.length,2);
 popup.dispose();assert.equal(handlers.size,0);
});
