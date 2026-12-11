const {spawnSync}=require('node:child_process');
const {existsSync}=require('node:fs');const path=require('node:path');
if(process.platform!=='win32'){console.log('Teams accessibility helper: Windows build only');process.exit(0)}
const root=path.resolve(__dirname,'..'),framework=path.join(process.env.SystemRoot||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319'),csc=path.join(framework,'csc.exe');
const ref=path.join(process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)','Reference Assemblies','Microsoft','Framework','.NETFramework','v4.8');
const fallback=path.join(framework,'WPF');
const refs=['UIAutomationClient.dll','UIAutomationTypes.dll','WindowsBase.dll'].map(name=>path.join(existsSync(path.join(ref,name))?ref:fallback,name));
if(!existsSync(csc)||refs.some(p=>!existsSync(p)))throw Error('The .NET Framework UI Automation references are unavailable');
const result=spawnSync(csc,['/nologo','/target:exe','/codepage:65001','/optimize+','/r:System.Web.Extensions.dll',...refs.map(p=>'/r:'+p),'/out:'+path.join(root,'electron','native','Studelyx.TeamsAutomation.exe'),path.join(root,'electron','native','TeamsAutomation.cs')],{stdio:'inherit',windowsHide:true});
process.exit(result.status??1);
