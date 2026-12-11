import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generatePeriods, changeBreak, moveLesson, transferLessonBlock, validateLessons, validatePeriods, minute, clock } from '../src/services/scheduleModel.ts'
import { resolveLessonsForDate, getCurrentDayState } from '../src/services/schedule.ts'
import { validateSchedulePackage } from '../shared/schedulePackage.ts'
import { handleScheduleShare } from '../workers/community/src/scheduleShares.js'

const periods=generatePeriods('u','bells','08:00',3,40,[10,0,0])
const lesson=(id,day,n)=>({id,userId:'u',scheduleId:'s',dayOfWeek:day,lessonNumber:n,subjectId:'math',teacher:'Teacher',classroom:'12',color:'#2695d8',online:false,onlineUrl:'',isActive:true,bellPeriodId:periods[n-1]?.id,note:''})
const lessons=[lesson('a',1,1),lesson('b',1,2),lesson('c',2,1)]
const packet=()=>({format:'studelyx-schedule',version:3,kind:'schedule',createdAt:'2026-09-07T00:00:00Z',appVersion:'1.0.5',title:'School',subjects:[{key:'s',name:'Math',color:'#2695d8'}],bells:[{key:'b',name:'Main',shift:1,periods:[{number:1,start:'08:00',end:'08:40'}]}],activeBell:'b',lessons:[{day:1,number:1,subject:'s',teacher:'',room:'',color:'#2695d8',url:'',materials:[]}],books:[],calendar:[],events:[]})
test('zero breaks and finite day boundaries',()=>{assert.equal(periods[1].endTime,periods[2].startTime);assert.throws(()=>generatePeriods('u','b','23:40',2,45,[0]));assert.throws(()=>minute('25:00'));assert.throws(()=>clock(1440))})
test('break edit shifts subsequent times, preserving durations',()=>{const next=changeBreak(periods,periods[0].id,0);assert.equal(next[0].endTime,next[1].startTime);assert.equal(minute(next[2].endTime)-minute(next[2].startTime),40);assert.equal(periods[1].startTime,'08:50');assert.throws(()=>changeBreak(periods,periods[0].id,-1))})
test('overlap and duplicate bell numbers rejected',()=>{assert.throws(()=>validatePeriods([...periods,{...periods[0],id:'copy'}]));assert.throws(()=>validatePeriods(periods.map((p,i)=>i===1?{...p,startTime:'08:10'}:p)))})
test('cross-day insertion keeps every lesson and rebinds bells',()=>{const next=moveLesson(lessons,'a',2,1,periods);assert.equal(next.length,3);assert.equal(next.find(l=>l.id==='b').lessonNumber,1);assert.equal(next.find(l=>l.id==='c').lessonNumber,2);assert.equal(next.find(l=>l.id==='c').bellPeriodId,periods[1].id);assert.equal(lessons[0].dayOfWeek,1)})
test('swap preserves positions; duplicate has unique identity',()=>{const swapped=moveLesson(lessons,'a',2,1,periods,'swap');assert.equal(swapped.find(l=>l.id==='c').dayOfWeek,1);const copy=moveLesson(lessons,'a',2,1,periods,'insert',true);assert.equal(copy.length,4);assert.equal(new Set(copy.map(l=>l.id)).size,4);assert.equal(copy.find(l=>l.id==='a').dayOfWeek,1)})
test('invalid slots and unsafe lesson URLs rejected',()=>{assert.throws(()=>validateLessons([...lessons,lesson('d',1,1)]));assert.throws(()=>moveLesson(lessons,'a',8,1,periods));assert.throws(()=>validateLessons([{...lessons[0],onlineUrl:'javascript:alert(1)'}]))})
test('block move keeps source order regardless of selection order, with stable bell bindings',()=>{
 const rows=Array.from({length:6},(_,i)=>lesson(String(i+1),1,i+1)),before=JSON.stringify(rows)
 const result=transferLessonBlock(rows,[rows[1],rows[0]],1,4,periods)
 assert.deepEqual(result.toSorted((a,b)=>a.lessonNumber-b.lessonNumber).map(l=>l.id),['3','4','5','1','2','6'])
 assert.equal(result.find(l=>l.id==='3').bellPeriodId,periods[0].id)
 assert.equal(JSON.stringify(rows),before)
})
test('cutting several rows validates the original snapshot once, appending closes only removed slots',()=>{
 const rows=[...lessons,lesson('d',2,2)],result=transferLessonBlock(rows,[rows[1],rows[0]],2,'end',periods)
 assert.deepEqual(result.toSorted((a,b)=>a.lessonNumber-b.lessonNumber).map(l=>l.id),['c','d','a','b'])
 assert.throws(()=>transferLessonBlock(rows,[{...rows[0],teacher:'stale'}],2,1,periods))
 assert.throws(()=>transferLessonBlock(rows,[rows[0],rows[0]],2,1,periods))
})
test('block copy preserves originals and is all-or-nothing when destination overflows',()=>{
 const result=transferLessonBlock(lessons,[lessons[1],lessons[0]],2,1,periods,true)
 assert.equal(result.length,5);assert.equal(new Set(result.map(l=>l.id)).size,5)
 assert.deepEqual(result.filter(l=>l.dayOfWeek===1),lessons.filter(l=>l.dayOfWeek===1))
 assert.deepEqual(result.filter(l=>l.dayOfWeek===2).toSorted((a,b)=>a.lessonNumber-b.lessonNumber).map(l=>l.subjectId),['math','math','math'])
 const rows=[...lessons,lesson('last',2,30)],before=JSON.stringify(rows)
 assert.throws(()=>transferLessonBlock(rows,lessons.slice(0,2),2,1,periods,true));assert.equal(JSON.stringify(rows),before)
})
test('vacations suppress lesson timers across inclusive range',()=>{const date=new Date(2026,8,7,8,10);const events=[{type:'vacation',startDate:'2026-09-07',endDate:'2026-09-09'}];assert.equal(resolveLessonsForDate(date,lessons,periods,[],[],[],events,'bells').length,0)})
test('date-specific bells and extra lesson do not replace base lesson',()=>{const date=new Date(2026,8,7,8,10);const special=generatePeriods('u','short','09:00',3,30,[0,0]);const resolved=resolveLessonsForDate(date,lessons,[...periods,...special],[],[{id:'extra',userId:'u',date:'2026-09-07',lessonNumber:1,type:'extra',startTime:'12:00',endTime:'12:40'}],[{date:'2026-09-07',type:'shortened',bellScheduleId:'short'}],[],'bells');assert.equal(resolved.length,3);assert.equal(resolved[0].startTime,'09:00');assert.equal(resolved[2].id,'extra');assert.equal(getCurrentDayState(date,resolved).type,'before')})
test('missing bells are not treated as midnight lessons',()=>{assert.equal(resolveLessonsForDate(new Date(2026,8,7),lessons,[],[],[],[]).length,0)})
test('actual lesson timing shortens only today’s break, not tomorrow’s plan',()=>{const date=new Date(2026,8,7,8,43),actual={id:'actual',userId:'u',date:'2026-09-07',lessonNumber:1,type:'changed',actual:true,actualLessonId:'a',endTime:'08:46',plannedEndTime:'08:40'};const resolved=resolveLessonsForDate(date,lessons,periods,[],[actual],[]);assert.equal(getCurrentDayState(date,resolved).type,'lesson');assert.equal(resolved[0].plannedEndTime,'08:40');assert.equal(resolved[1].startTime,'08:50');assert.equal(getCurrentDayState(new Date(2026,8,7,8,47),resolved).minutesLeft,3);assert.equal(periods[0].endTime,'08:40');const nextWeek=resolveLessonsForDate(new Date(2026,8,14),lessons,periods,[],[actual],[]);assert.equal(nextWeek[0].endTime,'08:40')})
test('a holiday starting in the afternoon does not hide morning lessons',()=>{const resolved=resolveLessonsForDate(new Date(2026,8,7,8,10),lessons,periods,[],[],[],[{type:'holiday',startDate:'2026-09-07',endDate:'2026-09-07',startTime:'15:00',endTime:'20:00'}]);assert.equal(resolved.length,2)})
test('package validates references and excludes private fields',()=>{assert.deepEqual(validateSchedulePackage(packet()),packet());for(const mutate of [p=>p.ownerUid='secret',p=>p.lessons[0].userId='secret',p=>p.lessons[0].subject='missing',p=>p.lessons[0].url='javascript:alert(1)',p=>p.lessons.push({...p.lessons[0]}),p=>p.bells[0].periods[0].end='07:00',p=>p.calendar.push({date:'2026-02-30',type:'holiday',title:'x',bell:''}),p=>p.version=999]){const p=packet();mutate(p);assert.throws(()=>validateSchedulePackage(p))}})
class Storage { data=new Map(); async get(k){return structuredClone(this.data.get(k))} async put(k,v){this.data.set(k,structuredClone(v))} async delete(k){this.data.delete(k)} async transaction(fn){const before=structuredClone(this.data);try{return await fn(this)}catch(e){this.data=before;throw e}} }
test('event clock times survive local and server packages; legacy all-day events still validate',async()=>{
 const p=packet();p.events=[{title:'Exam',start:'2026-09-07',end:'2026-09-07',type:'exam',startTime:'10:15',endTime:'11:00'}]
 assert.deepEqual(validateSchedulePackage(p),p)
 const storage=new Storage(),published=await handleScheduleShare(storage,{uid:'owner'},{operation:'schedulePublish',package:p},1000)
 assert.deepEqual((await handleScheduleShare(storage,{uid:'reader'},{operation:'scheduleRead',code:published.code},1000)).package.events,p.events)
 for(const times of [{startTime:'25:00'},{endTime:'09:00'},{startTime:'10:00:00'}])assert.throws(()=>validateSchedulePackage({...p,events:[{...p.events[0],...times}]}))
 delete p.events[0].startTime;delete p.events[0].endTime;assert.deepEqual(validateSchedulePackage(p),p)
})
test('server publish/read/revoke, authorization, expiry and privacy',async()=>{const storage=new Storage(),auth={uid:'owner'},now=1000;await assert.rejects(()=>handleScheduleShare(storage,null,{operation:'schedulePublish',package:packet()},now));const result=await handleScheduleShare(storage,auth,{operation:'schedulePublish',package:packet()},now);assert.match(result.code,/^[A-F0-9]{16}$/);const read=await handleScheduleShare(storage,{uid:'reader'},{operation:'scheduleRead',code:result.code},now);assert.deepEqual(read.package,packet());assert.equal(read.owner,undefined);await assert.rejects(()=>handleScheduleShare(storage,{uid:'reader'},{operation:'scheduleRevoke',code:result.code},now));await assert.rejects(()=>handleScheduleShare(storage,auth,{operation:'scheduleRead',code:result.code},result.expires));await handleScheduleShare(storage,auth,{operation:'scheduleRevoke',code:result.code},now);await assert.rejects(()=>handleScheduleShare(storage,auth,{operation:'scheduleRead',code:result.code},now))})
test('server caps active codes and rejects database rows',async()=>{const storage=new Storage(),auth={uid:'a'};for(let i=0;i<10;i++)await handleScheduleShare(storage,auth,{operation:'schedulePublish',package:packet()},1000);await assert.rejects(()=>handleScheduleShare(storage,auth,{operation:'schedulePublish',package:packet()},1000));await assert.rejects(()=>handleScheduleShare(storage,{uid:'b'},{operation:'schedulePublish',package:{...packet(),userId:'private'}},1000));assert.equal((await handleScheduleShare(storage,auth,{operation:'scheduleShares'},1000)).shares.length,10)})
