import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lessonTiming,lessonDelayStatistics,validateActualTiming} from '../src/services/lessonTimingModel.ts'
import {normalizeLessonSounds,lessonSignalsQuiet} from '../src/services/lessonSoundModel.ts'
import {resolveLessonsForDate,getCurrentDayState} from '../src/services/schedule.ts'
const at=(h,m,s=0)=>new Date(2026,8,8,h,m,s)
const lessons=[1,2].map(n=>({id:'l'+n,userId:'u',scheduleId:'main',dayOfWeek:2,lessonNumber:n,isActive:true,subjectId:'math'}))
const bells=[{lessonNumber:1,startTime:'08:00',endTime:'08:40'},{lessonNumber:2,startTime:'08:50',endTime:'09:30'}]
const record={id:'actual',actual:true,actualLessonId:'l1',userId:'u',date:'2026-09-08',lessonNumber:1,type:'changed',plannedStartTime:'08:00',plannedEndTime:'08:40',startTime:'08:00',endTime:'08:51',originalSubjectId:'math'}
const resolve=(now,records=[])=>resolveLessonsForDate(now,lessons,bells,[],records,[])
test('actual overtime survives the next planned start without shifting it',()=>{
 const rows=resolve(at(8,51),[{...record,actualRunning:true}]),state=getCurrentDayState(at(8,51,30),rows)
 assert.equal(state.current.id,'l1');assert.equal(state.next.startTime,'08:50');assert.equal(state.type,'lesson')
 assert.equal(lessonTiming(state.current,at(8,51,30)).overtime,11.5)
 const done=resolve(at(8,51),[{...record,actualEndConfirmed:true}])
 assert.equal(done[0].endTime,'08:51');assert.equal(getCurrentDayState(at(8,51),done).current.id,'l2')
 const tomorrow=resolveLessonsForDate(new Date(2026,8,15,8,43),lessons,bells,[],[record],[])
 assert.equal(tomorrow[0].endTime,'08:40')
})
test('shortened breaks, pending end and early release have precise clocks',()=>{
 const state=getCurrentDayState(at(8,46,30),resolve(at(8,46),[{...record,endTime:'08:46',actualEndConfirmed:true}]))
 assert.equal(state.type,'break');assert.equal(state.minutesLeft,3.5);assert.equal(state.pendingEnd,false)
 assert.equal(getCurrentDayState(at(8,40),resolve(at(8,40))).pendingEnd,true)
 assert.equal(getCurrentDayState(at(9,31),resolve(at(9,31))).pendingEnd,true)
 assert.equal(getCurrentDayState(at(9,42),resolve(at(9,42))).pendingEnd,false)
 assert.equal(getCurrentDayState(at(8,36),resolve(at(8,36),[{...record,endTime:'08:35',actualEndConfirmed:true}])).type,'break')
})
test('cancelled occurrence is removed, extra and future occurrences stay independent',()=>{
 assert.equal(resolve(at(8,0),[{...record,type:'cancelled'}]).length,1)
 assert.equal(resolveLessonsForDate(new Date(2026,8,15,8,0),lessons,bells,[],[{...record,type:'cancelled'}],[]).length,2)
})
test('asynchronous occurrence remains readable but does not occupy live countdown or delay statistics',()=>{
 const asyncRecord={...record,asynchronous:true,actualRunning:false,actualEndConfirmed:false}
 const rows=resolve(at(8,20),[asyncRecord]);assert.equal(rows.length,2)
 assert.equal(rows[0].actualRecord.asynchronous,true)
 assert.equal(getCurrentDayState(at(8,20),rows).next.id,'l2')
 assert.equal(getCurrentDayState(at(8,20),rows.slice(0,1)).type,'empty')
 assert.doesNotThrow(()=>validateActualTiming(asyncRecord,at(8,20)))
 assert.throws(()=>validateActualTiming({...asyncRecord,actualRunning:true},at(8,20)))
 assert.deepEqual(lessonDelayStatistics([{...asyncRecord,actualEndConfirmed:true}]),[])
 assert.equal(resolveLessonsForDate(new Date(2026,8,15,8,20),lessons,bells,[],[asyncRecord],[])[0].actualRecord,undefined)
})
test('only confirmed past facts enter statistics; malformed rows do not partly count',()=>{
 const valid={...record,actualEndConfirmed:true}
 const rows=lessonDelayStatistics([valid,record,{...valid,actualRunning:true},{...valid,type:'cancelled'},{...valid,startTime:'broken'},{...valid,endTime:'08:35'}])
 assert.equal(rows.length,1);assert.equal(rows[0].count,2);assert.equal(rows[0].late,1);assert.equal(rows[0].early,1);assert.equal(rows[0].averageDelay,11)
 assert.throws(()=>validateActualTiming(valid,at(8,20)))
 assert.doesNotThrow(()=>validateActualTiming(valid,at(8,51)))
 assert.throws(()=>validateActualTiming({...record,actualRunning:true,startTime:'09:00',endTime:'09:10'},at(8,59)))
 assert.throws(()=>validateActualTiming({...record,type:'extra'},at(9,0)))
})
test('timer progress is bounded, hours do not wrap and overdue duration increases',()=>{
 const lesson={startTime:'08:00',endTime:'09:30',plannedEndTime:'09:00'}
 assert.deepEqual(lessonTiming(lesson,at(9,5,30)),{elapsed:65.5,remaining:24.5,overtime:5.5,progress:100})
 assert.equal(lessonTiming(lesson,at(7,55)).progress,0)
})
test('quiet hours cross midnight and normalize corrupt settings without remote audio',()=>{
 const p={quietHours:true,quietStart:'22:00',quietEnd:'07:00'}
 for(const [h,m,quiet] of [[21,59,false],[22,0,true],[0,0,true],[6,59,true],[7,0,false]])assert.equal(lessonSignalsQuiet(p,at(h,m)),quiet)
 assert.equal(lessonSignalsQuiet({quiet:true},at(12,0)),true)
 assert.equal(lessonSignalsQuiet({quietHours:true,quietStart:'08:00',quietEnd:'08:00'},at(12,0)),true)
 const normalized=normalizeLessonSounds({volume:200,start:'bad',quietStart:'77:11',custom:{dataUrl:'https://tracker.invalid/a.mp3'}})
 assert.equal(normalized.volume,100);assert.equal(normalized.start,'bell');assert.equal(normalized.quietStart,'22:00');assert.equal(normalized.custom,undefined)
})
