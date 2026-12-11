import { test } from 'node:test'
import assert from 'node:assert/strict'
import { settleFocus, portableFocus, focusDuration, focusQueue, nextFocusTask } from '../src/services/focusModel.ts'

const session = {id:'s',userId:'u',activeUserId:'u',phase:'working',revision:0,queue:[{homeworkId:'a',title:'A',subjectId:'math',result:'pending',workMs:0},{homeworkId:'b',title:'B',subjectId:'bio',result:'pending',workMs:0}],currentId:'a',startedAt:1000,lastTickAt:1000,workMs:0,breakMs:0,awayMs:0,breaks:0,owner:'tab',leaseUntil:26000}
test('work checkpoints are immutable and assigned only to the current task',()=>{
 const before=structuredClone(session),tick=settleFocus(session,31000)
 assert.equal(tick.workMs,30000);assert.equal(tick.queue[0].workMs,30000);assert.equal(tick.queue[1].workMs,0);assert.deepEqual(session,before)
 assert.equal(settleFocus(tick,31000).workMs,30000)
})
test('breaks survive closing/reloading without being counted as work',()=>{
 const tick=settleFocus({...session,phase:'break',breaks:1},121000)
 assert.equal(tick.breakMs,120000);assert.equal(tick.currentBreakMs,120000);assert.equal(tick.workMs,0);assert.equal(tick.awayMs,0)
 const second=settleFocus({...tick,currentBreakMs:0,breaks:2},131000)
 assert.equal(second.breakMs,130000);assert.equal(second.currentBreakMs,10000)
})
test('suspend gaps never silently inflate work time',()=>{
 const tick=settleFocus(settleFocus(session,11000),3_611_000)
 assert.equal(tick.phase,'suspended');assert.equal(tick.workMs,10000);assert.equal(tick.awayMs,3600000);assert.equal(tick.pauseReason,'interrupted')
 assert.equal(settleFocus(tick,3_621_000).awayMs,3610000)
})
test('backwards wall clock pauses without negative or duplicate time',()=>{
 const tick=settleFocus({...session,workMs:15000},0)
 assert.equal(tick.phase,'suspended');assert.equal(tick.workMs,15000);assert.equal(tick.pauseReason,'clock')
 assert.equal(settleFocus(tick,1000).workMs,15000)
})
test('ready time is not a break; finished summaries never keep ticking',()=>{
 const ready=settleFocus({...session,phase:'ready'},11000)
 assert.equal(ready.awayMs,10000);assert.equal(ready.breakMs,0);assert.equal(ready.workMs,0)
 const finished={...ready,phase:'finished',endedAt:11000}
 assert.deepEqual(settleFocus(finished,10_000_000),finished)
})
test('backup/cloud copies carry progress but never a live timer lease',()=>{
 const saved=portableFocus({...session,workMs:12000})
 assert.equal(saved.phase,'suspended');assert.equal(saved.owner,undefined);assert.equal(saved.leaseUntil,0);assert.equal(saved.workMs,12000)
 assert.equal(portableFocus({...session,phase:'finished'}).phase,'finished')
})
test('debt queue excludes hidden/cancelled/submitted/done tasks and supports next-lesson priority',()=>{
 const base={userId:'u',subjectId:'math',dueDate:'2026-09-01',status:'pending',description:'A',attachments:[],personalNote:''}
 const items=[{...base,id:'a'},{...base,id:'b',subjectId:'bio',dueDate:'2026-09-02'},...['hidden','cancelled','submitted','not-required'].map(d=>({...base,id:d,debtDisposition:d})),{...base,id:'done',status:'done'}]
 const now=new Date('2026-09-09T10:00:00')
 assert.deepEqual(focusQueue(items,now,'debts').map(i=>i.id),['a','b'])
 assert.deepEqual(focusQueue(items,now,'debts',{bio:100,math:200}).map(i=>i.id),['b','a'])
 assert.equal(focusQueue(items,now).some(i=>i.id==='hidden'),true)
 assert.equal(nextFocusTask({...session,queue:session.queue.map((t,i)=>({...t,result:i?'pending':'skipped'}))}).homeworkId,'b')
})
test('duration is stable mm:ss or h:mm:ss, never 69 minutes',()=>{
 assert.equal(focusDuration(69000),'01:09');assert.equal(focusDuration(69*60000),'1:09:00');assert.equal(focusDuration(-1000),'00:00');assert.equal(focusDuration(NaN),'00:00')
})
