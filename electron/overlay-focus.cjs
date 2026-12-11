const path=require('node:path');
const {execFile}=require('node:child_process');

function call(args){
 return new Promise(resolve=>{
  if(process.platform!=='win32'){resolve(null);return}
  const exe=path.join(__dirname,'native','Studelyx.OverlayFocus.exe');
  execFile(exe,args,{windowsHide:true,timeout:650,maxBuffer:256},(error,output)=>resolve(error?null:output.trim()));
 });
}
async function capture(){
 const value=await call([]);
 return value&&/^\d+ \d+$/.test(value)?value.split(' '):null;
}
async function restore(win,target){
 if(!target||!win.isFocused?.()||!win.getNativeWindowHandle)return;
 const handle=win.getNativeWindowHandle();
 const owner=handle.length===8?handle.readBigUInt64LE():handle.readUInt32LE();
 await call([String(owner),...target]);
}
module.exports={capture,restore};
