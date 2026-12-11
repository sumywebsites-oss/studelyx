const {test}=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createLessonAutomation}=require('../electron/lesson-automation.cjs');
test('real desktop localhost origin, native consent, read-only inspection and OS locks',{skip:process.platform!=='win32'},async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'studelyx-automation-ipc-')),handlers=new Map(),calls=[],powerMonitor=new EventEmitter();let idle='active',response=0,screen='prejoin';
 powerMonitor.getSystemIdleState=()=>idle;const frame={url:'http://localhost:43189/#/settings'},webContents={mainFrame:frame,send:()=>{}},win={webContents,isDestroyed:()=>false},event={sender:webContents,senderFrame:frame};
 const manager=createLessonAutomation({app:{getPath:()=>directory},getWindow:()=>win,getOrigin:()=> 'http://localhost:43189',powerMonitor,ipcMain:{handle:(key,fn)=>handlers.set(key,fn),removeHandler:key=>handlers.delete(key)},dialog:{showMessageBox:async()=>({response})},shell:{openExternal:async()=>assert.fail('Inspection must never open a meeting')},runHelper:async(_exe,input)=>{calls.push(input);return {windows:[{stage:screen,matchesTitle:true,handle:'42',camera:false,microphone:false}]}}});
 const call=(name,input)=>handlers.get('studyflow:lesson-automation:'+name)(event,input);
 try{
  assert.equal(call('status').available,true);
  const permission={userId:'qa',riskAcknowledgement:1,days:[1],advanceSeconds:0,lessons:[{lessonId:'test',url:'https://teams.microsoft.com/meet/test',meetingTitle:'QA',camera:false,microphone:false,dayOfWeek:1,startTime:'08:30'}]};
  assert.equal((await call('authorize',permission)).ok,false);assert.equal(fs.existsSync(path.join(directory,'lesson-automation.json')),false);
  response=1;const authorized=await call('authorize',permission);assert.equal(authorized.ok,true);assert.match(authorized.token,/^[a-f0-9]{64}$/);
  assert.equal((await call('begin',{userId:'qa',token:'wrong'})).reason,'consent-required');assert.equal(calls.length,0);
  assert.equal(call('status',{userId:'qa'}).lastAttempt.reason,'consent-required');assert.equal(call('status',{userId:'other'}).lastAttempt,undefined);assert.equal(call('status').lastAttempt,undefined);assert.deepEqual(Object.keys(call('status',{userId:'qa'}).lastAttempt).sort(),['at','reason','saved','stage']);
  assert.deepEqual(await call('inspect',{meetingTitle:'QA'}),{stage:'ready',camera:false,microphone:false});assert.deepEqual(calls,[{op:'scan',meetingTitle:'QA'}]);
  idle='locked';assert.equal((await call('inspect',{meetingTitle:'QA'})).reason,'unavailable');assert.equal((await call('authorize',permission)).ok,false);assert.equal(calls.length,1);
  idle='active';powerMonitor.emit('lock-screen');assert.equal((await call('inspect',{meetingTitle:'QA'})).reason,'unavailable');powerMonitor.emit('unlock-screen');assert.equal((await call('inspect',{meetingTitle:'QA'})).stage,'ready');
  for(const stage of ['joined','lobby']){screen=stage;assert.equal((await call('inspect',{meetingTitle:'QA'})).reason,'existing-meeting')}
  screen='joined';assert.deepEqual(await call('inspect',{meetingTitle:'QA',scope:'participation'}),{stage:'participation-check',handRaised:null,visibleRaisedHands:null},'Old helper/unknown UI never reports a false zero');assert.equal(calls.at(-1).participation,true)
  screen='lobby';assert.equal((await call('inspect',{meetingTitle:'QA',scope:'participation'})).reason,'participation-call-required')
  screen='unknown-call';assert.equal((await call('inspect',{meetingTitle:'QA'})).reason,'call-state-unknown');assert.ok(calls.every(c=>c.op==='scan'));
  frame.url='https://teams.microsoft.com';assert.throws(()=>call('status'),/untrusted-sender/);
 }finally{manager.dispose()}
 assert.equal(handlers.size,0);assert.equal(powerMonitor.listenerCount('lock-screen'),0);
});
