import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lessonEndReminderEvents,lessonEndReminderDue,normalizeLessonEndMinutes} from '../src/services/lessonEndReminders.ts'
import {settingsFile,settingsTransferPatch,transferableSettings} from '../src/services/settingsTransferModel.ts'
const date=new Date(2026,8,28,8,0), lesson={id:'test',startTime:'08:30',endTime:'09:15',subject:{nameRu:'Алгебра',nameUk:'Алгебра'}}
test('20/10/5 end reminders use effective end; selections normalize and remain opt-in',()=>{
 assert.deepEqual(normalizeLessonEndMinutes(undefined),[])
 assert.deepEqual(normalizeLessonEndMinutes([5,20,10,5]),[20,10,5])
 for(const v of [[0],[181],['5'],[1.5],{},[NaN]])assert.deepEqual(normalizeLessonEndMinutes(v),[])
 const result=lessonEndReminderEvents(lesson,date,[20,10,5],'ru')
 assert.deepEqual(result.map(e=>new Date(e.at).toTimeString().slice(0,5)),['08:55','09:05','09:10'])
 assert.equal(result[0].title,'До конца урока — 20 мин')
 assert.equal(result[0].body,'Алгебра · до 09:15')
 assert.match(lessonEndReminderEvents(lesson,date,[5],'uk')[0].title,/До кінця/)
 assert.deepEqual(lessonEndReminderEvents({...lesson,endTime:'08:40'},date,[20,10,5],'uk').map(e=>e.lead),[5])
 assert.equal(lessonEndReminderEvents(lesson,date,[44,7,1],'ru').length,3)
})
test('no reminder before lesson, invalid schedule, completed lesson, or open-ended actual timing',()=>{
 for(const update of [{endTime:'08:30'},{startTime:'bad'},{endTime:'24:00'},{actualRecord:{actualRunning:true}},{actualRecord:{actualEndConfirmed:true}}])assert.deepEqual(lessonEndReminderEvents({...lesson,...update},date,[20,10,5],'ru'),[])
 const [event]=lessonEndReminderEvents(lesson,date,[5],'ru')
 assert.equal(lessonEndReminderDue(event,event.at-1),false)
 assert.equal(lessonEndReminderDue(event,event.at),true)
 assert.equal(lessonEndReminderDue(event,event.at+20000),true)
 assert.equal(lessonEndReminderDue(event,event.at+39000),true)
 assert.equal(lessonEndReminderDue(event,event.at+89999),true)
 assert.equal(lessonEndReminderDue(event,event.at+90000),false)
 assert.equal(lessonEndReminderDue(event,event.end),false)
})
test('universal settings import/export preserves chosen intervals, rejects malformed values',()=>{
 const file=settingsFile({lessonEndReminderMinutes:[10,20,5,10]},['notifications'])
 assert.deepEqual(settingsTransferPatch(file.settings,['notifications']).lessonEndReminderMinutes,[20,10,5])
 assert.deepEqual(transferableSettings({lessonEndReminderMinutes:[-1]}).skipped,['lessonEndReminderMinutes'])
 assert.deepEqual(settingsTransferPatch({lessonEndReminderMinutes:[]},['notifications']).lessonEndReminderMinutes,[])
})
