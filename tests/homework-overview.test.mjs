import { test } from 'node:test'
import assert from 'node:assert/strict'
import { homeworkDeadline, homeworkOverdue, homeworkCounts, filterHomework } from '../src/services/homeworkOverview.ts'

const task=(id,values={})=>({id,userId:'qa',subjectId:'math',status:'pending',dueDate:'2026-09-08',...values})
const now=new Date(2026,8,8,10,30)
test('date-only work expires at local end of day; explicit time and Teams timestamp take precedence',()=>{
  assert.equal(homeworkOverdue(task('a'),now),false)
  assert.equal(homeworkOverdue(task('a'),new Date(2026,8,9)),true)
  assert.equal(homeworkOverdue(task('a',{dueTime:'10:00'}),now),true)
  assert.equal(homeworkOverdue(task('a',{dueTime:'11:00'}),now),false)
  const external=new Date(2026,8,8,9).toISOString()
  assert.equal(homeworkDeadline(task('a',{dueTime:'20:00',externalDueDateTime:external})),Date.parse(external))
})
test('completed, archived and not-assigned work never counts as debt',()=>{
  const items=['pending','progress','done','archived','none'].map((status,i)=>task(String(i),{status,dueDate:'2026-09-07'}))
  assert.deepEqual(homeworkCounts(items,now),{all:5,active:2,pending:1,progress:1,overdue:2,today:0,tomorrow:0,week:2,done:1,archived:1})
  assert.deepEqual(filterHomework(items,'overdue',now).map(i=>i.status),['pending','progress'])
})
test('subject scope and classwork retain independent totals; today includes late work for today',()=>{
  const items=[task('a'),task('b',{dueTime:'09:00',kind:'classwork'}),task('c',{subjectId:'english'}),task('d',{status:'done'})]
  assert.deepEqual(homeworkCounts(items.filter(i=>i.subjectId==='math'),now),{all:3,active:2,pending:2,progress:0,overdue:1,today:2,tomorrow:0,week:2,done:1,archived:0})
  assert.deepEqual(filterHomework(items,'today',now).map(i=>i.id),['b','a','c'])
})
test('deadline sorting is stable and immutable; missing dates stay last in both directions',()=>{
  const items=[task('c',{dueDate:'2026-09-09'}),task('a',{dueTime:'08:00'}),task('missing',{dueDate:''}),task('b',{dueTime:'08:00'})]
  const before=structuredClone(items)
  assert.deepEqual(filterHomework(items,'all',now).map(i=>i.id),['a','b','c','missing'])
  assert.deepEqual(filterHomework(items,'all',now,'deadline-desc').map(i=>i.id),['c','a','b','missing'])
  assert.deepEqual(items,before)
  assert.equal(homeworkOverdue(task('bad',{dueDate:'garbage',externalDueDateTime:'invalid'}),now),false)
})
