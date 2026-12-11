import {test} from 'node:test'
import assert from 'node:assert/strict'
import {findHomeworkLesson,sameHomeworkLesson} from '../src/services/homeworkLessonDeadline.ts'
import {homeworkCalendarDate,homeworkCalendarTime,homeworkOnCalendar} from '../src/services/homeworkCalendar.ts'
import {homeworkExcerpt,homeworkPatch} from '../src/services/homeworkModel.ts'
import {homeworkDeadline} from '../src/services/homeworkOverview.ts'
import {focusStatistics} from '../src/services/focusStatistics.ts'
const period=(id,n,start,end)=>({id,userId:'u',templateId:'b',lessonNumber:n,startTime:start,endTime:end})
const lesson=(id,day,n,subjectId='math')=>({id,userId:'u',scheduleId:'s',dayOfWeek:day,lessonNumber:n,subjectId,isActive:true})
const context={lessons:[lesson('m1',1,1),lesson('m2',1,2),lesson('t',2,1)],periods:[period('p1',1,'08:00','08:40'),period('p2',2,'08:50','09:30')],subjects:[],exceptions:[],calendar:[],events:[],activeTemplateId:'b'}
const anchor=new Date(2026,8,7,8,10).toISOString()
test('next lesson means the next unstarted occurrence, including a double lesson',()=>{
 const target=findHomeworkLesson('math',anchor,context)
 assert.equal(target.lessonId,'m2');assert.equal(target.date,'2026-09-07');assert.equal(target.time,'08:50')
 assert.equal(findHomeworkLesson('math',new Date(2026,8,7,8,50).toISOString(),context).lessonId,'t')
})
test('cancellations, replacement subjects, vacations and missing bells affect the same resolver',()=>{
 const cancelled={...context,exceptions:[{date:'2026-09-07',lessonNumber:2,type:'cancelled'}]}
 assert.equal(findHomeworkLesson('math',anchor,cancelled).date,'2026-09-08')
 assert.equal(findHomeworkLesson('bio',anchor,{...context,exceptions:[{date:'2026-09-07',lessonNumber:2,type:'changed',replacementSubjectId:'bio'}]}).lessonId,'m2')
 assert.equal(findHomeworkLesson('math',anchor,{...context,events:[{type:'vacation',startDate:'2026-09-07',endDate:'2026-09-15'}]}).date,'2026-09-21')
 assert.equal(findHomeworkLesson('math',anchor,{...context,periods:[]}),undefined)
 assert.equal(findHomeworkLesson('math','invalid',context),undefined)
})
test('date-specific bells and year boundaries resolve exact clock time',()=>{
 const result=findHomeworkLesson('math',anchor,{...context,periods:[...context.periods,{...period('short',2,'09:10','09:40'),templateId:'short'}],calendar:[{date:'2026-09-07',type:'shortened',bellScheduleId:'short'}]})
 assert.equal(result.time,'09:10')
 assert.equal(findHomeworkLesson('math',new Date(2026,11,31,12).toISOString(),context).date,'2027-01-04')
})
test('a saved occurrence never rolls forward merely because today changed',()=>{
 const target=findHomeworkLesson('math',anchor,context)
 const item={dueDate:target.date,dueTime:target.time,dueRule:target}
 const before=homeworkDeadline(item)
 assert.ok(before<new Date(2027,0,1).getTime());assert.equal(homeworkDeadline(item),before)
 assert.equal(sameHomeworkLesson(target,findHomeworkLesson('math',target.after,context)),true)
 assert.equal(sameHomeworkLesson(target,{...target,time:'09:00'}),false)
})
test('calendar and countdown share Teams timezone and exact time; no invented time for date-only tasks',()=>{
 const item={dueDate:'2026-09-08',dueTime:'20:00',externalDueDateTime:'2026-09-08T23:30:00Z',status:'pending'}
 const expected=new Date(item.externalDueDateTime)
 assert.equal(homeworkCalendarDate(item),`${expected.getFullYear()}-${String(expected.getMonth()+1).padStart(2,'0')}-${String(expected.getDate()).padStart(2,'0')}`)
 assert.equal(homeworkCalendarTime(item),`${String(expected.getHours()).padStart(2,'0')}:${String(expected.getMinutes()).padStart(2,'0')}`)
 assert.equal(homeworkCalendarTime({dueDate:'2026-09-08'}),undefined)
 assert.equal(homeworkCalendarTime({dueDate:'2026-09-08',dueTime:'23:59'}),'23:59')
 assert.equal(homeworkOnCalendar({...item,debtDisposition:'cancelled'}),false);assert.equal(homeworkOnCalendar({...item,status:'done'}),true)
})
test('list does not repeat headings; full stored instructions remain untouched',()=>{
 const item={title:'Фінансова стійкість',description:'Фінансова стійкість Виконати вправу'},before=JSON.stringify(item)
 assert.equal(homeworkExcerpt(item),'Виконати вправу');assert.equal(JSON.stringify(item),before)
 assert.equal(homeworkExcerpt({description:'Географія'}),'')
 assert.equal(homeworkExcerpt({description:'Тема\nВиконати завдання'}),'Виконати завдання')
})
test('manual mode clears the link, next-lesson mode delegates date validation, Teams remains read-only',()=>{
 const draft={subjectId:'math',bookId:'',title:'Topic',description:'Do',pages:'',paragraphs:'',exercise:'',assignedDate:'2026-09-07',dueDate:'',dueTime:'',kind:'homework',status:'pending',personalNote:'',links:[],deadlineMode:'next-lesson'}
 assert.equal(homeworkPatch(draft).dueDate,undefined)
 assert.equal(homeworkPatch({...draft,deadlineMode:'fixed',dueDate:'2026-09-09'},{status:'pending',dueRule:{}}).dueRule,undefined)
 assert.equal(Object.hasOwn(homeworkPatch({...draft,deadlineMode:'fixed',dueDate:'2026-09-09'},{origin:'microsoft-teams',status:'pending'}),'dueRule'),false)
})
test('Focus statistics count only finished sessions, attributed to completion day without invented splits',()=>{
 const base={phase:'finished',startedAt:new Date(2026,8,7,23).getTime(),endedAt:new Date(2026,8,8,1).getTime(),workMs:60000,breakMs:30000,queue:[{result:'done'},{result:'pending'}]}
 const days=focusStatistics([base,{...base,phase:'working'},{...base,endedAt:new Date(2025,0,1).getTime()}],new Date(2026,8,9),7)
 assert.equal(days.find(d=>d.date==='2026-09-07').workMs,0)
 assert.deepEqual(days.find(d=>d.date==='2026-09-08'),{date:'2026-09-08',workMs:60000,breakMs:30000,completed:1,sessions:1})
})
