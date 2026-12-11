// Local-only smoke: one silent non-activating card, isolated profile, no main app launch.
const electron=require('electron'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFile}=require('node:child_process'),{promisify}=require('node:util');
const {createNotificationPopup}=require('../electron/notification-popup.cjs'),{notificationOptions}=require('../electron/notification-policy.cjs');
electron.app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'studelyx-notice-smoke-')));
const query=async()=>JSON.parse((await promisify(execFile)(path.resolve('electron/native/Studelyx.NotificationState.exe'),[],{windowsHide:true,timeout:2500})).stdout);
let manager;
const watchdog=setTimeout(()=>{console.error('Native smoke timed out');electron.app.exit(1)},30000);
electron.app.whenReady().then(async()=>{
 try{
  const before=await query();if(before.state!==5||before.fullscreen){console.log('SKIP native smoke: foreground is not available for a safe notification test');return}
  let opened=0,sounds=0;
  manager=createNotificationPopup({electron,getOptions:()=>notificationOptions({duration:5}),isReady:()=>true,onOpen:()=>opened++,onSound:()=>sounds++});
  manager.theme({bg:'#161e29',text:'#f1f5fa',muted:'#a9b8cc',accent:'#78abf1',line:'#394c65'});
  const result=await manager.show({title:'Studelyx · Проверка карточки',body:'Без звука и переключения окон. Карточка закроется автоматически.',path:'/',sound:false,language:'ru'});
  assert.equal(result.delivery,'custom');const win=electron.BrowserWindow.getAllWindows()[0];assert.equal(win.isVisible(),true);assert.equal(win.isFocused(),false);assert.equal(win.isFocusable(),false);
  await new Promise(r=>setTimeout(r,600));const after=await query();assert.equal(after.pid,before.pid,'Foreground application must remain unchanged');assert.notEqual(after.pid,process.pid,'Notification must never own foreground');
  fs.mkdirSync('tests/artifacts',{recursive:true});fs.writeFileSync('tests/artifacts/desktop-notice-native.png',(await win.webContents.capturePage()).toPNG());
  // An explicit dismissal is not navigation or a request to activate Studelyx.
  void win.webContents.executeJavaScript('window.studelyxNotice.action("dismiss")').catch(()=>{});await new Promise(r=>setTimeout(r,150));assert.equal(win.isDestroyed(),true);assert.equal(opened,0);assert.equal(sounds,0);assert.equal((await query()).pid,before.pid);
  fs.writeFileSync('tests/artifacts/desktop-notice-native-result.json',JSON.stringify({passed:true,visible:true,focusable:false,foregroundUnchanged:true,closedWithoutNavigation:true,silent:true,gameTested:false,at:new Date().toISOString()},null,2));
  console.log('PASS native Electron: card visible, non-focusable, foreground application unchanged after show and dismiss, silent, isolated profile. No game tested.');
 }catch(e){console.error(e);process.exitCode=1}finally{clearTimeout(watchdog);manager?.dispose();electron.app.exit(process.exitCode||0)}
});
electron.app.on('window-all-closed',()=>{});
