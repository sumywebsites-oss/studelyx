const {contextBridge,ipcRenderer}=require('electron');
const invoke=(name,value)=>ipcRenderer.invoke('studelyx:lens:'+name,value);
contextBridge.exposeInMainWorld('lens',{
  state:()=>invoke('state'),capture:id=>invoke('capture',id),select:rect=>invoke('select',rect),recognize:language=>invoke('ocr',language),
  openFile:()=>invoke('open-file'),recrop:()=>invoke('recrop'),cancelSelection:()=>invoke('cancel-selection'),
  setSearchProvider:id=>invoke('provider',id),
  setVisualProvider:id=>invoke('visual-provider',id),
  visualSearch:input=>invoke('visual-search',input),
  close:()=>invoke('close'),clear:()=>invoke('clear'),copyImage:()=>invoke('copy-image'),copyText:text=>invoke('copy-text',text),search:input=>invoke('search',input),
  onState:callback=>ipcRenderer.on('studelyx:lens:state',(_event,state)=>callback(state)),
});
