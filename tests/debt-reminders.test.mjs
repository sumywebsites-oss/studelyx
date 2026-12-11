import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT_DEBT_REMINDERS, debtDigest, debtReminderDue, debtReminderPreferences, validDebtReminders} from '../src/services/debtReminderModel.ts'
import {homeworkUrgency, homeworkUrgencyLabel} from '../src/services/homeworkUrgency.ts'
const prefs={...DEFAULT_DEBT_REMINDERS,enabled:true},now=new Date('2026-09-10T18:00:00')
const hw=(overrides={})=>({id:'one',userId:'u',subjectId:'math',description:'Test',dueDate:'2026-09-01',status:'pending',attachments:[],...overrides})

test('debt preferences default off and reject malformed imported opt-in',()=>{
 for(const value of [undefined,null,{},'true',{...prefs,time:'25:00'},{...prefs,everyDays:2},{...prefs,minimumAgeDays:-1},{...prefs,enabled:'true'}]){
  assert.equal(validDebtReminders(value),false);assert.equal(debtReminderPreferences(value).enabled,false)
 }
 assert.deepEqual(debtReminderPreferences(prefs),prefs)
 assert.notEqual(debtReminderPreferences(prefs),prefs)
})
test('digest starts after local time, at most once per frequency; no replay of missed days',()=>{
 assert.equal(debtReminderDue(prefs,undefined,new Date('2026-09-10T17:59:59')),false)
 assert.equal(debtReminderDue(prefs,undefined,now),true)
 assert.equal(debtReminderDue(prefs,'2026-09-10',now),false)
 assert.equal(debtReminderDue(prefs,'2026-10-01',now),false)
 assert.equal(debtReminderDue(prefs,'2020-01-01',now),true)
 assert.equal(debtReminderDue({...prefs,enabled:false},undefined,now),false)
 assert.equal(debtReminderDue(prefs,undefined,new Date('bad')),false)
 assert.equal(debtReminderDue(prefs,'2026-02-31',now),true)
 for(const everyDays of [1,3,7]){
  const last=new Date(now);last.setDate(last.getDate()-everyDays)
  const key=last.getFullYear()+'-'+String(last.getMonth()+1).padStart(2,'0')+'-'+String(last.getDate()).padStart(2,'0')
  assert.equal(debtReminderDue({...prefs,everyDays},key,now),true)
  const before=new Date(now);before.setDate(before.getDate()-1)
  assert.equal(debtReminderDue({...prefs,everyDays},key,before),false)
 }
})
test('calendar frequency survives spring and autumn DST transitions',()=>{
 assert.equal(debtReminderDue(prefs,'2026-03-28',new Date('2026-03-29T18:00:00')),true)
 assert.equal(debtReminderDue(prefs,'2026-10-24',new Date('2026-10-25T17:59:00')),false)
 assert.equal(debtReminderDue({...prefs,everyDays:3},'2026-03-27',new Date('2026-03-30T18:00:00')),true)
})
test('urgency has gentle derived levels, with precise boundary and no status edits',()=>{
 const today=hw({dueDate:'2026-09-10'}),soon=hw({dueDate:'2026-09-11',dueTime:'12:00'}),original=JSON.stringify([today,soon])
 assert.equal(homeworkUrgency(today,now),'today');assert.equal(homeworkUrgency(soon,now),'soon')
 assert.equal(homeworkUrgency(hw({dueDate:'2026-09-13'}),now),undefined)
 assert.equal(homeworkUrgency(hw({dueDate:'2026-09-10',dueTime:'18:00'}),now),'today')
 assert.equal(homeworkUrgency(hw({dueDate:'2026-09-10',dueTime:'17:59'}),now),'overdue')
 assert.equal(homeworkUrgency(hw({externalDueDateTime:'2026-09-07T15:00:00Z'}),now),'late')
 assert.equal(homeworkUrgency(hw({dueDate:'2026-08-01'}),now),'old')
 assert.equal(JSON.stringify([today,soon]),original)
 for(const status of ['done','none','archived'])assert.equal(homeworkUrgency(hw({status}),now),undefined)
 for(const debtDisposition of ['cancelled','submitted','not-required','hidden'])assert.equal(homeworkUrgency(hw({debtDisposition}),now),undefined)
 assert.equal(homeworkUrgency(hw({dueDate:'bad'}),now),undefined)
 assert.notEqual(homeworkUrgencyLabel('old','uk'),homeworkUrgencyLabel('old','ru'))
})
test('digest excludes completed/dispositions/invalid/future and honors elapsed age',()=>{
 const items=[hw(),hw({id:'recent',dueDate:'2026-09-10',dueTime:'17:00',kind:'classwork'}),...['done','none','archived'].map(status=>hw({status})),...['cancelled','submitted','not-required','hidden'].map(debtDisposition=>hw({debtDisposition})),hw({dueDate:'bad'}),hw({dueDate:'2026-09-11'})]
 assert.equal(debtDigest(items,[],{},prefs,now,'uk').count,2)
 assert.equal(debtDigest(items,[],{},{...prefs,minimumAgeDays:3},now,'uk').count,1)
 assert.equal(debtDigest(items,[],{},{...prefs,minimumAgeDays:14},now,'uk'),undefined)
 assert.equal(debtDigest([],[],{},prefs,now,'uk'),undefined)
})
test('digest names only an actual upcoming lesson of a debt subject, not an invented tomorrow',()=>{
 const subjects=[{id:'math',nameUk:'Алгебра',nameRu:'Алгебра'}]
 const digest=debtDigest([hw()],subjects,{math:new Date('2026-09-11T08:00:00').getTime()},prefs,now,'uk')
 assert.match(digest.body,/Алгебра — завтра, 08:00/);assert.equal(digest.actionPath,'/homework?filter=overdue')
 for(const upcoming of [{},{math:now.getTime()-1},{other:now.getTime()+1}])assert.doesNotMatch(debtDigest([hw()],subjects,upcoming,prefs,now,'uk').body,/урок|завтра/)
})
