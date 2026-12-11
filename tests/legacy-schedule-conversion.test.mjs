import {test} from 'node:test'
import assert from 'node:assert/strict'
import {convertLegacySchedule} from '../scripts/convert-legacy-schedule.mjs'
const fixture=()=>({version:2,schedules:[{id:'s',userId:'u',active:true,name:'Test'}],scheduleLessons:[{id:'l',userId:'u',scheduleId:'s',dayOfWeek:1,lessonNumber:1,subjectId:'algebra',teacher:'QA',color:'#7669f3',isActive:true,online:true,onlineUrl:'',note:'https://example.org/lesson'}],bellSchedules:[{id:'b',userId:'u',active:true,shift:1,nameUk:'Перша зміна'}],bellPeriods:[{id:'p',userId:'u',templateId:'b',lessonNumber:1,startTime:'08:00',endTime:'08:40'}],scheduleExceptions:[],schoolCalendar:[],schoolEvents:[]})
test('legacy conversion preserves lessons, bells and link stored in notes; strips profile identity',()=>{
 const input=fixture(),before=structuredClone(input),{package:p,summary}=convertLegacySchedule(input)
 assert.deepEqual(input,before);assert.equal(p.version,3);assert.equal(p.lessons[0].url,'https://example.org/lesson');assert.equal(p.lessons[0].teacher,'QA');assert.equal(p.subjects[0].name,'Алгебра');assert.equal(summary.promotedNotes,1);assert.equal(JSON.stringify(p).includes('userId'),false)
})
test('converter refuses loss of exceptions, custom unknown subjects and non-link notes',()=>{
 for(const change of [p=>p.scheduleExceptions.push({userId:'u'}),p=>p.scheduleLessons[0].subjectId='unknown',p=>p.scheduleLessons[0].note='Remember this',p=>p.scheduleLessons[0].note='javascript:alert(1)',p=>p.schoolEvents.push({userId:'u',type:'personal'}),p=>p.scheduleLessons[0].meal=true,p=>p.scheduleLessons[0].userId='other',p=>p.bellPeriods[0].endTime='07:00']){
  const p=fixture();change(p);assert.throws(()=>convertLegacySchedule(p))
 }
})
