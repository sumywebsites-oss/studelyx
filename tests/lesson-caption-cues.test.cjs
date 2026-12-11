const {test}=require('node:test');
const assert=require('node:assert/strict');
const {captionCues,createCaptionTracker}=require('../electron/lesson-caption-cues.cjs');
const {createAutomationRunner}=require('../electron/lesson-automation.cjs');

test('addresses, instructions and negatives in three languages',()=>{
  for(const line of ['Даня, ответь, пожалуйста','Даниле, ти тут?','Dan, are you there?'])assert.ok(captionCues(line,'Даня, Даниле, Dan').named,line);
  assert.equal(captionCues('Богдан, твоя черга','Дан').named,false);
  for(const line of ['Поднимите руки','Підніміть, будь ласка, руку','Please raise your hand.'])assert.ok(captionCues(line).raise,line);
  for(const line of ['Не поднимите руку','Do not raise your hand','Если попросят, поднимите руки','Опустите руки','Петя, подними руку'])assert.equal(captionCues(line,'Даня').raise,false,line);
});
test('requires a new stable caption, suppresses revisions and old captions on reconnection',()=>{
  const tick=createCaptionTracker();
  assert.deepEqual(tick('Поднимите руки','',0),{});
  assert.deepEqual(tick('Поднимите руки','',1000),{});
  tick('','',2000);tick('Поднимите руки!','',3000);
  assert.equal(tick('Поднимите руки!','',4000).raise,true);
  tick('Поднимите руки, класс','',5000);
  assert.equal(tick('Поднимите руки, класс','',6000).raise,false);
  tick(null,'',45000);tick('Поднимите руки','',47000);
  assert.deepEqual(tick('Поднимите руки','',48000),{});
});
test('only the owned joined call can raise a hand and emit a call alert without enabling auto-leave',async()=>{
  const base=new Date(2026,8,28,8,30).getTime(),url='https://teams.microsoft.com/meet/test';
  const p={userId:'u',days:[1],riskAcknowledgement:1,advanceSeconds:0,lessons:[{lessonId:'l',url,meetingTitle:'Science',camera:false,microphone:false,dayOfWeek:1,startTime:'08:30',endTime:'08:31',callNames:'Даня',raiseOnCue:true}]};
  const key=JSON.stringify(['u','2026-09-28','l']),pre={handle:'1',stage:'prejoin',matchesTitle:true,camera:false,microphone:false};
  const joined={handle:'1',stage:'joined',matchesTitle:true,callToken:'ours'};
  let t=base,scans=0,frames=0;const actions=[],alerts=[];
  const runner=createAutomationRunner({now:()=>t,wait:async ms=>{t+=ms},claim:()=>true,open:()=>{},cue:e=>alerts.push(e),
    scan:async req=>{
      if(++scans===1)return {windows:[]};if(scans===2)return {windows:[pre]};
      if(!req.captionHandle)return {windows:[joined]};
      assert.equal(req.captionToken,'ours');frames++;
      const caption=frames===1?'Поднимите руки':frames<4?'Даня, ответь!':frames<7?'Підніміть руки!':'Следующий вопрос';
      return {windows:[{...joined,caption}]};
    },step:async req=>{actions.push(req);return {stage:req.op==='raise'?'raise-requested':'joining'}}
  });
  const res=await runner.begin({userId:'u',lessonId:'l',url,key,target:base,endTime:'08:31'},p);
  assert.equal(res.stage,'joined');assert.deepEqual(actions.map(x=>x.op),['step','raise']);
  assert.equal(actions[1].callToken,'ours');assert.equal(alerts.length,1);assert.deepEqual(Object.keys(alerts[0]).sort(),['at','key','stage','userId']);
});
test('mobile signal contains a short-lived generic message for the paired installation',async()=>{
  const {lessonSignalMessage}=await import('../functions/lesson-call-push.js');
  const now=100000,ev={kind:'called-on',at:now-5000,id:'a'.repeat(64),uid:'qa'},device={id:'01234567-0123-4123-9123-012345678901',token:'a'.repeat(64)};
  const msg=lessonSignalMessage(ev,device,now);assert.equal(msg.android.ttl,85000);assert.equal(msg.data.binding,device.id);assert.equal(msg.data.uid,'qa');assert.ok(!('body' in msg.data));
  assert.equal(lessonSignalMessage({...ev,at:now-100000},device,now),null);
});

