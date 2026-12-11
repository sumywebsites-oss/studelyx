const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createDesktopBackground } = require('../electron/background.cjs');

function fixture({ packaged = false, brokenTray = false, rejectStartup = false, createNotices, savedDirectory } = {}) {
  const directory = savedDirectory || fs.mkdtempSync(path.join(os.tmpdir(), 'studelyx-tray-unit-'));
  const app = new EventEmitter();
  let startupWrites = 0, started = false, quit = false, checks = 0;
  Object.assign(app, { isPackaged: packaged, getPath: () => directory,
    getLoginItemSettings: (options) => { assert.deepEqual(options.args, ['--start-in-tray']); return { openAtLogin: started }; },
    setLoginItemSettings: (options) => { assert.equal(options.name, 'ua.studyflow.app'); assert.equal(options.path, process.execPath); assert.deepEqual(options.args, ['--start-in-tray']); startupWrites++; if (!rejectStartup) started = options.openAtLogin; },
    quit: () => { quit = true; app.emit('before-quit'); } });
  const win = new EventEmitter();
  let visible = true, minimized=false;
  const sent = [];
  const contents = new EventEmitter();
  Object.assign(contents, { mainFrame: { url: 'http://localhost:43199/#/' }, isDestroyed: () => false,
    getURL: () => 'http://localhost:43199/#/', send: (channel, value) => sent.push({ channel, value }) });
  Object.assign(win, { webContents: contents, isDestroyed: () => false, isVisible: () => visible, isMinimized: () => minimized,
    minimize:()=>{minimized=true;win.emit('minimize')},restore:()=>{minimized=false;win.emit('restore')},
    show: () => { visible = true; win.emit('show'); }, hide: () => { visible = false; win.emit('hide'); }, focus: () => {} });
  let tray;
  class Tray extends EventEmitter {
    constructor() { super(); if (brokenTray) throw Error('test tray failure'); tray = this; }
    isDestroyed() { return Boolean(this.destroyed); }
    setToolTip(value) { this.tooltip=value; } setImage(value) { this.image=value; } setContextMenu(menu) { this.menu = menu; } destroy() { this.destroyed = true; }
  }
  const notifications = [];
  class Notification extends EventEmitter {
    static isSupported() { return true; }
    constructor(options) { super(); this.options = options; notifications.push(this); }
    show() { this.emit('show'); } close() {}
  }
  const handlers = new Map();
  const powerMonitor = new EventEmitter();
  const manager = createDesktopBackground({
    electron: { app, Tray, Notification, powerMonitor, Menu: { buildFromTemplate: items => items },
      ipcMain: { handle: (channel, fn) => handlers.set(channel, fn), removeHandler: channel => handlers.delete(channel) },
      nativeImage: { createFromPath: () => ({ isEmpty: () => false, resize: () => ({logo:true}) }), createFromBuffer: () => ({isEmpty:()=>false,addRepresentation(){},countdown:true}) } },
    getWindow: () => win, iconPath: 'fixture.png', checkForUpdates: async () => { checks++; return { ok: true }; },createNotices,
  });
  manager.attachWindow(win);
  const call = (method, value, event = { sender: contents, senderFrame: contents.mainFrame }) => handlers.get('studyflow:background:' + method)(event, value);
  const close = () => { let prevented = false; win.emit('close', { preventDefault: () => { prevented = true; } }); return prevented; };
  return { manager, call, close, sent, notifications, app, win, contents, powerMonitor, directory,
    get tray() { return tray; }, get startupWrites() { return startupWrites; }, get quit() { return quit; }, get checks() { return checks; },
    finish() { manager.dispose(); assert.equal(handlers.size, 0); assert.equal(powerMonitor.listenerCount('resume'), 0); } };
}

(async () => {
  let clearCount=0,cards=[],resolveCard,cardHooks;
  const custom=fixture({createNotices:hooks=>{cardHooks=hooks;return {supported:true,displays:()=>[{id:'1',label:'Test',primary:true}],clear:()=>{clearCount++},dispose(){},theme(){},show:input=>{cards.push(input);return new Promise(resolve=>{resolveCard=resolve})}}}});
  try{
    assert.equal(custom.manager.state().notifications.style,'custom');
    custom.call('context',{ready:true,profileId:'alice'});const pending=custom.call('notify',{title:'A',body:'B',key:'reserved',path:'/schedule'});
    assert.equal(custom.call('notify',{title:'A',body:'B',key:'reserved'}).reason,'duplicate');assert.equal(cards.length,1);assert.equal(custom.notifications.length,0,'Custom path never creates a Windows notification');
    custom.call('context',{ready:true,profileId:'bob'});resolveCard({shown:true,delivery:'custom'});assert.equal((await pending).reason,'profile-changed');
    custom.call('update',{notifications:{corner:'top-left',display:'2',maxCount:5}});assert.equal(JSON.parse(fs.readFileSync(path.join(custom.directory,'desktop-background.json'))).notifications.maxCount,5);
    assert.ok(clearCount>=3);const second=custom.call('notify',{title:'A',body:'B',key:'reserved',path:'//evil.test'});assert.equal(cards.at(-1).path,'/');resolveCard({shown:false,reason:'deferred'});assert.equal((await second).reason,'deferred');assert.equal(custom.call('notify',{title:'A',body:'B',key:'reserved'}).reason,'duplicate');
    cardHooks.onSound();assert.equal(custom.sent.at(-1).value.profileId,'bob');
    custom.call('update',{notifications:{enabled:false}});assert.equal(custom.call('notify',{title:'A',body:'B'}).reason,'disabled');
  }finally{custom.finish()}
  const f = fixture();
  try {
    assert.equal(f.manager.state().runInBackground, false);
    assert.equal(f.startupWrites, 0, 'Launch must never register OS autostart');
    assert.equal(f.close(), false, 'Closing exits by default');
    assert.throws(() => f.call('update', { startAtLogin: true }), /Windows/);
    assert.equal(f.startupWrites, 0);
    assert.throws(() => f.call('update', { runInBackground: 'yes' }), /Invalid/);
    assert.throws(() => f.call('update', { unknown: true }), /Unknown/);
    assert.throws(() => f.call('get-state', null, { sender: {}, senderFrame: f.contents.mainFrame }), /Untrusted/);
    assert.equal(f.manager.state().lensSupported,false,'No native Lens dependencies in this fixture');
    assert.equal(await f.call('open-lens'),false);
    assert.throws(() => f.call('open-lens', null, { sender: {}, senderFrame: f.contents.mainFrame }), /Untrusted/);
    assert.throws(() => f.call('get-state', null, { sender: f.contents, senderFrame: { url: f.contents.mainFrame.url } }), /Untrusted/);
    f.contents.mainFrame.url = 'https://example.com/';
    assert.throws(() => f.call('get-state'), /Untrusted/);
    f.contents.mainFrame.url = 'http://localhost:43199/#/';
    f.call('update', { runInBackground: true, language: 'ru', notifications:{style:'system'} });
    assert.equal(JSON.parse(fs.readFileSync(path.join(f.directory, 'desktop-background.json'))).runInBackground, true);
    assert.equal(f.close(), true);
    assert.equal(f.manager.state().hidden, true);
    f.tray.emit('double-click');
    assert.equal(f.manager.state().hidden, false);
    f.call('action', { id: 'schedule' });
    assert.equal(f.sent.filter(x => x.value?.type === 'navigate').length, 0, 'Wait for unlocked profile');
    f.call('context', { ready: true, canSync: true });
    f.contents.emit('did-start-navigation', { isMainFrame: true, isSameDocument: true });
    f.contents.emit('did-start-navigation', { isMainFrame: false, isSameDocument: false });
    assert.equal(f.manager.state().profileReady, true, 'Hash routing and subframes preserve unlocked profile');
    assert.equal(f.sent.filter(x => x.value?.type === 'navigate').at(-1).value.path, '/schedule');
    f.call('lesson',{phase:'next',title:'Алгебра',start:Date.now()+300000,end:Date.now()+3000000});
    assert.equal(f.tray.image.countdown,true);assert.match(f.tray.tooltip,/Алгебра/);
    f.call('context',{ready:true,profileId:'different-profile'});
    assert.equal(f.manager.state().lesson,null);assert.equal(f.tray.image.logo,true);assert.doesNotMatch(f.tray.tooltip,/Алгебра/);
    f.call('context',{ready:true,canSync:true});
    for(const route of ['/books','/settings','/','/homework/focus','/statistics','/settings?section=schedule&scheduleSection=auto-open']){f.manager.show(route);assert.equal(f.sent.filter(x=>x.value?.type==='navigate').at(-1).value.path,route,'Taskbar route uses existing renderer-ready navigation');}
    f.call('action', { id: 'sync' });
    f.call('action', { id: 'sync' });
    assert.equal(f.sent.filter(x => x.value?.type === 'sync').length, 1, 'Deduplicate manual sync');
    f.call('sync-status', { phase: 'error', message: 'Conflict: open settings' });
    assert.equal(f.manager.state().syncStatus.phase, 'error');
    f.call('action', { id: 'mute' });
    assert.equal(f.call('notify', { title: 'A', body: 'B' }).reason, 'paused');
    f.call('action', { id: 'mute' });
    assert.equal((await f.call('notify', { title: 'A', body: 'B', key: 'one', path: '/news?tab=app' })).shown, true);
    assert.equal(f.call('notify', { title: 'A', body: 'B', key: 'one' }).reason, 'duplicate');
    f.notifications[0].emit('click');
    assert.equal(f.sent.filter(x => x.value?.type === 'navigate').at(-1).value.path, '/news?tab=app');
    f.win.minimize();assert.equal(f.manager.state().hidden,true,'A taskbar-minimized window is background too');
    assert.equal((await f.call('notify',{title:'Task',body:'Due',key:'minimized',path:'/homework?task=task-1'})).shown,true);
    f.notifications.at(-1).emit('click');
    assert.equal(f.sent.filter(x=>x.value?.type==='navigate').at(-1).value.path,'/homework?task=task-1');
    assert.equal(f.manager.state().hidden,false,'Notification click restores minimized window');
    assert.equal((await f.call('notify',{title:'Unsafe',body:'Test',key:'unsafe-route',path:'//evil.example/homework?task=x'})).shown,true);
    f.notifications.at(-1).emit('click');assert.equal(f.sent.filter(x=>x.value?.type==='navigate').at(-1).value.path,'/');
    f.close(); f.powerMonitor.emit('resume');
    assert.ok(f.sent.some(x => x.channel === 'studyflow:background:tick'));
    assert.equal(f.manager.state().hidden, true, 'Background pulse must not show window');
    f.contents.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false });
    assert.equal(f.manager.state().profileReady, false, 'Full page navigation invalidates old renderer context');
    f.call('context', { ready: false });
    assert.equal(f.manager.state().canSync, false);
    assert.equal(f.call('notify', { title: 'A', body: 'B' }).reason, 'locked');
    f.call('update', { runInBackground: false });
    assert.equal(f.manager.state().hidden, false, 'Disabling background restores hidden window');
    f.call('update', { runInBackground: true });
    f.call('action', { id: 'quit' });
    assert.equal(f.quit, true);
    assert.equal(f.close(), false, 'Explicit quit cannot be trapped in tray');
  } finally { f.finish(); }

  const packaged = fixture({ packaged: true });
  try {
    assert.equal(packaged.startupWrites, 0);
    if (process.platform === 'win32') {
      packaged.call('update', { startAtLogin: true });
      assert.equal(packaged.manager.state().startAtLogin, true);
      packaged.call('update', { startAtLogin: false });
      assert.equal(packaged.startupWrites, 2, 'Only explicit toggle calls injected OS API');
    }
    packaged.manager.tick(); await Promise.resolve(); await Promise.resolve();
    packaged.manager.tick(); assert.equal(packaged.checks, 1);
    packaged.win.emit('query-session-end');
    packaged.call('update', { runInBackground: true });
    assert.equal(packaged.close(), false, 'Never intercept Windows session ending');
  } finally { packaged.finish(); }
  const prefs=fixture();
  try{assert.equal(prefs.manager.state().lensSearchProvider,'google');assert.equal(prefs.manager.state().lensVisualProvider,'bing');prefs.call('update',{lensSearchProvider:'duckduckgo',lensVisualProvider:'tineye'});assert.throws(()=>prefs.call('update',{lensVisualProvider:'bad'}));assert.equal(JSON.parse(fs.readFileSync(path.join(prefs.directory,'desktop-background.json'),'utf8')).lensSearchProvider,'duckduckgo');assert.throws(()=>prefs.call('update',{lensSearchProvider:'https://evil.test/'}));assert.equal(prefs.manager.state().lensSearchProvider,'duckduckgo')}finally{prefs.finish()}
  const restored=fixture({savedDirectory:prefs.directory});try{assert.equal(restored.manager.state().lensSearchProvider,'duckduckgo');assert.equal(restored.manager.state().lensVisualProvider,'tineye')}finally{restored.finish()}
  fs.writeFileSync(path.join(prefs.directory,'desktop-background.json'),JSON.stringify({lensSearchProvider:'__proto__'}));
  const invalid=fixture({savedDirectory:prefs.directory});try{assert.equal(invalid.manager.state().lensSearchProvider,'google')}finally{invalid.finish()}
  const rejected = fixture({ packaged: true, rejectStartup: true });
  try {
    if (process.platform === 'win32') {
      assert.throws(() => rejected.call('update', { startAtLogin: true }), /Windows/);
      assert.equal(rejected.manager.state().startAtLogin, false, 'Do not report a successful toggle when Windows rejects registration');
      assert.equal(rejected.startupWrites, 1);
      assert.equal(rejected.manager.state().startupName, 'ua.studyflow.app');
      assert.equal(rejected.manager.state().startupPath, process.execPath);
    }
  } finally { rejected.finish(); }
  const broken = fixture({ brokenTray: true });
  try {
    broken.call('update', { runInBackground: true });
    assert.equal(broken.close(), true);
    assert.equal(broken.manager.state().hidden, false, 'Never hide without a recoverable tray icon');
    broken.call('action', { id: 'quit' });
    assert.equal(broken.close(), false);
  } finally { broken.finish(); }
  console.log('PASS: tray lifecycle, quick actions, queued routes, background pulses, lock, pause, notifications, IPC trust, autostart opt-in, update cadence and cleanup. OS login settings mocked, never changed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
