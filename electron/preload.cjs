const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('studyFlowDesktop', {
  isDesktop: true,
  lessonAutomation: {
    status: options => ipcRenderer.invoke('studyflow:lesson-automation:status', options),
    inspect: options => ipcRenderer.invoke('studyflow:lesson-automation:inspect', options),
    authorize: options => ipcRenderer.invoke('studyflow:lesson-automation:authorize', options),
    context: options => ipcRenderer.invoke('studyflow:lesson-automation:context', options),
    begin: options => ipcRenderer.invoke('studyflow:lesson-automation:begin', options),
    cancel: () => ipcRenderer.invoke('studyflow:lesson-automation:cancel'),
    onState: callback => subscribe('studyflow:lesson-automation:state', callback),
    onTick: callback => subscribe('studyflow:lesson-automation:tick', callback),
  },
  background: {
    setLesson: (value) => ipcRenderer.invoke('studyflow:background:lesson', value),
    showTray: () => ipcRenderer.invoke('studyflow:background:show-tray'),
    openOverlay: () => ipcRenderer.invoke('studyflow:background:open-overlay'),
    setOverlayData: value => ipcRenderer.invoke('studyflow:background:overlay-data',value),
    openLens: () => ipcRenderer.invoke('studyflow:background:open-lens'),
    setTrayTheme: (theme) => ipcRenderer.invoke('studyflow:background:tray-theme', theme),
    getState: () => ipcRenderer.invoke('studyflow:background:get-state'),
    update: (options) => ipcRenderer.invoke('studyflow:background:update', options),
    action: (id) => ipcRenderer.invoke('studyflow:background:action', { id }),
    setContext: (options) => ipcRenderer.invoke('studyflow:background:context', options),
    setSyncStatus: (options) => ipcRenderer.invoke('studyflow:background:sync-status', options),
    notify: (options) => ipcRenderer.invoke('studyflow:background:notify', options),
    onState: (callback) => subscribe('studyflow:background:state', callback),
    onAction: (callback) => subscribe('studyflow:background:action', callback),
    onTick: (callback) => subscribe('studyflow:background:tick', callback),
    onNoticeSound: (callback) => subscribe('studyflow:background:notice-sound', callback),
  },
  calculator: {
    status: () => ipcRenderer.invoke('studyflow:calculator:status'),
    evaluate: (options) => ipcRenderer.invoke('studyflow:calculator:evaluate', options),
  },
  downloads: {
    getLocation: () => ipcRenderer.invoke('studyflow:downloads:location'),
    chooseLocation: () => ipcRenderer.invoke('studyflow:downloads:choose-location'),
    resetLocation: () => ipcRenderer.invoke('studyflow:downloads:reset-location'),
    start: (options) => ipcRenderer.invoke('studyflow:downloads:start', options),
    list: () => ipcRenderer.invoke('studyflow:downloads:list'),
    open: (options) => ipcRenderer.invoke('studyflow:downloads:open', options),
    read: (options) => ipcRenderer.invoke('studyflow:downloads:read', options),
    remove: (options) => ipcRenderer.invoke('studyflow:downloads:remove', options),
  },
  teams: {
    getState: () => ipcRenderer.invoke('studyflow:teams:get-state'),
    saveConfig: (options) => ipcRenderer.invoke('studyflow:teams:save-config', options),
    startLogin: () => ipcRenderer.invoke('studyflow:teams:start-login'),
    loginStatus: (options) => ipcRenderer.invoke('studyflow:teams:login-status', options),
    disconnect: () => ipcRenderer.invoke('studyflow:teams:disconnect'),
    listAssignments: () => ipcRenderer.invoke('studyflow:teams:list-assignments'),
    submitAssignment: (options) => ipcRenderer.invoke('studyflow:teams:submit-assignment', options),
  },
  telegram: {
    getState: () => ipcRenderer.invoke('studyflow:telegram:get-state'),
    saveConfig: (options) => ipcRenderer.invoke('studyflow:telegram:save-config', options),
    listChats: () => ipcRenderer.invoke('studyflow:telegram:list-chats'),
    fetchNews: () => ipcRenderer.invoke('studyflow:telegram:fetch-news'),
    diagnose: () => ipcRenderer.invoke('studyflow:telegram:diagnose'),
    disconnect: () => ipcRenderer.invoke('studyflow:telegram:disconnect'),
  },
  appUpdate: {
    check: () => ipcRenderer.invoke('app-update:check'),
    download: () => ipcRenderer.invoke('app-update:download'),
    install: () => ipcRenderer.invoke('app-update:install'),
    getVersion: () => ipcRenderer.invoke('app-update:get-version'),
    onStatus(callback) {
      if (typeof callback !== 'function') return () => {}
      const listener = (_event, payload) => callback(payload)
      ipcRenderer.on('app-update:status', listener)
      return () => ipcRenderer.removeListener('app-update:status', listener)
    },
  },
  developer: {
    openTestAccount: () => ipcRenderer.invoke('studyflow:developer:open-test-account'),
  },
  discordPresence: {
    status: () => ipcRenderer.invoke('studyflow:discord-presence:status'),
    update: (options) => ipcRenderer.invoke('studyflow:discord-presence:update', options),
  },
})

function subscribe(channel, callback) {
  if (typeof callback !== 'function') return () => {}
  const listener = (_event, payload) => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}
