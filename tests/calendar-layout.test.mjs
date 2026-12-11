import {test} from 'node:test'
import assert from 'node:assert/strict'
import {arrangeCalendarEntries} from '../src/services/calendarLayout.ts'

test('touching calendar intervals use one column',()=>{
  const output=arrangeCalendarEntries([{id:'a',start:480,end:520},{id:'b',start:520,end:550}])
  assert.deepEqual(output.map(e=>[e.column,e.columns]),[[0,1],[0,1]])
})
test('overlapping events get separate columns without mutating the input',()=>{
  const input=[{id:'a',start:480,end:550},{id:'b',start:490,end:510},{id:'c',start:510,end:570},{id:'d',start:600,end:640}],before=structuredClone(input)
  const result=arrangeCalendarEntries(input)
  assert.deepEqual(result.map(e=>[e.column,e.columns]),[[0,2],[1,2],[1,2],[0,1]])
  assert.deepEqual(input,before)
})
test('calendar layout tolerates invalid intervals and bounds complete-day entries',()=>{
  const result=arrangeCalendarEntries([{id:'bad',start:0,end:0},{id:'nan',start:NaN,end:0},{id:'full',start:0,end:1440},{id:'lesson',start:480,end:520}])
  assert.equal(result.length,2);assert.equal(result[0].columns,2)
})
test('dense calendar fixtures never overlap within the same lane',()=>{
  const input=Array.from({length:120},(_,i)=>({id:String(i),start:(i*37)%600,end:(i*37)%600+20+(i*13)%90}))
  const result=arrangeCalendarEntries(input)
  for(const a of result)for(const b of result)if(a!==b&&a.start<b.end&&b.start<a.end){assert.notEqual(a.column,b.column);assert.equal(a.columns,b.columns)}
})
