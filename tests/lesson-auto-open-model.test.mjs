import {test} from 'node:test'
import assert from 'node:assert/strict'
import {autoOpenOptions,autoLessonUrl,autoLessonCandidate,teamsLessonUrl,automationRule,lessonExitMinute,AUTO_OPEN_WARNING_MS} from '../src/services/lessonAutoOpenModel.ts'
const date=new Date(2026,8,28,8,29),options={enabled:true,riskAcknowledgement:1,advanceSeconds:0}
const lesson=(patch={})=>({id:'lesson',userId:'user',occurrenceDate:'2026-09-28',startTime:'08:30',onlineUrl:'https://meet.google.com/abc-defg-hij',...patch})

test('hide risk notice requires current consent and never grants native authority',()=>{
 for(const riskAcknowledgement of [undefined,0,2,'1'])assert.equal(autoOpenOptions({riskNoticeHidden:true,riskAcknowledgement}).riskNoticeHidden,false)
 const saved=autoOpenOptions({riskNoticeHidden:true,riskAcknowledgement:1})
 assert.equal(saved.riskNoticeHidden,true);assert.equal(saved.enabled,false);assert.equal(saved.consentToken,undefined)
 assert.equal(autoOpenOptions({riskNoticeHidden:'true',riskAcknowledgement:1}).riskNoticeHidden,false)
})
test('auto opening is explicitly opt-in and bounded',()=>{
 for(const riskAcknowledgement of [undefined,0,2,'1',true]){const old={enabled:true,advanceSeconds:0,riskAcknowledgement};assert.equal(autoOpenOptions(old).enabled,false);assert.deepEqual(autoLessonCandidate('u',date,[lesson()],old),[])}
 assert.equal(autoOpenOptions({enabled:true,riskAcknowledgement:1}).enabled,true)
 for(const value of [null,{},true,{enabled:'true'},{enabled:1}])assert.equal(autoOpenOptions(value).enabled,false)
 assert.equal(autoOpenOptions({enabled:true,riskAcknowledgement:1,advanceSeconds:60}).advanceSeconds,60)
 assert.equal(autoOpenOptions({enabled:true,riskAcknowledgement:1,advanceSeconds:60}).mode,'open')
 for(const value of [-1,15,Infinity,1e10])assert.equal(autoOpenOptions({advanceSeconds:value}).advanceSeconds,0)
})
test('full join requires explicit lessons, selected days and Teams meeting links',()=>{
 const opts=autoOpenOptions({enabled:true,riskAcknowledgement:1,mode:'join',days:[1],rules:{lesson:{enabled:true,camera:false,microphone:true,meetingTitle:' Algebra '}}})
 assert.equal(autoLessonCandidate('u',date,[lesson()],opts).length,0)
 assert.equal(autoLessonCandidate('u',date,[lesson({onlineUrl:'https://teams.microsoft.com/l/meetup-join/abc'})],opts).length,1)
 assert.equal(autoLessonCandidate('u',date,[lesson({onlineUrl:'https://teams.microsoft.com/l/meetup-join/abc'})],{...opts,days:[]}).length,0)
 assert.equal(automationRule(opts,'new-lesson').enabled,false)
 assert.equal(opts.rules.lesson.meetingTitle,'Algebra');assert.equal(opts.rules.lesson.microphone,true)
 assert.equal(teamsLessonUrl('https://teams.microsoft.com/settings'),undefined)
})
test('malformed rules never enable devices or weekdays',()=>{
 const opts=autoOpenOptions(JSON.parse('{"mode":"join","days":[1,1,7,0,8,"2"],"rules":{"__proto__":{"enabled":true},"x":{"enabled":"yes","camera":"true","microphone":1}}}'))
 assert.deepEqual(opts.days,[1,7]);assert.deepEqual(opts.rules.x,{enabled:false,camera:false,microphone:false,meetingTitle:'',autoLeave:false,leaveOffsetMinutes:0});assert.equal(Object.hasOwn(opts.rules,'__proto__'),false)
 assert.equal(automationRule(autoOpenOptions({selection:'selected'}),'missing').enabled,false)
})
test('timed exit is independently opt-in and follows effective end time plus a bounded delay',()=>{
 const options=autoOpenOptions({enabled:true,riskAcknowledgement:1,mode:'join',rules:{lesson:{enabled:true,autoLeave:true,leaveDelayMinutes:2}}}),l=lesson({onlineUrl:'https://teams.microsoft.com/meet/qa',endTime:'09:15'})
 assert.equal(autoLessonCandidate('u',date,[l],options)[0].leaveAt,new Date(2026,8,28,9,17).getTime())
 for(const endTime of ['',undefined,'08:29','08:30','99:99'])assert.deepEqual(autoLessonCandidate('u',date,[{...l,endTime}],options),[])
 for(const leaveOffsetMinutes of [-1440,1440,1.5,'4',Infinity]){const r=autoOpenOptions({rules:{x:{autoLeave:true,leaveOffsetMinutes}}}).rules.x;assert.equal(r.leaveOffsetMinutes,0);assert.equal(r.autoLeave,false)}
 assert.equal(autoOpenOptions({rules:{x:{autoLeave:'true'}}}).rules.x.autoLeave,false)
 assert.equal(autoOpenOptions({rules:{x:{enabled:true}}}).rules.x.autoLeave,false)
 for(const [offset,expected] of [[-5,550],[-7,548],[0,555],[17,572]])assert.equal(lessonExitMinute('08:30','09:15',offset),expected)
 assert.equal(lessonExitMinute('08:30','09:15',-45),undefined);assert.equal(lessonExitMinute('23:00','23:50',10),undefined)
 assert.equal(options.rules.lesson.leaveOffsetMinutes,2,'Legacy positive delay is preserved')
})
test('only HTTPS meeting providers without credentials are eligible',()=>{
 for(const value of ['https://meet.google.com/abc-defg-hij','https://teams.microsoft.com/l/meetup-join/abc','https://teams.live.com/meet/abc','https://teams.cloud.microsoft/meet/abc','https://school.zoom.us/j/123'])assert.ok(autoLessonUrl(value))
 for(const value of ['https://zoom.us.evil.example/j/1','https://evilzoom.us/j/1','https://example.com','http://meet.google.com/abc','javascript:alert(1)','file:///C:/test','zoommtg://zoom.us/join','https://user:pw@meet.google.com','https://zoom.us:8443/j/1',''])assert.equal(autoLessonUrl(value),undefined,value)
})
test('warning is 15 seconds and target respects advance and effective lesson time',()=>{
 const [c]=autoLessonCandidate('user',date,[lesson()],options)
 assert.equal(c.target,new Date(2026,8,28,8,30).getTime());assert.equal(c.target-c.warningAt,AUTO_OPEN_WARNING_MS)
 const [early]=autoLessonCandidate('user',date,[lesson({startTime:'08:40',plannedStartTime:'08:30'})],{enabled:true,riskAcknowledgement:1,advanceSeconds:120})
 assert.equal(early.target,new Date(2026,8,28,8,38).getTime())
})
test('keys separate lesson occurrences and profiles, not URL changes',()=>{
 const get=(user,patch)=>autoLessonCandidate(user,date,[lesson(patch)],options)[0].key
 assert.notEqual(get('a',{}),get('b',{}));assert.notEqual(get('a',{}),get('a',{occurrenceDate:'2026-09-29'}));assert.notEqual(get('a',{}),get('a',{id:'another'}))
 assert.equal(get('a',{}),get('a',{onlineUrl:'https://zoom.us/j/123'}))
})
test('disabled, finished, invalid time and unsafe links produce no candidate',()=>{
 assert.deepEqual(autoLessonCandidate('u',date,[lesson()],{enabled:false,advanceSeconds:0}),[])
 for(const patch of [{actualRecord:{actualEndConfirmed:true}},{actualRecord:{asynchronous:true}},{exception:{asynchronous:true}},{startTime:'25:00'},{startTime:'08:99'},{onlineUrl:'https://example.com'}])assert.deepEqual(autoLessonCandidate('u',date,[lesson(patch)],options),[])
})

test('each lesson can override the launch and warning independently of the profile default',()=>{
 const settings=autoOpenOptions({...options,advanceSeconds:60,rules:{lesson:{enabled:true,advanceSeconds:0,warningSeconds:30},second:{enabled:true,advanceSeconds:999,warningSeconds:1}}})
 const [second,first]=autoLessonCandidate('u',date,[lesson(),lesson({id:'second'})],settings)
 const bell=new Date(2026,8,28,8,30).getTime()
 assert.equal(first.target,bell)
 assert.equal(first.warningAt,bell-30000)
 assert.equal(second.target,bell-60000)
 assert.equal(second.warningAt,bell-75000)
})
