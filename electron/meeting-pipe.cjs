// A dedicated Chromium process, controlled over inherited pipes, never a public
// debug port or the user's ordinary browser profile. No arbitrary IPC commands.
const {spawn}=require('node:child_process');
const {EventEmitter}=require('node:events');
class MeetingPipe extends EventEmitter {
 constructor(binary,directory,{spawnProcess=spawn,extraArgs=[]}={}){
  super();this.pending=new Map();this.sequence=0;this.buffer='';this.closed=false;
  this.process=spawnProcess(binary,['--remote-debugging-pipe',`--user-data-dir=${directory}`,'--no-first-run','--no-default-browser-check','--new-window',...extraArgs,'about:blank'],{shell:false,windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']});
  this.process.stdio[4].setEncoding('utf8');this.process.stdio[4].on('data',chunk=>this.read(chunk));
  this.process.once('error',()=>this.disconnect());this.process.once('exit',()=>this.disconnect());
  this.process.stdio[3].on('error',()=>this.disconnect());this.process.stdio[4].on('error',()=>this.disconnect());
 }
 read(chunk){
  this.buffer+=chunk;if(this.buffer.length>8*1024*1024){this.disconnect();return}
  let end;while((end=this.buffer.indexOf('\0'))>=0){const raw=this.buffer.slice(0,end);this.buffer=this.buffer.slice(end+1);let message;try{message=JSON.parse(raw)}catch{continue}
   if(message.id){const p=this.pending.get(message.id);if(p){clearTimeout(p.timer);this.pending.delete(message.id);message.error?p.reject(Error('Browser command failed')):p.resolve(message.result??{})}}
   else this.emit('message',message);
  }
 }
 send(method,params={},sessionId){
  if(this.closed)return Promise.reject(Error('Browser disconnected'));
  const id=++this.sequence;return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Browser did not respond'))},30_000);timer.unref?.();this.pending.set(id,{resolve,reject,timer});
   this.process.stdio[3].write(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})})+'\0',error=>{if(error){clearTimeout(timer);this.pending.delete(id);reject(Error('Browser disconnected'))}});
  });
 }
 disconnect(){if(this.closed)return;this.closed=true;for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('Browser disconnected'))}this.pending.clear();this.emit('disconnect')}
}
module.exports={MeetingPipe};
