const {test}=require('node:test'),assert=require('node:assert/strict');
const {policy,hashPolicy,createAutomationRunner}=require('../electron/lesson-automation.cjs');
const base=new Date(2026,8,28,8,30).getTime(),url='https://teams.microsoft.com/meet/qa';
const permission=()=>({userId:'qa',riskAcknowledgement:1,days:[1],advanceSeconds:0,allowBackground:true,lessons:[{lessonId:'lesson',url,meetingTitle:'QA',dayOfWeek:1,startTime:'08:30',endTime:'08:31',autoLeave:true,leaveOffsetMinutes:0,camera:false,microphone:false}]});
const request=()=>({userId:'qa',lessonId:'lesson',key:JSON.stringify(['qa','2026-09-28','lesson']),url,target:base,endTime:'08:31'});
function fixture({transform=w=>w,onEvent=()=>{},waitGap=0,scanDelay=0,neverClose=false,initialStage='joined'}={}){
 let time=base,opened=false,joined=false,leaving=false;const steps=[],events=[],eventTimes=[];
 const runner=createAutomationRunner({now:()=>time,allowed:()=>true,claim:()=>true,open:async()=>{opened=true},wait:async ms=>{time+=waitGap||ms},
  scan:async()=>{time+=scanDelay;return {windows:!opened||leaving&&!neverClose?[]:transform([{handle:'42',stage:joined?initialStage:'prejoin',matchesTitle:true,camera:false,microphone:false,...(joined?{callToken:'original-call'}:{})}],{time,joined,leaving})}},
  step:async r=>{steps.push({...r,time});if(r.op==='leave'){leaving=true;return {stage:'leaving'}}joined=true;return {stage:'joining'}},
  emit:s=>{events.push(s);eventTimes.push({stage:s.stage,time});onEvent(s,runner)}
 });
 return {runner,steps,events,eventTimes};
}

test('realistic UIA latency preserves a full warning and the approved exit time',async()=>{
 for(const scanDelay of [1200,2200,2800]){
  const f=fixture({scanDelay});assert.equal((await f.runner.begin(request(),permission())).stage,'left',`scan ${scanDelay} ms`);
  const warning=f.eventTimes.find(e=>e.stage==='leave-warning'),leave=f.steps.find(s=>s.op==='leave');
  assert.ok(warning.time<=base+60000-15000,'at least 15 seconds to cancel');
  assert.ok(leave.time>=base+60000&&leave.time<=base+63000,'no early exit or late catch-up');
  assert.equal(f.steps.filter(s=>s.op==='leave').length,1);
 }
});

test('slow scan crossing the ownership freshness bound cannot trigger a hangup',async()=>{
 const f=fixture({scanDelay:5100});assert.equal((await f.runner.begin(request(),permission())).reason,'exit-tracking-interrupted');
 assert.equal(f.steps.some(s=>s.op==='leave'),false);
});
test('native exit consent binds the end, delay and opt-in; old rules never acquire exit authority',()=>{
 const p=policy(permission());assert.equal(p.lessons[0].autoLeave,true);
 assert.notEqual(hashPolicy(p),hashPolicy(policy({...permission(),lessons:[{...permission().lessons[0],leaveOffsetMinutes:1}]})));
 for(const patch of [{autoLeave:'true'},{leaveOffsetMinutes:1440},{leaveOffsetMinutes:-1},{leaveOffsetMinutes:0.5},{endTime:'08:30'},{endTime:'24:00'},{endTime:'23:59',leaveOffsetMinutes:1}])assert.throws(()=>policy({...permission(),lessons:[{...permission().lessons[0],...patch}]}));
 const old={...permission().lessons[0]};delete old.autoLeave;delete old.endTime;delete old.leaveOffsetMinutes;assert.equal(policy({...permission(),lessons:[old]}).lessons[0].autoLeave,false);
});
test('only its own confirmed call exits once at the approved end plus delay, following a full warning',async()=>{
 const f=fixture(),p=permission();p.lessons[0].leaveOffsetMinutes=1;
 assert.equal((await f.runner.begin(request(),p)).stage,'left');
 const leave=f.steps.filter(s=>s.op==='leave');assert.equal(leave.length,1);assert.equal(leave[0].handle,'42');assert.equal(leave[0].callToken,'original-call');assert.ok(leave[0].time>=base+120000&&leave[0].time<base+123000);
 assert.equal(f.steps.filter(s=>s.action==='join').length,1);assert.equal(f.events.filter(s=>s.stage==='leave-warning').length,1);assert.equal(f.events.find(s=>s.stage==='leave-warning').leaveAt,base+120000);
});
test('early exit, exact end and custom signed intervals use the approved time, not a fixed delay',async()=>{
 for(const offset of [-5,-7,0,17]){
  const f=fixture(),p=permission();p.lessons[0].endTime='08:40';p.lessons[0].leaveOffsetMinutes=offset;
  assert.equal((await f.runner.begin({...request(),endTime:'08:40'},p)).stage,'left');
  const at=base+(10+offset)*60000;assert.ok(f.steps.find(s=>s.op==='leave').time>=at);assert.ok(f.steps.find(s=>s.op==='leave').time<at+3000);
 }
});
test('stay-on-lesson cancels the scheduled exit without hanging up or joining again',async()=>{
 const f=fixture({onEvent:(s,r)=>{if(s.stage==='leave-warning')r.cancel()}});assert.equal((await f.runner.begin(request(),permission())).stage,'cancelled');assert.equal(f.steps.some(s=>s.op==='leave'),false);assert.equal(f.steps.length,1);
});
test('manual departure, missing identity, replacement call and another call never trigger exit',async()=>{
 const cases=[
  [(w,s)=>s.joined?[]:w,'exit-tracking-stopped'],
  [(w,s)=>s.joined?w.map(v=>({...v,callToken:null})):w,'call-identity-unknown'],
  [(w,s)=>s.time>=base+10000?w.map(v=>({...v,callToken:'another-call'})):w,'call-identity-changed'],
  [(w,s)=>s.time>=base+10000?w.map(v=>({...v,matchesTitle:false})):w,'call-identity-changed'],
  [(w,s)=>s.time>=base+10000?[...w,{handle:'99',stage:'joined'}]:w,'call-identity-changed'],
  [(w,s)=>s.time>=base+10000?w.map(v=>({...v,stage:'prejoin'})):w,'exit-tracking-stopped'],
  [(w,s)=>s.time>=base+10000?w.map(v=>({...v,stage:'unknown-call'})):w,'exit-tracking-stopped'],
  [(w,s)=>s.time>=base+10000?[...w,{handle:'99',stage:'unknown-call'}]:w,'call-identity-changed']
 ];
 // A disappearing call must first have been observed as joined.
 cases[0][0]=(w,s)=>s.time>=base+10000?[]:w;
 for(const [transform,reason] of cases){const f=fixture({transform});assert.equal((await f.runner.begin(request(),permission())).reason,reason);assert.equal(f.steps.some(s=>s.op==='leave'),false,reason)}
});
test('lobby-to-call handover updates identity once; exit works for the tracked waiting room too',async()=>{
 for(const transition of [false,true]){
  const f=fixture({initialStage:'lobby',transform:(w,s)=>transition&&s.time>=base+10000?w.map(v=>({...v,stage:'joined',callToken:'admitted-call'})):w});
  assert.equal((await f.runner.begin(request(),permission())).stage,'left');assert.equal(f.steps.find(s=>s.op==='leave').callToken,transition?'admitted-call':'original-call');
 }
});
test('sleep gap revokes exit ownership; no late catch-up',async()=>{
 const f=fixture({waitGap:6000});assert.equal((await f.runner.begin(request(),permission())).reason,'exit-tracking-interrupted');assert.equal(f.steps.some(s=>s.op==='leave'),false);
});
test('changed end is rejected before opening; unknown exit result is not retried or reported as success',async()=>{
 const f=fixture();assert.equal((await f.runner.begin({...request(),endTime:'09:00'},permission())).reason,'stale-schedule');assert.equal(f.steps.length,0);
 const stuck=fixture({neverClose:true});assert.equal((await stuck.runner.begin(request(),permission())).reason,'leave-unconfirmed');assert.equal(stuck.steps.filter(s=>s.op==='leave').length,1);assert.equal(stuck.events.some(e=>e.stage==='left'),false);
});
