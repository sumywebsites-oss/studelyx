const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tray', {
  search: (query,provider,rect) => ipcRenderer.invoke('studelyx:tray:search', query,provider,rect),
  voice: (method,audio) => ipcRenderer.invoke('studelyx:tray:voice',method,audio),
  onHidden: callback => ipcRenderer.on('studelyx:overlay:hidden',()=>callback()),
  state: () => ipcRenderer.invoke('studelyx:tray:state'),
  action: id => ipcRenderer.invoke('studelyx:tray:action', id),
  browser: (action,rect) => ipcRenderer.invoke('studelyx:tray:browser',action,rect),
  onBrowser: callback => ipcRenderer.on('studelyx:overlay:browser',(_event,state)=>callback(state)),
  onShown: callback => ipcRenderer.on('studelyx:overlay:shown', () => callback()),
  onState: callback => ipcRenderer.on('studelyx:tray:state', (_event, state) => callback(state)),
});
