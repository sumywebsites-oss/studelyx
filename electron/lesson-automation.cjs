const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {createAutomationResults}=require('./lesson-automation-results.cjs');
const {createCaptionTracker}=require('./lesson-caption-cues.cjs');
const hosts=new Set(['teams.microsoft.com','teams.live.com','teams.cloud.microsoft']);
function meetingUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&hosts.has(u.hostname)&&/^\/(l\/meetup-join\/|meet\/)\S+/.test(u.pathname)&&u.href.length<4096?u.href:null}catch{return null}}
function safeId(value){return typeof value==='string'&&value.length>0&&value.length<=200&&!['__proto__','constructor','prototype'].includes(value)}
function dateRanges(value){
 if(value===undefined)return [];
 const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(new Date(s+'T12:00:00Z').getTime())&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
 if(!Array.isArray(value)||value.length>100)throw Error('invalid-date-ranges');
 const ranges=value.map(r=>{if(!r||!valid(r.start)||!valid(r.end)||r.start>r.end)throw Error('invalid-date-range');return {start:r.start,end:r.end}}).sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)),merged=[];
 for(const r of ranges){const last=merged.at(-1);if(last&&r.start<=last.end)last.end=last.end>r.end?last.end:r.end;else merged.push({...r})}return merged;
}
function policy(input){
 if(!input||!safeId(input.userId)||!Array.isArray(input.lessons)||input.lessons.length>500||!Array.isArray(input.days)||!input.days.length||input.days.some(d=>!Number.isInteger(d)||d<1||d>7)||![0,30,60,120].includes(input.advanceSeconds))throw Error('invalid-policy');
 const lessons=input.lessons.map(l=>{
  if(!l||!safeId(l.lessonId)||!meetingUrl(l.url)||typeof l.meetingTitle!=='string'||l.meetingTitle.trim().length<2||l.meetingTitle.length>200||typeof l.camera!=='boolean'||typeof l.microphone!=='boolean'||!Number.isInteger(l.dayOfWeek)||l.dayOfWeek<1||l.dayOfWeek>7||!/^([01]\d|2[0-3]):[0-5]\d$/.test(l.startTime))throw Error('invalid-lesson');
  if(l.advanceSeconds!==undefined&&![0,30,60,120].includes(l.advanceSeconds))throw Error('invalid-lesson-time');
  const offset=l.leaveOffsetMinutes??l.leaveDelayMinutes??0;
  if(l.autoLeave!==undefined&&typeof l.autoLeave!=='boolean'||!Number.isInteger(offset)||Math.abs(offset)>1439)throw Error('invalid-leave-policy');
  if(l.callNames!==undefined&&(typeof l.callNames!=='string'||l.callNames.length>150)||l.raiseOnCue!==undefined&&typeof l.raiseOnCue!=='boolean')throw Error('invalid-caption-rule');
  const callNames=(l.callNames||'').trim(),watch=!!(callNames||l.raiseOnCue);
  if((l.autoLeave||watch)&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(l.endTime)||l.endTime<=l.startTime))throw Error('invalid-end-time');
  const minutes=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
  if(l.autoLeave&&(minutes(l.endTime)+offset<=minutes(l.startTime)||minutes(l.endTime)+offset>=1440))throw Error('invalid-exit-time');
  return {...(l.advanceSeconds!==undefined?{advanceSeconds:l.advanceSeconds}:{}),lessonId:l.lessonId,url:meetingUrl(l.url),meetingTitle:l.meetingTitle.trim(),camera:l.camera,microphone:l.microphone,dayOfWeek:l.dayOfWeek,startTime:l.startTime,autoLeave:l.autoLeave===true,leaveOffsetMinutes:offset,endTime:l.autoLeave||watch?l.endTime:'',...(callNames?{callNames}:{}),...(l.raiseOnCue?{raiseOnCue:true}:{})};
 });
 if(!lessons.length||new Set(lessons.map(l=>l.lessonId)).size!==lessons.length)throw Error('invalid-lessons');
 return {userId:input.userId,days:[...new Set(input.days)].sort(),advanceSeconds:input.advanceSeconds,allowBackground:input.allowBackground===true,lessons,excludedDateRanges:dateRanges(input.excludedDateRanges),riskAcknowledgement:input.riskAcknowledgement===1?1:undefined};
}
function hashPolicy(p){return createHash('sha256').update(JSON.stringify(p)).digest('hex')}
function trustedSender(event,win,origin){
 if(!win||win.isDestroyed()||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)return false;
 try{const u=new URL(event.senderFrame.url);return !!origin&&u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)&&u.origin===origin}catch{return false}
}
function helperRequest(exe,request,signal){return new Promise((resolve,reject)=>{
 if(signal?.aborted)return reject(Error('cancelled'));
 const child=spawn(exe,[],{windowsHide:true,shell:false,stdio:['pipe','pipe','ignore']});let output='',done=false;
 const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);child.kill();if(error)reject(error);else resolve(value)};
 const abort=()=>finish(Error('cancelled')),timer=setTimeout(()=>finish(Error('helper-timeout')),8000);
 signal?.addEventListener('abort',abort,{once:true});child.stdout.setEncoding('utf8');
 child.stdout.on('data',chunk=>{output+=chunk;if(output.length>262144)return finish(Error('helper-output'));if(output.includes('\n')){try{finish(null,JSON.parse(output.split('\n')[0].replace(/^\uFEFF/,'')))}catch{finish(Error('helper-output'))}}});
 child.on('error',()=>finish(Error('helper-unavailable')));child.on('exit',()=>finish(Error('helper-exited')));child.stdin.on('error',()=>finish(Error('helper-unavailable')));child.stdin.end(JSON.stringify(request)+'\n');
 })}
const pause=(ms,signal)=>new Promise((resolve,reject)=>{if(signal.aborted)return reject(Error('cancelled'));const onAbort=()=>{clearTimeout(timer);reject(Error('cancelled'))};const timer=setTimeout(()=>{signal.removeEventListener('abort',onAbort);resolve()},ms);signal.addEventListener('abort',onAbort,{once:true})});
/** One join attempt, optionally followed by an explicitly approved timed exit.
 * Ownership lives only in memory. Restart never attaches to an existing call. */
function createAutomationRunner({scan,step,open,emit=()=>{},cue=()=>{},claim,allowed=()=>true,now=Date.now,wait=pause}){
 let active;
 const cancel=()=>{active?.controller.abort()};
 async function begin(request,approved){
  if(active)return {stage:'attention',reason:'busy'};
  const p=policy(approved),r=p.lessons.find(l=>l.lessonId===request.lessonId),date=new Date(now()),day=date.getDay()||7;
  if(p.riskAcknowledgement!==1)return {stage:'attention',reason:'consent-required'};
  const dateKey=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  if(p.excludedDateRanges.some(r=>dateKey>=r.start&&dateKey<=r.end))return {stage:'attention',reason:'in-person-period'};
  if(!r||request.userId!==p.userId||!p.days.includes(day)||r.dayOfWeek!==day||request.url!==r.url||request.key!==JSON.stringify([p.userId,dateKey,r.lessonId]))return {stage:'attention',reason:'not-authorized'};
  const [h,m]=r.startTime.split(':').map(Number),target=new Date(date);target.setHours(h,m,0,0);target.setTime(target.getTime()-(r.advanceSeconds??p.advanceSeconds)*1000);
  if(request.target!==target.getTime()||Math.abs(now()-request.target)>3000)return {stage:'attention',reason:'stale-schedule'};
  const watch=!!(r.callNames||r.raiseOnCue);
  if((r.autoLeave||watch)&&request.endTime!==r.endTime)return {stage:'attention',reason:'stale-schedule'};
  const end=new Date(date);if(r.autoLeave||watch){const [eh,em]=r.endTime.split(':').map(Number);end.setHours(eh,em,0,0)}
  if(!allowed(p))return {stage:'attention',reason:'inactive'};
  if(!claim(request.key))return {stage:'attention',reason:'already-handled'};
  const controller=new AbortController(),signal=controller.signal;active={controller,userId:p.userId};
  const report=(stage,reason,details={})=>{const safeReason=typeof reason==='string'&&/^[a-z][a-z-]{0,60}$/.test(reason)?reason:'automation-failed';const state={userId:p.userId,key:request.key,stage,...details,...(reason?{reason:safeReason}:{})};emit(state);return state};
  const guard=()=>{if(signal.aborted)throw Error('cancelled');if(!allowed(p))throw Error('inactive')};
  const read=async(captions)=>{guard();const result=await scan({op:'scan',meetingTitle:r.meetingTitle,...captions},signal);guard();if(!Array.isArray(result.windows))throw Error(result.reason||'uia-unavailable');return result.windows};
  const followUntilEnd=async initial=>{
   const monitorUntil=end.getTime(),leaveAt=monitorUntil+(r.autoLeave?r.leaveOffsetMinutes*60000:0);
   const timing={...(r.autoLeave?{leaveAt}:{}),...(watch?{monitorUntil}:{})};
   const track=createCaptionTracker();
   let captionAvailable;
   let token=initial.callToken,stage=initial.stage,last=now(),warnedAt=null;
   if(!initial.matchesTitle||typeof token!=='string'||!token)return report('attention','call-identity-unknown');
   report(stage,undefined,timing);
   for(;;){
    // UIA reads take real time. Near the deadline avoid adding a whole second
    // to that latency; this does not skip the fresh identity check below.
    await wait(leaveAt-now()<=5000?200:1000,signal);guard();
    if(now()-last>5000||now()<last)return report('attention','exit-tracking-interrupted');
    if(!r.autoLeave&&now()>=monitorUntil)return report('joined');
    const monitor=watch&&stage==='joined'&&now()<monitorUntil&&(!r.autoLeave||now()<leaveAt-20000);
    const windows=await read(monitor?{captionHandle:initial.handle,captionToken:token}:undefined),w=windows.find(w=>w.handle===initial.handle);
    // Include the read itself in the freshness bound, before any warning or
    // hangup. A blocked helper / sleep cannot produce a stale allowed action.
    const observedAt=now();if(observedAt-last>5000||observedAt<last)return report('attention','exit-tracking-interrupted');last=observedAt;
    // A manual departure, replacement window or any loss of identity revokes
    // ownership. Never find another call by title and never reconnect.
    if(!w||!['joined','lobby'].includes(w.stage))return report('attention','exit-tracking-stopped');
    if(!w.matchesTitle||windows.some(other=>other.handle!==initial.handle&&['joined','lobby','prejoin','unknown-call'].includes(other.stage)))return report('attention','call-identity-changed');
    if(stage==='lobby'&&w.stage==='joined'&&typeof w.callToken==='string'&&w.callToken){token=w.callToken;stage='joined';if(warnedAt===null)report(stage,undefined,timing)}
    else if(w.stage!==stage||w.callToken!==token)return report('attention','call-identity-changed');
    if(monitor){
     const available=typeof w.caption==='string';
     if(available!==captionAvailable){captionAvailable=available;report(stage,undefined,{...timing,captionsAvailable:available})}
     const detected=track(w.caption,r.callNames,now());
     if(detected.named)cue({userId:p.userId,key:request.key,stage:'called-on',at:now()});
     if(detected.raise&&r.raiseOnCue){
      guard();const result=await step({op:'raise',handle:initial.handle,meetingTitle:r.meetingTitle,callToken:token},signal);guard();
      if(result.reason==='call-identity-changed')return report('attention',result.reason);
     }
    }
    if(!r.autoLeave)continue;
    // Start in the 20..15-second window, after a validated scan. Keep the
    // approved exit time fixed and give at least 15 full seconds to cancel.
    if(warnedAt===null&&now()>=leaveAt-20000){if(now()>leaveAt-15000)return report('attention','exit-warning-missed');warnedAt=now();report('leave-warning',undefined,{leaveAt})}
    if(now()>=leaveAt){
     if(warnedAt===null||now()-warnedAt<15000)return report('attention','exit-warning-missed');
     if(now()-leaveAt>3000)return report('attention','exit-deadline-missed');guard();
     const result=await step({op:'leave',handle:initial.handle,meetingTitle:r.meetingTitle,callToken:token},signal);guard();
     if(result.stage!=='leaving')return report('attention',result.reason||'leave-control-unavailable');report('leaving');
     const until=now()+10000;
     while(now()<until){await wait(700,signal);const remaining=await read();if(!remaining.some(v=>v.handle===initial.handle)&&!remaining.some(v=>['joined','lobby'].includes(v.stage)))return report('left')}
     return report('attention','leave-unconfirmed');
    }
   }
  };
  try{
   const before=await read();if(before.some(w=>w.stage==='unknown-call'))return report('attention','call-state-unknown');if(before.some(w=>['prejoin','joined','lobby'].includes(w.stage)))return report('attention','existing-meeting');
   guard();report('opening');
   // The Windows protocol handler can leave openExternal pending after the
   // prejoin window is already visible. Observe that window independently;
   // dispatch is not evidence of a join and must never be retried.
   let openFailed=false;
   try{Promise.resolve(open('msteams:'+r.url.slice('https:'.length))).catch(()=>{openFailed=true})}catch{openFailed=true}
   guard();report('waiting-prejoin');
   let handle,clicked=false,configurations=0;const deadline=now()+120000;
   while(now()<deadline){
    const windows=await read();
    if(windows.some(w=>w.stage==='unknown-call'))return report('attention','call-state-unknown');
    if(openFailed&&!clicked)return report('attention','launch-failed');
    if(!handle){const candidates=windows.filter(w=>w.stage==='prejoin');if(windows.some(w=>['joined','lobby'].includes(w.stage)))return report('attention','unexpected-call');if(candidates.length>1)return report('attention','ambiguous-window');if(candidates.length===1){if(!candidates[0].matchesTitle)return report('attention','meeting-title-mismatch');handle=candidates[0].handle}}
    if(handle){
     const w=windows.find(w=>w.handle===handle);if(!w)return report('attention','window-closed');
     if(clicked&&['joined','lobby'].includes(w.stage))return r.autoLeave||watch?await followUntilEnd(w):report(w.stage);
     if(!clicked&&w.stage==='prejoin'){
      if(!w.matchesTitle)return report('attention','meeting-title-mismatch');
      if(typeof w.camera!=='boolean'||typeof w.microphone!=='boolean')return report('attention','device-state-unknown');
      guard();const ready=w.camera===r.camera&&w.microphone===r.microphone;
      if(!ready&&++configurations>6)return report('attention','device-state-mismatch');
      const result=await step({op:'step',handle,meetingTitle:r.meetingTitle,action:ready?'join':'configure',camera:r.camera,microphone:r.microphone},signal);guard();
      if(result.stage==='attention')return report('attention',result.reason);
      if(ready){if(result.stage!=='joining')return report('attention','screen-changed');clicked=true;report('joining')}else report('configuring');
     }else if(!clicked)return report('attention','screen-changed');
    }
    await wait(700,signal);
   }
   return report('attention',clicked?'join-unconfirmed':'prejoin-not-found');
  }catch(error){return report(error.message==='cancelled'?'cancelled':'attention',error.message)}finally{active=undefined}
 }
 return {begin,cancel,get activeUser(){return active?.userId}};
}
function createLessonAutomation({app,ipcMain,dialog,shell,powerMonitor,getWindow,getOrigin,runHelper=helperRequest}){
 const exe=path.join(__dirname.replace('app.asar','app.asar.unpacked'),'native','Studelyx.TeamsAutomation.exe'),file=path.join(app.getPath('userData'),'lesson-automation.json');
 let saved={policies:{},handled:{}},locked=false,context=null,disposed=false;
 const results=createAutomationResults(app.getPath('userData'));
 try{const v=JSON.parse(fs.readFileSync(file,'utf8'));if(v&&typeof v.policies==='object'&&typeof v.handled==='object')saved=v}catch{}
 const persist=()=>{fs.writeFileSync(file+'.tmp',JSON.stringify(saved),'utf8');fs.renameSync(file+'.tmp',file)};
 const available=()=>process.platform==='win32'&&fs.existsSync(exe);
 const unlocked=()=>{if(locked)return false;try{return ['active','idle'].includes(powerMonitor.getSystemIdleState(1))}catch{return false}};
 const runner=createAutomationRunner({scan:(r,s)=>runHelper(exe,r,s),step:(r,s)=>runHelper(exe,r,s),open:u=>shell.openExternal(u),
  allowed:p=>!disposed&&unlocked()&&context?.userId===p.userId&&context.enabled&&Date.now()-context.time>=0&&Date.now()-context.time<5000&&(p.allowBackground||context.visible),
  cue:state=>{const win=getWindow();if(win&&!win.isDestroyed())win.webContents.send('studyflow:lesson-automation:state',state)},
  emit:state=>{const result=results.record(state.userId,state);const win=getWindow();if(win&&!win.isDestroyed())win.webContents.send('studyflow:lesson-automation:state',{...state,...result})},
  claim:key=>{if(saved.handled[key])return false;saved.handled=Object.fromEntries(Object.entries(saved.handled).filter(([,t])=>typeof t==='number'&&t>Date.now()-14*86400000).slice(-499));saved.handled[key]=Date.now();persist();return true}
 });
 const handlers={
  status:input=>{const lastAttempt=results.get(input?.userId);return {available:available(),program:'teams-desktop',...(lastAttempt?{lastAttempt}:{})}},
  inspect:async input=>{
   if(!available()||!unlocked())return {stage:'attention',reason:'unavailable'};
   if(runner.activeUser)return {stage:'attention',reason:'busy'};
   if(typeof input?.meetingTitle!=='string'||input.meetingTitle.trim().length<2||input.meetingTitle.length>200)throw Error('invalid-title');
   const participation=input.scope==='participation';
   const state=await runHelper(exe,{op:'scan',meetingTitle:input.meetingTitle.trim(),...(participation?{participation:true}:{})});
   if(state.windows?.some(w=>w.stage==='unknown-call'))return {stage:'attention',reason:'call-state-unknown'};
   if(participation){
    const calls=state.windows?.filter(w=>['prejoin','joined','lobby'].includes(w.stage))??[];
    if(calls.length!==1||calls[0].stage!=='joined')return {stage:'attention',reason:'participation-call-required'};
    const w=calls[0];if(!w.matchesTitle)return {stage:'attention',reason:'meeting-title-mismatch'};
    return {stage:'participation-check',handRaised:typeof w.handRaised==='boolean'?w.handRaised:null,visibleRaisedHands:Number.isInteger(w.visibleRaisedHands)&&w.visibleRaisedHands>=0&&w.visibleRaisedHands<=2500?w.visibleRaisedHands:null};
   }
   if(state.windows?.some(w=>['joined','lobby'].includes(w.stage)))return {stage:'attention',reason:'existing-meeting'};
   const candidates=state.windows?.filter(w=>w.stage==='prejoin')??[];
   if(candidates.length!==1)return {stage:'attention',reason:candidates.length?'ambiguous-window':'prejoin-not-found'};
   const w=candidates[0];if(!w.matchesTitle)return {stage:'attention',reason:'meeting-title-mismatch'};
   if(typeof w.camera!=='boolean'||typeof w.microphone!=='boolean')return {stage:'attention',reason:'device-state-unknown'};
   return {stage:'ready',camera:w.camera,microphone:w.microphone};
  },
  authorize:async input=>{
   if(!available()||!unlocked())return {ok:false};const p=policy(input),win=getWindow();
   if(p.riskAcknowledgement!==1)return {ok:false};
   const result=await dialog.showMessageBox(win,{type:'question',title:'Studelyx · Teams',message:'Разрешить автоматизацию выбранных уроков?',detail:`Используйте автоматизацию на свой риск. Возможны пропущенный вход/выход и передача звука или видео согласно настройкам. Автовход не подтверждает присутствие и не заменяет участие в уроке. Вы отвечаете за свои настройки и посещение уроков.\n\nУроков: ${p.lessons.length}. Субтитры для уведомлений по имени: ${p.lessons.filter(l=>l.callNames).length}. Поднятие руки по субтитрам: ${p.lessons.filter(l=>l.raiseOnCue).length}. При подключённом аккаунте на телефон передаётся только сигнал об обращении.\nКамера включена: ${p.lessons.filter(l=>l.camera).length}. Микрофон включён: ${p.lessons.filter(l=>l.microphone).length}.\nПериодов паузы в календаре: ${p.excludedDateRanges.length}. В эти даты автоматического входа не будет. Изменение исключений требует повторного разрешения.\nАвтовыход: ${p.lessons.filter(l=>l.autoLeave).length}, из них до окончания: ${p.lessons.filter(l=>l.autoLeave&&l.leaveOffsetMinutes<0).length}. Только из звонков, начатых Studelyx, по выбранному интервалу с предупреждением за 15–20 секунд (не менее 15 секунд на отмену). Ручные звонки не затрагиваются.\nВход через установленный Teams. При неизвестном экране автоматизация остановится. Лобби пропускает организатор. Изменение настроек требует повторного разрешения.`,buttons:['Отмена','Разрешить'],defaultId:0,cancelId:0,noLink:true});
   if(result.response!==1||!unlocked()||win!==getWindow())return {ok:false};saved.policies[p.userId]=p;persist();return {ok:true,token:hashPolicy(p)};
  },
  context:input=>{if(!input||!safeId(input.userId))throw Error('invalid-context');context={userId:input.userId,enabled:input.enabled===true,visible:input.visible===true,time:Date.now()};if(!context.enabled||runner.activeUser&&runner.activeUser!==context.userId)runner.cancel();return {ok:true}},
  begin:async input=>{if(!available()||!input||!safeId(input.userId))return {stage:'attention',reason:'unavailable'};const p=saved.policies[input.userId];const result=!p||input.token!==hashPolicy(p)?{stage:'attention',reason:'consent-required'}:await runner.begin(input,p);return {...result,...results.record(input.userId,result)}},
  cancel:()=>{context=null;runner.cancel();return {ok:true}},
 };
 for(const [name,handler] of Object.entries(handlers))ipcMain.handle('studyflow:lesson-automation:'+name,(event,input)=>{if(!trustedSender(event,getWindow(),getOrigin()))throw Error('untrusted-sender');return handler(input)});
 const lock=()=>{locked=true;context=null;runner.cancel()},unlock=()=>{locked=false;context=null};powerMonitor.on('lock-screen',lock);powerMonitor.on('unlock-screen',unlock);powerMonitor.on('suspend',lock);powerMonitor.on('resume',unlock);
 // The normal background clock runs every 20s, too slowly for a 15s warning.
 // This pulse is active only while the renderer is alive and explicitly armed.
 const pulse=setInterval(()=>{const win=getWindow();if(context?.enabled&&Date.now()-context.time>=0&&Date.now()-context.time<5000&&!locked&&win&&!win.isDestroyed())win.webContents.send('studyflow:lesson-automation:tick');else if(context&&Date.now()-context.time>=5000){context=null;runner.cancel()}},1000);pulse.unref?.();
 return {dispose(){disposed=true;clearInterval(pulse);runner.cancel();for(const name of Object.keys(handlers))ipcMain.removeHandler('studyflow:lesson-automation:'+name);powerMonitor.removeListener('lock-screen',lock);powerMonitor.removeListener('unlock-screen',unlock);powerMonitor.removeListener('suspend',lock);powerMonitor.removeListener('resume',unlock)}};
}
module.exports={meetingUrl,policy,hashPolicy,trustedSender,createAutomationRunner,createLessonAutomation,dateRanges};
