import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {automationDateRanges,automationWeek,setAutomationWeek,isAutomationDateExcluded,validAutomationDate} from '../src/services/automationCalendar.ts'
import {autoOpenOptions,autoLessonCandidate} from '../src/services/lessonAutoOpenModel.ts'
const {dateRanges,policy,hashPolicy,createAutomationRunner}=createRequire(import.meta.url)('../electron/lesson-automation.cjs')
test('empty defaults do not apply any personal school dates',()=>{
 assert.deepEqual(autoOpenOptions({}).excludedDateRanges,[])
 assert.deepEqual(dateRanges(undefined),[])
 for(const key of ['2026-09-21','2026-10-19','2026-11-09','2026-12-07'])assert.equal(isAutomationDateExcluded(new Date(key+'T12:00:00')),false)
})
test('weeks are Monday through Sunday across month, year and daylight-saving boundaries',()=>{
 for(const [key,start,end] of [['2026-09-27','2026-09-21','2026-09-27'],['2026-10-25','2026-10-19','2026-10-25'],['2027-01-01','2026-12-28','2027-01-03']])assert.deepEqual(automationWeek(key),{start,end})
 assert.equal(validAutomationDate('2026-02-29'),false);assert.equal(validAutomationDate('2028-02-29'),true)
})
test('turning one week back on preserves adjoining paused weeks',()=>{
 const ranges=[{start:'2026-10-05',end:'2026-11-01'}],week=automationWeek('2026-10-21')
 assert.deepEqual(setAutomationWeek(ranges,week,true),[{start:'2026-10-05',end:'2026-10-18'},{start:'2026-10-26',end:'2026-11-01'}])
 assert.deepEqual(setAutomationWeek(setAutomationWeek(ranges,week,true),week,false),[{start:'2026-10-05',end:'2026-10-18'},week,{start:'2026-10-26',end:'2026-11-01'}])
 assert.deepEqual(setAutomationWeek([week],week,true),[])
 const partial=[{start:'2026-10-19',end:'2026-10-23'}];assert.deepEqual(setAutomationWeek(partial,week,false),[week]);assert.deepEqual(setAutomationWeek(partial,week,true),[])
})
test('calendar validates all exclusions; malformed data cannot silently enable a call',()=>{
 for(const input of [null,{},'2026-09-21',Array(101).fill({start:'2026-09-21',end:'2026-09-25'}),[{start:'2026-02-29',end:'2026-03-01'}],[{start:'2026-10-05',end:'2026-10-04'}],[{start:'2026-10-05T00:00',end:'2026-10-08'}]]){
  assert.throws(()=>automationDateRanges(input));assert.throws(()=>dateRanges(input));assert.throws(()=>autoOpenOptions({enabled:true,excludedDateRanges:input}))
 }
 const ranges=[{start:'2026-10-21',end:'2026-10-28'},{start:'2026-10-19',end:'2026-10-25'}];assert.deepEqual(dateRanges(ranges),automationDateRanges(ranges))
})
test('both browser links and full join skip paused dates inclusively and resume on unpaused days',()=>{
 const excludedDateRanges=[automationWeek('2026-10-19')]
 for(const mode of ['open','join']){
  const options=autoOpenOptions({enabled:true,riskAcknowledgement:1,mode,excludedDateRanges,rules:{qa:{enabled:true}}})
  for(const [key,count] of [['2026-10-18',1],['2026-10-19',0],['2026-10-25',0],['2026-10-26',1]]){
   const lesson={id:'qa',occurrenceDate:key,startTime:'08:30',endTime:'09:15',onlineUrl:'https://teams.microsoft.com/meet/qa'}
   assert.equal(autoLessonCandidate('qa',new Date(key+'T08:00:00'),[lesson],options).length,count,mode+' '+key)
  }
 }
})
test('native policy independently blocks paused weeks before scanning, launching or claiming',async()=>{
 const key='2026-10-19',now=new Date(key+'T08:30:00').getTime(),url='https://teams.microsoft.com/meet/qa'
 const permission={userId:'qa',riskAcknowledgement:1,days:[1],advanceSeconds:0,lessons:[{lessonId:'qa',url,meetingTitle:'QA',dayOfWeek:1,startTime:'08:30',camera:false,microphone:false}],excludedDateRanges:[automationWeek(key)]}
 const p=policy(permission);assert.notEqual(hashPolicy(p),hashPolicy(policy({...permission,excludedDateRanges:[]})))
 const runner=createAutomationRunner({now:()=>now,scan:()=>assert.fail('no scan'),step:()=>assert.fail('no UI input'),open:()=>assert.fail('no launch'),claim:()=>assert.fail('no claim')})
 assert.equal((await runner.begin({userId:'qa',lessonId:'qa',url,target:now,key:JSON.stringify(['qa',key,'qa'])},p)).reason,'in-person-period')
})
