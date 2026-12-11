const {test}=require('node:test');const assert=require('node:assert/strict');
const {meetingUrl,policy,hashPolicy,trustedSender,createAutomationRunner}=require('../electron/lesson-automation.cjs');
const base=new Date(2026,8,28,8,30).getTime(),url='https://teams.microsoft.com/l/meetup-join/qa';
const permission=()=>({userId:'qa',riskAcknowledgement:1,days:[1],advanceSeconds:0,allowBackground:false,lessons:[{lessonId:'lesson',url,meetingTitle:'QA meeting',camera:false,microphone:false,dayOfWeek:1,startTime:'08:30'}]});
const request=()=>({userId:'qa',key:JSON.stringify(['qa','2026-09-28','lesson']),lessonId:'lesson',url,target:base});
function fixture({states=[[],[{handle:'42',stage:'prejoin',matchesTitle:true,camera:false,microphone:false}],[{handle:'42',stage:'joined'}]],allowed=()=>true,onStep,onOpen,delay=700}={}){
 let time=base,index=0;const steps=[],opened=[],events=[],claims=new Set();
 const runner=createAutomationRunner({now:()=>time,allowed,claim:key=>{if(claims.has(key))return false;claims.add(key);return true},scan:async()=>({windows:states[Math.min(index++,states.length-1)]}),step:async r=>{steps.push(r);return onStep?onStep(r):{stage:r.action==='join'?'joining':'configuring'}},open:u=>{opened.push(u);return onOpen?.(u)},emit:s=>events.push(s),wait:async()=>{time+=delay}});
 return {runner,steps,opened,events,advance:ms=>{time+=ms}};
}
test('strict meeting URLs, authorization and isolated IPC sender',()=>{
 assert.equal(meetingUrl(url),url);for(const u of ['https://teams.microsoft.com/settings','https://teams.microsoft.com/l/meetup-join/','https://teams.microsoft.com.evil.test/meet/1','msteams://teams.microsoft.com/meet/1','https://user:pw@teams.microsoft.com/meet/1','https://teams.microsoft.com:42/meet/1'])assert.equal(meetingUrl(u),null,u);
 assert.throws(()=>policy({...permission(),userId:'__proto__'}));assert.throws(()=>policy({...permission(),lessons:[{...permission().lessons[0],camera:'false'}]}));assert.throws(()=>policy({...permission(),days:[]}));
 const p=policy(permission());assert.notEqual(hashPolicy(p),hashPolicy({...p,lessons:[{...p.lessons[0],microphone:true}]}));
 const mainFrame={url:'http://127.0.0.1:43187/'},webContents={mainFrame},win={isDestroyed:()=>false,webContents},event={sender:webContents,senderFrame:mainFrame};
 assert.equal(trustedSender(event,win,'http://127.0.0.1:43187'),true);assert.equal(trustedSender({...event,senderFrame:{...mainFrame}},win,'http://127.0.0.1:43187'),false);assert.equal(trustedSender(event,win,'http://127.0.0.1:43189'),false);assert.equal(trustedSender(event,{...win,webContents:{}},'http://127.0.0.1:43187'),false);
 mainFrame.url='http://localhost:43187';assert.equal(trustedSender(event,win,'http://localhost:43187'),true);assert.equal(trustedSender(event,win,'http://127.0.0.1:43187'),false);
});
test('opens desktop deep link, joins once and waits for actual confirmation',async()=>{
 const f=fixture();const result=await f.runner.begin(request(),permission());assert.equal(result.stage,'joined');assert.deepEqual(f.opened,['msteams://teams.microsoft.com/l/meetup-join/qa']);assert.equal(f.steps.length,1);assert.equal(f.steps[0].action,'join');assert.equal((await f.runner.begin(request(),permission())).reason,'already-handled');assert.equal(f.steps.length,1);
});
test('missing or obsolete risk consent blocks even a previously saved native grant',async()=>{
 for(const riskAcknowledgement of [undefined,0,2,'1',true]){const f=fixture();assert.equal((await f.runner.begin(request(),{...permission(),riskAcknowledgement})).reason,'consent-required');assert.equal(f.opened.length,0);assert.equal(f.steps.length,0)}
});
test('a pending Windows protocol launch does not block inspection of the fresh prejoin window',{timeout:1000},async()=>{
 const f=fixture({onOpen:()=>new Promise(()=>{})});assert.equal((await f.runner.begin(request(),permission())).stage,'joined');assert.equal(f.opened.length,1);assert.equal(f.steps.length,1);assert.ok(f.events.some(e=>e.stage==='waiting-prejoin'));
});
test('launch failures and pending launches without a prejoin never cause blind input',{timeout:1000},async()=>{
 for(const onOpen of [()=>Promise.reject(Error('private launch details')),()=>{throw Error('private launch details')}]){const f=fixture({onOpen});assert.equal((await f.runner.begin(request(),permission())).reason,'launch-failed');assert.equal(f.steps.length,0)}
 const f=fixture({onOpen:()=>new Promise(()=>{}),states:[[]],delay:60000});assert.equal((await f.runner.begin(request(),permission())).reason,'prejoin-not-found');assert.equal(f.steps.length,0);assert.equal(f.opened.length,1);
});
test('device mismatch is corrected before a single join; lobby remains lobby',async()=>{
 const pre={handle:'42',stage:'prejoin',matchesTitle:true,microphone:false};const f=fixture({states:[[],[{...pre,camera:true}],[{...pre,camera:false}],[{handle:'42',stage:'lobby'}]]});assert.equal((await f.runner.begin(request(),permission())).stage,'lobby');assert.deepEqual(f.steps.map(s=>s.action),['configure','join']);
});
test('existing meetings, wrong titles, unknown devices and ambiguous windows are untouched',async()=>{
 const pre={handle:'42',stage:'prejoin',matchesTitle:true,camera:false,microphone:false};
 for(const [states,reason] of [[[[pre]],'existing-meeting'],[[[],[{...pre,matchesTitle:false}]],'meeting-title-mismatch'],[[[],[{...pre,camera:null}]],'device-state-unknown'],[[[],[pre,{...pre,handle:'43'}]],'ambiguous-window'],[[[],[{stage:'joined'}]],'unexpected-call']]){
  const f=fixture({states});assert.equal((await f.runner.begin(request(),permission())).reason,reason);assert.equal(f.steps.length,0);
 }
});

test('uncertain call screens block both launch and join without input',async()=>{
 const unknown={handle:'41',stage:'unknown-call',matchesTitle:false},pre={handle:'42',stage:'prejoin',matchesTitle:true,camera:false,microphone:false};
 for(const states of [[[unknown]],[[],[unknown]],[[],[pre,unknown]]]){
  const f=fixture({states});assert.equal((await f.runner.begin(request(),permission())).reason,'call-state-unknown');assert.equal(f.steps.length,0);
  assert.equal(f.opened.length,states.length===1?0:1);
 }
});

test('ordinary Teams navigation can coexist with the newly opened call',async()=>{
 const main={handle:'41',stage:'other',matchesTitle:false};
 const f=fixture({states:[[main],[main,{handle:'42',stage:'prejoin',matchesTitle:true,camera:false,microphone:false}],[main,{handle:'42',stage:'joined'}]]});
 assert.equal((await f.runner.begin(request(),permission())).stage,'joined');assert.equal(f.opened.length,1);assert.equal(f.steps.length,1);
});
test('unapproved lessons, changed times, off days and stale requests do nothing',async()=>{
 for(const r of [{...request(),url:'https://teams.microsoft.com/meet/another'},{...request(),lessonId:'another'},{...request(),userId:'other'},{...request(),key:'bad'}]){const f=fixture();assert.equal((await f.runner.begin(r,permission())).reason,'not-authorized');assert.equal(f.opened.length,0)}
 const f=fixture();f.advance(5000);assert.equal((await f.runner.begin(request(),permission())).reason,'stale-schedule');assert.equal(f.opened.length,0);
 assert.equal((await fixture().runner.begin({...request(),target:base+60000},permission())).reason,'stale-schedule');assert.equal((await fixture().runner.begin(request(),{...permission(),days:[2]})).reason,'not-authorized');
});
test('lock/profile deactivation and cancellation stop before join without hangup',async()=>{
 let checks=0;const f=fixture({allowed:()=>++checks<5});assert.equal((await f.runner.begin(request(),permission())).reason,'inactive');assert.equal(f.steps.length,0);
 let resolveScan;const events=[];const r=createAutomationRunner({now:()=>base,claim:()=>true,scan:()=>new Promise(resolve=>{resolveScan=resolve}),step:async()=>assert.fail('no step'),open:async()=>assert.fail('no open'),emit:s=>events.push(s)});const result=r.begin(request(),permission());assert.equal((await r.begin(request(),permission())).reason,'busy');r.cancel();resolveScan({windows:[]});assert.equal((await result).stage,'cancelled');
});
test('a click alone is never success, no second click on unchanged prejoin',async()=>{
 const pre={handle:'42',stage:'prejoin',matchesTitle:true,camera:false,microphone:false},f=fixture({states:[[],[pre]],delay:60000});assert.equal((await f.runner.begin(request(),permission())).reason,'join-unconfirmed');assert.equal(f.steps.length,1);assert.equal(f.events.some(e=>e.stage==='joined'),false);
});
test('helper failures and screen changes never trigger fallback clicks',async()=>{
 const f=fixture({onStep:()=>({stage:'attention',reason:'uia-unavailable'})});assert.equal((await f.runner.begin(request(),permission())).reason,'uia-unavailable');assert.equal(f.steps.length,1);
});

test('native launch uses the authorized time of this lesson',async()=>{
 const input=permission()
 input.lessons[0].advanceSeconds=30
 const authorized=policy(input)
 assert.equal(authorized.lessons[0].advanceSeconds,30)
 const f=fixture()
 f.advance(-30000)
 assert.equal((await f.runner.begin({...request(),target:base-30000},authorized)).stage,'joined')
 assert.equal(f.opened.length,1)
 input.lessons[0].advanceSeconds=13
 assert.throws(()=>policy(input),/invalid-lesson-time/)
})
