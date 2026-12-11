const path = require('node:path');
const {spawn} = require('node:child_process');
const helperPath=directory=>path.join(directory.replace(/([\\/])app\.asar(?=[\\/]|$)/,'$1app.asar.unpacked'),'native','LensOcr.ps1');
function localOcr(request, {signal, platform=process.platform, spawnProcess=spawn}={}) {
  if (platform !== 'win32') return Promise.resolve({ok:false,error:'ocr-unavailable'});
  if (signal?.aborted) return Promise.resolve({ok:false,error:'cancelled'});
  return new Promise(resolve => {
    const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
    const child=spawnProcess(exe,['-NoLogo','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',helperPath(__dirname)],{windowsHide:true,stdio:['pipe','pipe','pipe']});
    let output='',done=false;
    const finish=result=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);resolve(result)};
    const cancel=()=>{child.kill();finish({ok:false,error:'cancelled'})};
    const timer=setTimeout(()=>{child.kill();finish({ok:false,error:'ocr-timeout'})},25000);
    signal?.addEventListener('abort',cancel,{once:true});
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{output+=chunk;if(output.length>200000){child.kill();finish({ok:false,error:'ocr-unavailable'})}});
    child.stderr.on('data',()=>{});
    child.stdin.on('error',()=>finish({ok:false,error:'ocr-unavailable'}));
    child.on('error',()=>finish({ok:false,error:'ocr-unavailable'}));
    child.on('close',()=>{try{finish(JSON.parse(output.trim().replace(/^\uFEFF/,'')))}catch{finish({ok:false,error:'ocr-unavailable'})}});
    child.stdin.end(JSON.stringify(request));
  });
}
module.exports={localOcr,helperPath};
