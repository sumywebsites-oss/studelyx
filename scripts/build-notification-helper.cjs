const {spawnSync}=require('node:child_process');
const path=require('node:path');
if(process.platform!=='win32'){console.log('Notification guard: Windows only');process.exit(0)}
const root=path.resolve(__dirname,'..'),csc=path.join(process.env.SystemRoot||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319','csc.exe');
for(const name of ['NotificationState','OverlayFocus']){
 const result=spawnSync(csc,['/nologo','/target:exe','/optimize+','/out:'+path.join(root,'electron/native/Studelyx.'+name+'.exe'),path.join(root,'electron/native/'+name+'.cs')],{stdio:'inherit',windowsHide:true});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
}
