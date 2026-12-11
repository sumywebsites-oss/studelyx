const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('studelyxNotice',{
 get:()=>ipcRenderer.invoke('studelyx:notice:get'),
 action:value=>ipcRenderer.invoke('studelyx:notice:action',value),
 subscribe:callback=>{const listener=(_e,value)=>callback(value);ipcRenderer.on('studelyx:notice:state',listener);return()=>ipcRenderer.removeListener('studelyx:notice:state',listener)}
});
