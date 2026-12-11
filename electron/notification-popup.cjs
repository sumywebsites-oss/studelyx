const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {notificationDecision,toastBounds}=require('./notification-policy.cjs');
const {createNotificationStateReader}=require('./notification-state.cjs');
function createNotificationPopup({electron,getOptions,isReady,onOpen,onSound,readState=createNotificationStateReader(),log=()=>{}}){
 const {BrowserWindow,ipcMain,screen,powerMonitor}=electron;
 if(!BrowserWindow||!screen)return {supported:false,show:async()=>({shown:false,reason:'unsupported'}),clear(){},dispose(){},theme(){},refresh(){},displays:()=>[]};
 const entries=new Map(),url=pathToFileURL(path.join(__dirname,'notification.html')).href;
 let palette={},generation=0,serial=Promise.resolve(),disposed=false,locked=false,polling=false,queued=0;
 const alive=()=>!disposed&&!locked&&isReady();
 function area(){const all=screen.getAllDisplays(),choice=getOptions().display;return (choice==='cursor'?screen.getDisplayNearestPoint(screen.getCursorScreenPoint()):all.find(d=>String(d.id)===choice)||screen.getPrimaryDisplay()).workArea}
 function displays(){return screen.getAllDisplays().map((d,i)=>({id:String(d.id),label:d.label||'Display '+(i+1),primary:d.id===screen.getPrimaryDisplay().id}))}
 function remove(win){const item=entries.get(win);if(!item)return;clearTimeout(item.timer);entries.delete(win);if(!win.isDestroyed())win.destroy()}
 function layout(){if(!entries.size)return;const options=getOptions(),work=area(),limit=toastBounds(work,options.corner,0,options.maxCount).capacity;
  while(entries.size>limit)remove(entries.keys().next().value);
  [...entries].reverse().forEach(([win],i)=>{if(!win.isDestroyed())win.setBounds(toastBounds(work,options.corner,i,limit).bounds,false)});
 }
 function clear(){generation++;for(const [win,item]of entries){clearTimeout(item.timer);entries.delete(win);if(!win.isDestroyed())win.destroy()}}
 function payload(item){return {title:item.title,body:item.body,icon:item.icon,language:item.language,palette,duration:item.duration,clickThrough:item.clickThrough}}
 function trusted(event){const item=entries.get(BrowserWindow.fromWebContents(event.sender));if(!item||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==url)throw Error('Untrusted notification request');return item}
 ipcMain.handle('studelyx:notice:get',event=>payload(trusted(event)));
 ipcMain.handle('studelyx:notice:action',(event,action)=>{
  const item=trusted(event),win=BrowserWindow.fromWebContents(event.sender);
  if(!['open','dismiss'].includes(action))throw Error('Invalid notification action');
  // Game-mode cards are deliberately not clickable, even through IPC.
  if(item.clickThrough)return;
  remove(win);layout();if(action==='open'&&alive())onOpen(item.path);
 });
 async function present(input,epoch){
  if(!alive()||epoch!==generation)return {shown:false,reason:'locked'};
  let decision=notificationDecision(getOptions(),await readState(),input.important);
  if(!alive()||epoch!==generation)return {shown:false,reason:'locked'};
  if(!decision.allow)return {shown:false,reason:decision.reason};
  const win=new BrowserWindow({width:380,height:150,show:false,frame:false,transparent:false,backgroundColor:palette.bg||'#161e29',focusable:false,skipTaskbar:true,alwaysOnTop:true,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,autoHideMenuBar:true,hasShadow:true,title:'Studelyx · Notification',webPreferences:{preload:path.join(__dirname,'notification-preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,focusOnNavigation:false,partition:'studelyx-notifications'}});
  const item={...input,duration:getOptions().duration,clickThrough:decision.clickThrough,timer:null};entries.set(win,item);
  win.setMenu(null);win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.on('will-attach-webview',e=>e.preventDefault());win.webContents.session.setPermissionRequestHandler((_w,_p,cb)=>cb(false));
  win.on('closed',()=>{clearTimeout(item.timer);entries.delete(win)});
  win.webContents.on('render-process-gone',()=>remove(win));
  try{
   await win.loadFile(path.join(__dirname,'notification.html'));
   // Loading can outlast a profile switch, game launch or notification pause.
   decision=notificationDecision(getOptions(),await readState(),input.important);
   if(win.isDestroyed()||epoch!==generation||!alive()||!decision.allow){remove(win);return {shown:false,reason:decision.reason||'locked'}}
   item.clickThrough=decision.clickThrough;win.setIgnoreMouseEvents(!!decision.clickThrough);layout();
   win.webContents.send('studelyx:notice:state',payload(item));
   win.showInactive(); // Never show(), focus(), restore() or flashFrame().
   item.timer=setTimeout(()=>{remove(win);layout()},item.duration*1000);item.timer.unref?.();
   if(input.sound&&!decision.silent)onSound();
   return {shown:true,delivery:'custom'};
  }catch(error){remove(win);log('Notification card failed',String(error));return {shown:false,delivery:'failed',reason:'failed',error:'Custom notification unavailable'}}
 }
 async function poll(){if(polling||!entries.size)return;polling=true;try{const state=await readState();for(const [win,item]of entries){const d=notificationDecision(getOptions(),state,item.important);if(!alive()||!d.allow)remove(win);else if(item.clickThrough!==d.clickThrough){item.clickThrough=d.clickThrough;win.setIgnoreMouseEvents(!!d.clickThrough);win.webContents.send('studelyx:notice:state',payload(item))}}}finally{polling=false}}
 const interval=setInterval(()=>void poll(),1500);interval.unref?.();
 const lock=()=>{locked=true;clear()},unlock=()=>{locked=false;clear()},changed=()=>{clear()};
 for(const event of ['lock-screen','suspend'])powerMonitor?.on(event,lock);
 for(const event of ['unlock-screen','resume'])powerMonitor?.on(event,unlock);
 for(const event of ['display-added','display-removed','display-metrics-changed'])screen.on?.(event,changed);
 return {supported:true,displays,clear,refresh(){clear()},
  show(input){if(queued>=20)return Promise.resolve({shown:false,reason:'deferred'});queued++;const epoch=generation,created=Date.now();const next=serial.then(()=>Date.now()-created>15000?{shown:false,reason:'deferred'}:present(input,epoch)).catch(error=>{log('Notification failed',String(error));return {shown:false,delivery:'failed',reason:'failed'}}).finally(()=>{queued--});serial=next;return next},
  theme(input){palette={};for(const key of ['bg','surface','text','muted','accent','line']){const value=input?.[key];if(typeof value==='string'&&value.length<150&&/^(#[0-9a-f]{3,8}|rgba?\([\d.,%\s]+\)|color\(srgb[\d.,%\s/]+\))$/i.test(value.trim()))palette[key]=value.trim()}for(const [win,item]of entries)win.webContents.send('studelyx:notice:state',payload(item))},
  dispose(){disposed=true;clear();clearInterval(interval);for(const event of ['lock-screen','suspend'])powerMonitor?.removeListener(event,lock);for(const event of ['unlock-screen','resume'])powerMonitor?.removeListener(event,unlock);for(const event of ['display-added','display-removed','display-metrics-changed'])screen.removeListener?.(event,changed);for(const name of ['get','action'])ipcMain.removeHandler('studelyx:notice:'+name)}
 };
}
module.exports={createNotificationPopup};
