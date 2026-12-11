import {test} from 'node:test'
import assert from 'node:assert/strict'
import {HOMEWORK_FILTERS,filterHomework,homeworkCounts,homeworkWeek,parseHomeworkFilter} from '../src/services/homeworkOverview.ts'
import {dashboardHomeworkSize,dashboardHomeworkSummary} from '../src/services/dashboardHomework.ts'
import {homeworkOnCalendar} from '../src/services/homeworkCalendar.ts'
const task=(id,props={})=>({id,userId:'u',subjectId:'math',status:'pending',dueDate:'2026-09-10',...props})
const now=new Date(2026,8,9,10)
const items=[task('p'),task('work',{status:'progress'}),task('legacy',{status:'todo'}),task('done',{status:'done'}),task('archived',{status:'archived',debtDisposition:'submitted'}),task('none',{status:'none'}),task('hidden',{debtDisposition:'hidden',dueDate:'2026-09-07'}),task('cancelled',{debtDisposition:'cancelled'}),task('not-required',{debtDisposition:'not-required'}),task('submitted',{debtDisposition:'submitted'}),task('done-but-cancelled',{status:'done',debtDisposition:'cancelled'})]
test('all counter values equal their actual filter, including legacy and debt exceptions',()=>{
 const counts=homeworkCounts(items,now)
 assert.equal(counts.active,4);assert.equal(counts.pending,3);assert.equal(counts.progress,1)
 assert.equal(counts.done,2);assert.equal(counts.archived,1);assert.equal(counts.overdue,0)
 for(const key of HOMEWORK_FILTERS)assert.equal(counts[key],filterHomework(items,key,now).length,key)
 assert.equal(counts.pending+counts.progress,counts.active)
 assert.ok(counts.active+counts.done+counts.archived<counts.all,'unassigned/cancelled records stay visible under All, not active or done')
})

test('calendar and completion totals agree on submitted, archived and cancelled tasks',()=>{
 const counts=homeworkCounts(items,now),shown=items.filter(homeworkOnCalendar)
 assert.equal(shown.length,counts.active+counts.done)
 assert.ok(shown.some(h=>h.id==='submitted'))
 assert.ok(shown.some(h=>h.id==='hidden'),'hidden debt stays on the study calendar')
 for(const id of ['archived','none','cancelled','not-required','done-but-cancelled'])assert.ok(!shown.some(h=>h.id===id),id)
})
test('this week is Monday–Sunday, includes unfinished earlier days and handles a year boundary',()=>{
 const year=new Date(2027,0,1,12)
 assert.deepEqual(homeworkWeek(year),{start:'2026-12-28',end:'2027-01-03'})
 const dates=['2026-12-27','2026-12-28','2027-01-01','2027-01-02','2027-01-03','2027-01-04']
 const sample=dates.map(d=>task(d,{dueDate:d}))
 assert.deepEqual(filterHomework(sample,'week',year).map(h=>h.id),dates.slice(1,5))
 assert.deepEqual(filterHomework(sample,'tomorrow',year).map(h=>h.id),['2027-01-02'])
 assert.deepEqual(homeworkWeek(new Date(2027,0,3,23,59)),{start:'2026-12-28',end:'2027-01-03'})
})
test('period filters use the resolved local Teams timestamp and exclude completed work',()=>{
 const due=new Date(2026,8,10,0,30).toISOString()
 const sample=[task('external',{dueDate:'2026-09-09',externalDueDateTime:due}),task('done',{status:'done'}),task('bad',{dueDate:'bad'}),task('today',{dueDate:'2026-09-09',dueTime:'08:00'})]
 assert.deepEqual(filterHomework(sample,'tomorrow',now).map(h=>h.id),['external'])
 assert.deepEqual(filterHomework(sample,'today',now).map(h=>h.id),['today'])
 assert.equal(homeworkCounts(sample,now).week,2)
})
test('tomorrow is a local calendar date across DST, not an elapsed 24-hour range',()=>{
 // Run this suite with TZ=Europe/Kyiv as well as the host default.
 const before=new Date(2026,9,24,23,30),next=new Date(2026,9,25,23,30)
 const sample=[task('dst',{dueDate:'2026-10-25',externalDueDateTime:next.toISOString()}),task('next',{dueDate:'2026-10-26'})]
 assert.deepEqual(filterHomework(sample,'tomorrow',before).map(h=>h.id),['dst'])
})
test('dashboard totals share list semantics and never mutate statuses or deadlines',()=>{
 const sample=[...items,task('debt',{dueDate:'2026-09-06',subjectId:'history'}),task('late',{dueDate:'2026-09-08',subjectId:'bio'})],before=structuredClone(sample)
 const summary=dashboardHomeworkSummary(sample,now)
 assert.deepEqual(summary.counts,homeworkCounts(sample,now));assert.equal(summary.oldestDebt.id,'debt');assert.equal(summary.debtDays,2)
 assert.equal(summary.nearest.id,'debt');assert.equal(summary.progress,25)
 assert.deepEqual(summary.subjects,[{id:'history',count:1},{id:'math',count:4},{id:'bio',count:1}]);assert.deepEqual(sample,before)
})
test('widget detail uses both width and height; a wide short card remains small',()=>{
 assert.equal(dashboardHomeworkSize(800,144,true),'small')
 assert.equal(dashboardHomeworkSize(200,600,true),'small')
 assert.equal(dashboardHomeworkSize(330,300,true),'normal')
 assert.equal(dashboardHomeworkSize(600,450,true),'large')
 assert.equal(dashboardHomeworkSize(600,450,true,'normal'),'large','old width-only metadata cannot cap a tall canvas card')
 assert.equal(dashboardHomeworkSize(180,144,true,'large'),'small')
 assert.equal(dashboardHomeworkSize(380,0,false,'large'),'large','flow/mobile cards grow to fit content')
 assert.equal(dashboardHomeworkSize(380,0,false),'normal')
})
test('empty and completed-only dashboards are finite; URL filters are allowlisted',()=>{
 assert.equal(dashboardHomeworkSummary([],now).progress,0)
 assert.equal(dashboardHomeworkSummary([task('done',{status:'done'})],now).progress,100)
 for(const key of HOMEWORK_FILTERS)assert.equal(parseHomeworkFilter(key),key)
 for(const key of [null,'','<script>','unknown'])assert.equal(parseHomeworkFilter(key),'active')
})
