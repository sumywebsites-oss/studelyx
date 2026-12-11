import test from 'node:test'
import assert from 'node:assert/strict'
import {daypartTransition} from '../src/services/daypartModel.ts'
import {normalizeFolders,reorderBooks} from '../src/services/libraryOrganizationModel.ts'
test('daypart boundaries, startup/sleep/backwards/duplicate guards',()=>{
 for(const [hour,part] of [[6,'morning'],[11,'day'],[18,'evening'],[22,'night']]){
  const now=new Date(2026,9,12,hour,0,3),before=new Date(now.getTime()-15000)
  assert.equal(daypartTransition(before,now)?.part,part)
  assert.equal(daypartTransition(now,now),undefined)
  assert.equal(daypartTransition(new Date(now.getTime()-120000),now),undefined)
  assert.equal(daypartTransition(now,before),undefined)
 }
 assert.equal(daypartTransition(new Date(2026,9,12,23,59,50),new Date(2026,9,13,0)),undefined)
})
test('manual reorder preserves hidden slots and handles stale/new books',()=>{
 assert.deepEqual(reorderBooks(['a','x','b','c'],[],['a','b','c'],'a','c'),['b','x','c','a'])
 assert.deepEqual(reorderBooks(['a','b','c'],['deleted','c','a'],['c','a','b'],'b','c'),['b','c','a'])
 assert.deepEqual(reorderBooks(['a','b'],[],['a','b'],'unknown','a'),['a','b'])
})
test('folder normalization, one folder per answer, malformed old data',()=>{
 assert.deepEqual(normalizeFolders(null),[])
 assert.deepEqual(normalizeFolders([{id:'a',name:' Algebra ',answerIds:['1','1']},{id:'b',name:'Geometry',answerIds:['1','2',4]},{id:'b',name:'Duplicate'},{id:'c',name:' '}]),[{id:'a',name:'Algebra',answerIds:['1']},{id:'b',name:'Geometry',answerIds:['2']}])
})
