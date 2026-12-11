const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {createHash}=require('node:crypto');
const {buildSearchUrl,searchProviders}=require('./search-providers.cjs');
const {dictate,openWindowsDictation}=require('./overlay-voice.cjs');
const {createOverlayBrowser}=require('./overlay-browser.cjs');
const overlayFocus=require('./overlay-focus.cjs');
const items = require('./tray-menu.json');
const {createLensWindow}=require('./lens-window.cjs');
function createTrayPopup({electron,getTray,getState,getScope=()=>getState().profileReady?'active':'',saveSearchProvider,saveVisualProvider,act,fallbackMenu,log,focus=overlayFocus}) {
 const {BrowserWindow,screen,ipcMain,shell}=electron;
 if(!BrowserWindow||!screen)return {supported:false,lensSupported:false,show(){},showOverlay(){},async showLens(){return false},update(){},dispose(){},theme(){}};
 const windows=new Map(),loading=new Map();let palette={}, overlayScope='', overlayData=null, browser=null, voice=null, reduced=false;
 const lens=createLensWindow({electron,getState,getScope,saveSearchProvider,saveVisualProvider,hideForCapture:()=>{for(const win of windows.values())if(!win.isDestroyed())win.hide()}});
 let overlayDisplayId,returnWindow=null,opening=0;
 function fitOverlay(){
   const win=windows.get('overlay');
   if(!win||win.isDestroyed()||!win.isVisible())return;
   const display=screen.getAllDisplays().find(item=>item.id===overlayDisplayId)??screen.getDisplayMatching(win.getBounds());
   overlayDisplayId=display.id;
   win.setBounds(display.bounds);
 }
 const metricsChanged=(_event,display)=>{if(display.id===overlayDisplayId)fitOverlay()};
 screen.on?.('display-metrics-changed',metricsChanged);
 screen.on?.('display-removed',fitOverlay);
 let micWindow=null;
 function stopVoice(){micWindow=null;voice?.abort()}
 let screenLocked=false;
 const lock=()=>{screenLocked=true;opening++;returnWindow=null;stopVoice();windows.get('overlay')?.destroy()};
 const unlock=()=>{screenLocked=false};
 for(const event of ['lock-screen','suspend'])electron.powerMonitor?.on(event,lock);
 for(const event of ['unlock-screen','resume'])electron.powerMonitor?.on(event,unlock);
 const url=pathToFileURL(path.join(__dirname,'tray.html')).href;
 const overlayUrl=pathToFileURL(path.join(__dirname,'overlay.html')).href;
 const payload=mode=>({...getState(),palette,items,lensSupported:lens.supported,overlay:mode==='overlay',...(mode==='overlay'?{overlayData,providers:searchProviders(getState().language),reduced}: {})});
 function update(){lens.sync();
   if(windows.has('overlay') && (!getScope()||getScope()!==overlayScope)){
     stopVoice();windows.get('overlay').destroy();
   }
   for(const [mode,win]of windows)if(!win.isDestroyed())win.webContents.send('studelyx:tray:state',payload(mode))}
 function trusted(event){
  const entry=[...windows].find(([,win])=>event.sender===win.webContents);
  if(!entry||event.senderFrame!==entry[1].webContents.mainFrame||event.senderFrame.url!==(entry[0]==='overlay'?overlayUrl:url))throw Error('Untrusted tray request');
  if(entry[0]==='overlay' && (!getScope() || getScope()!==overlayScope))throw Error('inactive-overlay');
  return entry;
 }
 ipcMain.handle('studelyx:tray:state',event=>payload(trusted(event)[0]));
 ipcMain.handle('studelyx:tray:search',async(event,query,provider,rect)=>{
  const [mode,win]=trusted(event);if(mode!=='overlay'||!getState().profileReady)throw Error('Open your profile first');
  if(typeof query!=='string'||!query.trim()||query.length>1500)throw Error('Invalid search');
  const url=buildSearchUrl(query,provider,getState().language);
  if(!browser||browser.closed)browser=createOverlayBrowser(electron,win,overlayScope);
  browser.bounds(rect);browser.navigate(url);
 });
 ipcMain.handle('studelyx:tray:browser',(event,action,rect)=>{
  if(trusted(event)[0]!=='overlay'||!browser||browser.closed)return;
  if(action==='bounds')browser.bounds(rect);
  if(action==='close')browser.close();
  if(action==='back')browser.back();
  if(action==='retry')browser.retry();
 });
 ipcMain.handle('studelyx:tray:voice',async(event,method,audio)=>{
   const [mode,win]=trusted(event);
   if(mode!=='overlay')throw Error('inactive-overlay');
   if(method==='cancel'){stopVoice();return}
   if(screenLocked||!win.isVisible()||!win.isFocused())throw Error('inactive-overlay');
   if(method==='windows')return openWindowsDictation(win);
   if(method==='begin'){stopVoice();micWindow=win;return}
   if(method!=='transcribe'||micWindow!==win)throw Error('inactive-microphone');
   micWindow=null;
   const controller=new AbortController();voice=controller;
   try{return await dictate(audio,controller.signal)}finally{if(voice===controller)voice=null}
 });
 ipcMain.handle('studelyx:tray:action',async(event,id)=>{
  const [mode,win]=trusted(event);
  if(id==='dismiss'){
    if(mode==='overlay'){
      const generation=opening;
      await focus.restore(win,returnWindow);
      if(win.isDestroyed()||generation!==opening)return;
      if(win.isFocused?.())win.blur?.();
      returnWindow=null;
    }
    win.hide();return;
  }
  if(mode==='overlay'){
    if(!getScope() || !getState().profileReady)throw Error('inactive-overlay');
    if(id==='lens'){win.hide();const opened=await lens.show();if(!opened&&!win.isDestroyed())win.show();return opened}
    if(id==='join'){
      const lesson=getState().lesson;
      if(!lesson || Date.now()-lesson.updatedAt>=120000 || lesson.start!==overlayData?.lessonStart || lesson.end<=Date.now())throw Error('stale-lesson');
      const target=new URL(overlayData.joinUrl);
      if(!['https:','http:'].includes(target.protocol)||target.username||target.password)throw Error('invalid-link');
      await shell.openExternal(target.href);win.hide();return;
    }
  }
  if(!items.some(item=>item.id===id))throw Error('Unknown tray action');
  act(id);if(mode==='tray'&&!['mute','startup','sync'].includes(id))win.hide();update();
 });
 async function showMode(mode){
  try{
   const overlay=mode==='overlay';
   if(overlay&&(screenLocked||!getScope()))return false;
   let win=windows.get(mode);
   if(overlay&&(!win||win.isDestroyed()||!win.isVisible())){
     const generation=++opening,scope=getScope();
     const previous=await focus.capture();
     if(generation!==opening||screenLocked||scope!==getScope())return false;
     returnWindow=previous;
   }
   if(!win||win.isDestroyed()){
    if(overlay)overlayScope=getScope();
    win=new BrowserWindow({transparent:overlay,width:mode==='overlay'?380:348,height:mode==='overlay'?420:620,frame:false,show:false,resizable:false,minWidth:300,minHeight:340,maximizable:false,minimizable:false,skipTaskbar:true,alwaysOnTop:true,backgroundColor:overlay?'#00000000':'#161e29',title:mode==='overlay'?'Studelyx · Overlay':'Studelyx · Tray',webPreferences:{preload:path.join(__dirname,'tray-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,partition:overlay?'persist:studelyx-overlay-'+createHash('sha256').update(overlayScope).digest('hex'):'studelyx-tray'}});
    windows.set(mode,win);win.setMenu(null);win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.on('will-attach-webview',e=>e.preventDefault());const session=win.webContents.session;
    const canRecord=(contents,permission,details)=>overlay&&micWindow===win&&!screenLocked&&getScope()===overlayScope
      &&contents===win.webContents&&contents.mainFrame.url===overlayUrl&&win.isVisible()&&win.isFocused()
      &&permission==='media'&&details?.isMainFrame!==false;
    session.setPermissionRequestHandler((contents,permission,reply,details)=>{
      reply(!!(canRecord(contents,permission,details)&&details.mediaTypes?.length===1&&details.mediaTypes[0]==='audio'));
    });
    session.setPermissionCheckHandler?.((contents,permission,_origin,details)=>!!(canRecord(contents,permission,details)&&details.mediaType==='audio'));
    if(overlay){const stop=()=>{stopVoice();browser?.close()};win.on('hide',()=>{stop();if(!win.isDestroyed())win.webContents.send('studelyx:overlay:hidden')});win.on('closed',stop);win.setAlwaysOnTop?.(true,'screen-saver')}
    if(mode==='tray')win.on('blur',()=>win?.hide());
    win.on('closed',()=>{windows.delete(mode);loading.delete(mode)});loading.set(mode,win.loadFile(path.join(__dirname,overlay?'overlay.html':'tray.html')));
   }
   await loading.get(mode);if(win.isDestroyed())return;
   const anchor=getTray()?.getBounds()??{...screen.getCursorScreenPoint(),width:0,height:0},area=screen.getDisplayNearestPoint({x:anchor.x,y:anchor.y}).workArea;
   const width=Math.min(mode==='overlay'?380:348,area.width),height=Math.min(mode==='overlay'?420:620,area.height),clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
   if(overlay){
     const display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
     overlayDisplayId=display.id;win.setBounds(display.bounds||display.workArea);
   }else win.setBounds({width,height,x:clamp(anchor.x+anchor.width-width,area.x,area.x+area.width-width),y:clamp(mode==='overlay'?area.y+20:anchor.y>area.y+area.height/2?anchor.y-height-8:anchor.y+anchor.height+8,area.y,area.y+area.height-height)});
   update();if(win.isDestroyed())return false;win.show();win.focus();if(overlay)win.webContents.send('studelyx:overlay:shown');return true;
  }catch(error){log('Custom tray unavailable',error.message);if(mode==='tray')getTray()?.popUpContextMenu(fallbackMenu())}
 }
 return {supported:true,lensSupported:lens.supported,show:()=>showMode('tray'),showOverlay:()=>showMode('overlay'),showLens:()=>lens.show(),update,
  overlayData(value){overlayData=value;update()},
  theme(input){reduced=input?.reducedMotion==='true';palette={};for(const key of ['bg','surface','text','muted','accent','line']){const value=input?.[key];if(typeof value==='string'&&value.length<150&&/^(#[0-9a-f]{3,8}|rgba?\([\d.,%\s]+\)|color\(srgb[\d.,%\s/]+\))$/i.test(value.trim()))palette[key]=value.trim()}lens.theme(palette,input?.reducedMotion==='true',input?.colorScheme==='light'?'light':'dark');update()},
  dispose(){opening++;returnWindow=null;screen.removeListener?.('display-metrics-changed',metricsChanged);screen.removeListener?.('display-removed',fitOverlay);for(const event of ['lock-screen','suspend'])electron.powerMonitor?.removeListener(event,lock);for(const event of ['unlock-screen','resume'])electron.powerMonitor?.removeListener(event,unlock);stopVoice();lens.dispose();for(const win of [...windows.values()])win.destroy();windows.clear();for(const name of ['state','action','search','voice','browser'])ipcMain.removeHandler('studelyx:tray:'+name)}
 };
}
module.exports={createTrayPopup};
