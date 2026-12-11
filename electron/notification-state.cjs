const {execFile}=require('node:child_process');
const path=require('node:path');
function createNotificationStateReader(){
 let pending;
 return ()=>{
  if(process.platform!=='win32')return Promise.resolve({unknown:true});
  if(pending)return pending;
  pending=new Promise(resolve=>execFile(path.join(__dirname,'native','Studelyx.NotificationState.exe'),[],{windowsHide:true,timeout:1800,maxBuffer:4096},(error,stdout)=>{
   try{
    if(error)throw error;const value=JSON.parse(stdout),state=value.state,own=value.pid===process.pid;
    resolve({unknown:!Number.isInteger(state)||state<1||state>7,locked:state===1,exclusive:state===3,fullscreen:!own&&(value.fullscreen===true||state===2||state===7),systemBlocked:state===4||state===6});
   }catch{resolve({unknown:true})}
  })).finally(()=>{pending=undefined});
  return pending;
 };
}
module.exports={createNotificationStateReader};
