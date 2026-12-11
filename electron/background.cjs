const fs = require("node:fs");
const path = require("node:path");
const menuItems = require("./tray-menu.json");
const { createTrayPopup } = require('./tray-popup.cjs');
const { createLensShortcut } = require('./lens-shortcut.cjs');
const {normalizeTrayLesson}=require('./tray-lesson.cjs');
const {createTrayCountdown}=require('./tray-countdown.cjs');
const {createNotificationPopup}=require('./notification-popup.cjs');
const {notificationOptions}=require('./notification-policy.cjs');
const {DEFAULT_PROVIDER,isSearchProvider,DEFAULT_VISUAL_PROVIDER,findVisualProvider}=require('./search-providers.cjs');

const DEFAULTS = { runInBackground: false, checkUpdates: true, language: "uk", pausedUntil: 0, notifications:notificationOptions(), lensSearchProvider:DEFAULT_PROVIDER, lensVisualProvider:DEFAULT_VISUAL_PROVIDER };
const ROUTES = new Set(["/", "/schedule", "/homework", "/homework/focus", "/statistics", "/settings?section=schedule&scheduleSection=auto-open", "/books", "/settings", "/news", "/news?tab=app", "/achievements", "/settings?section=about"]);
function notificationRoute(value) {
  if(typeof value!=='string'||value.length>1200||/[\\#\r\n]/.test(value))return '';
  if(ROUTES.has(value))return value;
  try {
    const url=new URL(value,'https://studelyx.local');
    if(!value.startsWith('/homework?')||url.origin!=='https://studelyx.local'||url.pathname!=='/homework')return '';
    const entries=[...url.searchParams];
    return entries.length>0&&entries.length<=3&&entries.every(([key,v])=>['task','subject','filter'].includes(key)&&v.length>0&&v.length<=300)?url.pathname+url.search:'';
  }catch{return ''}
}
const COPY = {
  uk: { background: "Працює у фоні", open: "Вікно відкрите", locked: "Відкрийте профіль для синхронізації та нагадувань", syncing: "Синхронізація…", error: "Не вдалося синхронізувати", unsupported: "Автозапуск доступний у встановленій Windows-версії", failed: "Не вдалося створити значок трея. Вікно залишиться відкритим." },
  ru: { background: "Работает в фоне", open: "Окно открыто", locked: "Откройте профиль для синхронизации и напоминаний", syncing: "Синхронизация…", error: "Не удалось синхронизировать", unsupported: "Автозапуск доступен в установленной Windows-версии", failed: "Не удалось создать значок трея. Окно останется открытым." },
  en: { background: "Running in the background", open: "Window is open", locked: "Open a profile to enable sync and reminders", syncing: "Syncing…", error: "Sync failed", unsupported: "Startup is available in the installed Windows app", failed: "The tray icon could not be created. The window will remain open." },
};

function createDesktopBackground({ electron, getWindow, iconPath, checkForUpdates, startupName = 'ua.studyflow.app', updatesSupported = electron.app.isPackaged, log = () => {}, createNotices=createNotificationPopup }) {
  const { app, Tray, Menu, Notification, ipcMain, powerMonitor, nativeImage } = electron;
  const file = path.join(app.getPath("userData"), "desktop-background.json");
  let options = { ...DEFAULTS };
  try {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const key of ["runInBackground", "checkUpdates"]) if (typeof saved[key] === "boolean") options[key] = saved[key];
    if (["uk", "ru", "en", "de", "es"].includes(saved.language)) options.language = saved.language;
    if (Number.isFinite(saved.pausedUntil)) options.pausedUntil = Math.min(saved.pausedUntil, Date.now() + 30 * 60_000);
    options.notifications=notificationOptions(saved.notifications);
    if(findVisualProvider(saved.lensVisualProvider))options.lensVisualProvider=saved.lensVisualProvider;
    if(isSearchProvider(saved.lensSearchProvider))options.lensSearchProvider=saved.lensSearchProvider;
  } catch { /* First launch uses opt-in background mode, with no startup changes. */ }
  let tray;
  let trayError = "";
  let quitting = false;
  let ready = false;
  let profileId = '';
  let contextGeneration = 0;
  let lesson = null;
  let canSync = false;
  let pendingPath = "";
  let lastTickAt = 0;
  let syncStatus = { phase: "idle", message: "", at: 0 };
  let syncTimeout;
  let updateBusy = false;
  let lastUpdateCheckAt = 0;
  let lastUpdateError = "";
  const notifications = new Map();
  const noticePopup=createNotices({electron,getOptions:()=>options.notifications,isReady:()=>ready&&!quitting&&options.pausedUntil<=Date.now(),onOpen:route=>show(route),onSound:()=>send('studyflow:background:notice-sound',{profileId}),log});
  const popup = createTrayPopup({ electron, getTray: () => tray, getState: state, getScope: () => ready ? profileId : '', saveVisualProvider: value=>update({lensVisualProvider:value}, false), saveSearchProvider: value=>update({lensSearchProvider:value}), act, fallbackMenu: buildMenu, log });
  const lensShortcut = createLensShortcut({ electron, enabled:popup.lensSupported, open:()=>ready && !quitting && popup.showOverlay(), notify:broadcast });
  const lang = () => options.language === "ru" ? "ru" : options.language === "uk" ? "uk" : "en";
  const copy = () => COPY[lang()];
  const isBackground = () => Boolean(getWindow() && (!getWindow().isVisible() || getWindow().isMinimized()));
  const trayCountdown=createTrayCountdown({getTray:()=>tray,nativeImage,getLesson:()=>lesson,isReady:()=>ready&&!quitting,getLanguage:lang,defaultTooltip:()=>"Studelyx · "+(isBackground()?copy().background:copy().open),log});
  const startupSupported = process.platform === "win32" && app.isPackaged;
  const startupOptions = () => ({ path: process.execPath, args: ["--start-in-tray"] });
  function startupEnabled() {
    if (!startupSupported) return false;
    try {
      const state = app.getLoginItemSettings(startupOptions());
      return Boolean(state.openAtLogin && state.executableWillLaunchAtLogin !== false);
    } catch { return false; }
  }
  function state() {
    return { ...options, paused: options.pausedUntil > Date.now(), startupSupported, startupPath: startupSupported ? process.execPath : '', startupName, updatesSupported, startAtLogin: startupEnabled(),
      trayAvailable: Boolean(tray && !tray.isDestroyed()), trayError, hidden: isBackground(), profileReady: ready, canSync, lensSupported:popup.lensSupported,
      globalLensSupported:lensShortcut.supported, globalLensBlocked:lensShortcut.blocked,
      customNotificationsSupported:noticePopup.supported,notificationDisplays:noticePopup.displays(),lesson:ready&&lesson&&Date.now()-lesson.updatedAt<120000?lesson:null, syncStatus, lastTickAt, lastUpdateCheckAt, lastUpdateError };
  }
  function send(channel, value) {
    const win = getWindow();
    if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send(channel, value);
  }
  function persist() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = file + ".tmp";
    fs.writeFileSync(temp, JSON.stringify(options), "utf8");
    fs.renameSync(temp, file);
  }
  function show(route) {
    const win = getWindow();
    if (!win || win.isDestroyed()) return;
    if (notificationRoute(route)) pendingPath = notificationRoute(route);
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
    if (ready && pendingPath) {
      send("studyflow:background:action", { type: "navigate", path: pendingPath });
      pendingPath = "";
    }
    broadcast();
  }
  function publishSync(input) {
    if (!input || !["idle", "syncing", "success", "error", "offline", "unavailable"].includes(input.phase)) throw new Error("Invalid sync status");
    syncStatus = { phase: input.phase, message: String(input.message ?? "").slice(0, 240), at: Date.now() };
    if (input.phase !== "syncing") { clearTimeout(syncTimeout); syncTimeout = undefined; }
    broadcast();
    return state();
  }
  async function checkUpdates() {
    if (updateBusy) return;
    updateBusy = true; lastUpdateError = "";
    broadcast();
    try {
      const result = await checkForUpdates();
      if (result?.ok === false) lastUpdateError = result.message || result.status || "Update check failed";
    } catch (error) { lastUpdateError = error.message || String(error); }
    finally { updateBusy = false; lastUpdateCheckAt = Date.now(); broadcast(); }
  }
  function update(input, revealHiddenWindow = true) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid background settings");
    for (const key of Object.keys(input)) if (!["runInBackground", "checkUpdates", "startAtLogin", "language", "notifications", "lensSearchProvider", "lensVisualProvider"].includes(key)) throw new Error("Unknown background setting");
    for (const key of ["runInBackground", "checkUpdates", "startAtLogin"]) if (key in input && typeof input[key] !== "boolean") throw new Error("Invalid setting value");
    if ("language" in input && !["uk", "ru", "en", "de", "es"].includes(input.language)) throw new Error("Invalid language");
    if('lensVisualProvider' in input&&!findVisualProvider(input.lensVisualProvider))throw Error('Invalid visual provider');
    if('lensSearchProvider' in input&&!isSearchProvider(input.lensSearchProvider))throw Error('Invalid search provider');
    if ("startAtLogin" in input) {
      if (!startupSupported) throw new Error(copy().unsupported);
      // Only this explicit action writes the OS login item. Never on app launch.
      app.setLoginItemSettings({ ...startupOptions(), name: startupName, openAtLogin: input.startAtLogin, enabled: input.startAtLogin });
      if (startupEnabled() !== input.startAtLogin) {
        broadcast();
        throw new Error(lang() === 'ru' ? 'Windows не подтвердила изменение автозапуска. Проверьте «Параметры Windows → Приложения → Автозагрузка» и повторите.' : 'Windows не підтвердила зміну автозапуску. Перевірте «Параметри Windows → Програми → Автозавантаження» та повторіть.');
      }
    }
    const before = { ...options };
    for (const key of ["runInBackground", "checkUpdates", "language", "lensSearchProvider", "lensVisualProvider"]) if (key in input) options[key] = input[key];
    if('notifications' in input){if(!input.notifications||typeof input.notifications!=='object'||Array.isArray(input.notifications))throw Error('Invalid notification settings');options.notifications=notificationOptions({...options.notifications,...input.notifications})}
    try { persist(); } catch (error) { options = before; throw error; }
    if('notifications' in input)clearNotifications();
    if (revealHiddenWindow && !options.runInBackground && isBackground()) show();
    broadcast();
    return state();
  }
  function act(id) {
    const item = menuItems.find((entry) => entry.id === id);
    if (!item) throw new Error("Unknown tray action");
    if (id === 'overlay') { void popup.showOverlay(); return; }
    if (id === "quit") { quitting = true; app.quit(); return; }
    if (id === "mute") {
      const previous = options.pausedUntil;
      options.pausedUntil = previous > Date.now() ? 0 : Date.now() + 30 * 60_000;
      try { persist(); } catch (error) { options.pausedUntil = previous; throw error; }
      if(options.pausedUntil>Date.now())clearNotifications();
      broadcast(); return;
    }
    if (id === "startup") { update({ startAtLogin: !startupEnabled() }); return; }
    if (id === "updates") { show("/settings?section=about"); void checkUpdates(); return; }
    if (id === "sync") {
      if (!ready || !canSync || syncStatus.phase === "syncing") return;
      publishSync({ phase: "syncing" });
      send("studyflow:background:action", { type: "sync" });
      syncTimeout = setTimeout(() => publishSync({ phase: "error", message: copy().error }), 90_000);
      syncTimeout.unref?.(); return;
    }
    show(item.path);
  }
  function buildMenu() {
    return Menu.buildFromTemplate([
      { label: "Studelyx · " + (isBackground() ? copy().background : copy().open), enabled: false },
      ...(!ready ? [{ label: copy().locked, enabled: false }] : []),
      { type: "separator" },
      ...menuItems.map((item) => ({
        label: item.id === "mute" && options.pausedUntil > Date.now()
          ? item[lang() === "ru" ? "resumeRu" : lang() === "uk" ? "resumeUk" : "resumeEn"]
          : item.id === "sync" && syncStatus.phase === "syncing" ? copy().syncing : item[lang()],
        ...(item.id === "startup" ? { type: "checkbox", checked: startupEnabled() } : {}),
        enabled: item.id === "sync" ? ready && canSync && syncStatus.phase !== "syncing"
          : item.id === 'overlay' ? ready && popup.supported : item.id === "startup" ? startupSupported : item.id === "updates" ? !updateBusy : true,
        click: () => { try { act(item.id); } catch (error) { log("Tray action failed", error.message); } },
      })),
    ]);
  }
  function broadcast() {
    if (tray && !tray.isDestroyed()) {
      trayCountdown.update();
      if (!popup.supported) tray.setContextMenu(buildMenu());
    }
    popup.update();
    send("studyflow:background:state", state());
  }
  function attachWindow(win) {
    win.on('closed', () => {ready=false;lensShortcut.set(null);popup.dispose();noticePopup.dispose()});
    win.on("close", (event) => {
      if (quitting || !options.runInBackground) return;
      if (!tray || tray.isDestroyed()) { event.preventDefault(); trayError = copy().failed; win.show(); broadcast(); return; }
      event.preventDefault(); win.hide(); broadcast();
    });
    for (const name of ["show", "hide", "minimize", "restore"]) win.on(name, broadcast);
    win.on("session-end", () => { quitting = true; });
    win.on("query-session-end", () => { quitting = true; });
    win.webContents.on("did-start-navigation", (details, _url, isInPlace, isMainFrame) => {
      // Hash-router changes and subframe loading must not lock an active profile.
      if (!(details.isMainFrame ?? isMainFrame) || (details.isSameDocument ?? isInPlace)) return;
      ready = false; canSync = false; lensShortcut.set(null); clearNotifications(); broadcast();
    });
    win.webContents.on("render-process-gone", () => { ready = false; canSync = false; lensShortcut.set(null); clearNotifications(); show(); });
  }
  function clearNotifications(){contextGeneration++;noticePopup.clear();for(const item of notifications.values())item?.close?.();notifications.clear()}
  function showNotification(input) {
    if (!ready) return { shown: false, reason: "locked" };
    if (options.pausedUntil > Date.now()) return { shown: false, reason: "paused" };
    if(!options.notifications.enabled)return {shown:false,reason:'disabled'};
    if (!input || typeof input.title !== "string" || typeof input.body !== "string") throw new Error("Invalid notification");
    const key = String(input.key ?? "").slice(0, 200);
    if (key && notifications.has(key)) return { shown: false, reason: "duplicate" };
    const route = notificationRoute(input.path) || "/";
    if(options.notifications.style==='custom'){
      if(!noticePopup.supported)return {shown:false,reason:'unsupported'};
      // Reserve the key before awaiting the native guard to prevent concurrent duplicates.
      const reservation={},epoch=contextGeneration;if(key)notifications.set(key,reservation);
      if(notifications.size>200)notifications.delete(notifications.keys().next().value);
      const icon=typeof input.iconData==='string'&&input.iconData.length<60000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(input.iconData)?input.iconData:undefined;
      return noticePopup.show({title:input.title.slice(0,120),body:input.body.slice(0,1500),icon,path:route,language:options.language,sound:input.sound!==false,important:route==='/schedule'||route.startsWith('/homework')}).then(result=>{
        if(epoch!==contextGeneration)return {shown:false,reason:'profile-changed'};
        if(!result.shown&&!['deferred','disabled'].includes(result.reason)&&notifications.get(key)===reservation)notifications.delete(key);
        return result;
      });
    }
    if (!Notification.isSupported()) return { shown: false, reason: "unsupported" };
    let icon = iconPath;
    if (typeof input.iconData === 'string' && input.iconData.length < 60_000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(input.iconData)) {
      const candidate = nativeImage.createFromDataURL(input.iconData);
      if (!candidate.isEmpty()) icon = candidate.resize({ width: 64, height: 64 });
    }
    const notification = new Notification({ title: input.title.slice(0, 120), body: input.body.slice(0, 1500), icon, silent: input.sound === false });
    const nativeEpoch=contextGeneration;
    notification.on("click", () => {if(ready&&nativeEpoch===contextGeneration)show(route)});
    notification.on("failed", (_event, error) => log("Desktop notification failed", String(error)));
    if (key) notifications.set(key, notification);
    if (notifications.size > 200) notifications.delete(notifications.keys().next().value);
    return deliverNotification(notification).then(result=>{if(nativeEpoch!==contextGeneration)return {shown:false,reason:'profile-changed'};if(!result.shown&&key&&notifications.get(key)===notification)notifications.delete(key);return result});
  }
  const channels = [];
  function handle(name, handler) {
    const channel = "studyflow:background:" + name;
    channels.push(channel);
    ipcMain.handle(channel, (event, input) => {
      const win = getWindow();
      if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw new Error("Untrusted desktop request");
      const url = new URL(event.senderFrame.url);
      const mainUrl = new URL(win.webContents.getURL());
      if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.origin !== mainUrl.origin) throw new Error("Untrusted origin");
      return handler(input);
    });
  }
  handle("get-state", state);
  handle('show-tray', () => popup.show());
  handle('open-overlay', () => ready && popup.showOverlay());
  handle('overlay-data', input => {if(ready && input?.profileId===profileId)popup.overlayData?.(input)});
  handle('open-lens', () => popup.showLens());
  handle('tray-theme', input => {popup.theme(input);noticePopup.theme(input)});
  handle('lesson',input=>{lesson=ready?normalizeTrayLesson(input):null;trayCountdown.update();popup.update();return undefined});
  handle("update", update);
  handle("action", (input) => { act(input?.id); return state(); });
  handle("notify", showNotification);
  handle("sync-status", publishSync);
  handle("context", (input) => {
    const nextProfile=typeof input?.profileId==='string'?input.profileId.slice(0,200):'';
    if(!input?.ready||nextProfile!==profileId){lensShortcut.set(null);lesson=null;popup.overlayData?.(null);clearNotifications();profileId=nextProfile}
    ready = input?.ready === true; canSync = ready && input?.canSync === true;
    lensShortcut.set(ready && profileId && !quitting ? input.globalLensShortcut : null);
    if (!ready) { lesson=null;clearTimeout(syncTimeout); syncStatus = { phase: "idle", message: "", at: 0 }; }
    if (ready && pendingPath) { send("studyflow:background:action", { type: "navigate", path: pendingPath }); pendingPath = ""; }
    broadcast(); return state();
  });
  try {
    const image = nativeImage.createFromPath(iconPath);
    if (image.isEmpty()) throw new Error("Empty tray icon");
    const original=image.resize({ width: 20, height: 20 });
    tray = new Tray(original);trayCountdown.setOriginal(original);
    tray.on("double-click", () => show());
    tray.on("click", () => popup.supported ? void popup.show() : show());
    tray.on('right-click', () => { if (popup.supported) void popup.show(); });
    broadcast();
  } catch (error) { trayError = copy().failed; log("Tray initialization failed", error.message); }
  // Main-process pulses are not subject to Chromium's hidden-window timer
  // throttling. Keep Chromium throttling enabled so visibility stays truthful.
  function tick() {
    lastTickAt = Date.now();
    send("studyflow:background:tick", { at: lastTickAt });
    if (options.pausedUntil && options.pausedUntil <= Date.now()) { options.pausedUntil = 0; try { persist(); } catch {} }
    if (options.checkUpdates && updatesSupported && Date.now() - lastUpdateCheckAt >= 6 * 3_600_000) void checkUpdates();
    broadcast();
  }
  const interval = setInterval(tick, 20_000); interval.unref?.();
  powerMonitor.on("resume", tick);
  function beforeQuit() { quitting = true;lensShortcut.set(null);clearNotifications();trayCountdown.dispose(); }
  app.on("before-quit", beforeQuit);
  return {
    state, update, act, attachWindow, show, showNotification, buildMenu, tick,
    shouldStartHidden: () => Boolean(options.runInBackground && tray && !tray.isDestroyed() && process.argv.includes("--start-in-tray")),
    prepareQuit: beforeQuit,
    dispose() {
      lensShortcut.dispose();
      clearInterval(interval); clearTimeout(syncTimeout);trayCountdown.dispose();
      powerMonitor.removeListener("resume", tick);
      app.removeListener("before-quit", beforeQuit);
      channels.forEach((channel) => ipcMain.removeHandler(channel));
      clearNotifications();noticePopup.dispose();
      popup.dispose();
      tray?.destroy(); tray = undefined;
    },
  };
}
module.exports = { createDesktopBackground, DEFAULTS };
const {deliverNotification}=require('./notification-delivery.cjs');
