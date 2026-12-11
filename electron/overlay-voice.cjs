const path=require('node:path');
const {spawn,execFile}=require('node:child_process');
const sampleRate=16000;
const runtimeDir=path.join(__dirname,'native','overlay-speech').replace(/app\.asar([/\\])/,'app.asar.unpacked$1');

function dictate(audio,signal){
  if(!(audio instanceof ArrayBuffer)||audio.byteLength%2||audio.byteLength<sampleRate/2||audio.byteLength>sampleRate*2*15)throw Error('invalid-audio');
  if(signal.aborted)return Promise.resolve('');
  const pcm=Buffer.from(audio);
  const header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(sampleRate,24);header.writeUInt32LE(sampleRate*2,28);
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  return new Promise((resolve,reject)=>{
    const child=spawn(path.join(runtimeDir,'whisper-cli.exe'),['-m','ggml-base-q5_1.bin','-l','auto','-t','4','-nt','-np','-of','transcript','-f','-'],{
      cwd:runtimeDir,windowsHide:true,stdio:['pipe','pipe','ignore']
    });
    let output='';
    const terminate=()=>child.kill();
    const timer=setTimeout(terminate,45000);
    signal.addEventListener('abort',terminate,{once:true});
    const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',terminate)};
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',part=>{output=(output+part).slice(0,1600)});
    child.once('error',err=>{cleanup();reject(err)});
    child.once('close',code=>{
      cleanup();
      if(signal.aborted)resolve('');
      else if(code!==0)reject(Error('voice-unavailable'));
      else resolve(output.trim().replace(/\s+/g,' ').slice(0,1500));
    });
    child.stdin.on('error',()=>{}); // A cancelled recognizer can close its input first.
    child.stdin.end(Buffer.concat([header,pcm]));
  });
}
function openWindowsDictation(win){
  if(process.platform!=='win32'||win.isDestroyed()||!win.isVisible()||!win.isFocused())throw Error('inactive-overlay');
  const handle=win.getNativeWindowHandle();
  const expected=handle.length>=8?handle.readBigUInt64LE():BigInt(handle.readUInt32LE());
  const launch=`
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class OverlayVoiceTyping {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr extra);
  public static bool Open(long overlay) {
    if(GetForegroundWindow().ToInt64()!=overlay) return false;
    keybd_event(0x5B,0,0,UIntPtr.Zero);
    keybd_event(0x48,0,0,UIntPtr.Zero);
    keybd_event(0x48,0,2,UIntPtr.Zero);
    keybd_event(0x5B,0,2,UIntPtr.Zero);
    return true;
  }
}
'@
if(-not [OverlayVoiceTyping]::Open(${expected})){exit 2}
`;
  return new Promise((resolve,reject)=>execFile('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(launch,'utf16le').toString('base64')],{windowsHide:true,timeout:6000},error=>error?reject(error):resolve(true)));
}
module.exports={dictate,openWindowsDictation};
