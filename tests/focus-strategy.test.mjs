import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFocusWorld, focusWorld, focusCountries, provinceProgress } from '../src/services/focusStrategy.ts'
import { portableFocus } from '../src/services/focusModel.ts'

const tasks = (subjectId, count) => Array.from({length:count}, (_,i) => ({homeworkId:`${subjectId}-${i}`,subjectId,title:`${subjectId} ${i}`,result:'pending',workMs:0}))

test('80 assignments create an empire, five subjects group deterministically; queue ordering does not change the world',()=>{
 const queue=[...tasks('art',40),...tasks('geo',40),...tasks('math',3),...tasks('bio',3),...tasks('it',3)]
 const world=createFocusWorld(queue,100,2),countries=focusCountries(world,queue)
 assert.equal(countries.length,3);assert.equal(countries[0].rank,'empire');assert.equal(countries[0].total,80);assert.equal(countries[0].load,'heavy')
 assert.deepEqual(createFocusWorld([...queue].reverse(),100,2).provinces.map(p=>[p.subjectId,p.countryId]),world.provinces.map(p=>[p.subjectId,p.countryId]))
 assert.equal(createFocusWorld(queue,100,NaN).regionsPerCountry,3)
})
test('only done earns territory; skip is not completion and repeated rendering cannot add points',()=>{
 const queue=tasks('math',3),world=createFocusWorld(queue,100)
 queue[0].result='done';queue[1].result='skipped'
 const progress=provinceProgress(world.provinces[0],queue)
 assert.equal(progress.done,1);assert.equal(progress.pending,1);assert.equal(progress.captured,false)
 for(let i=0;i<100;i++)assert.deepEqual(provinceProgress(world.provinces[0],queue),progress)
 assert.deepEqual(focusWorld(queue,world,100),world)
})
test('append preserves captured territory and country borders; a new subject opens an island',()=>{
 const queue=tasks('art',1),world=createFocusWorld(queue,100);queue[0].result='done'
 queue.push({...tasks('art',2)[1]},...tasks('geo',1))
 const extended=focusWorld(queue,world,100)
 assert.deepEqual(extended.provinces[0],world.provinces[0]);assert.equal(provinceProgress(extended.provinces[0],queue).captured,true)
 assert.notEqual(extended.provinces[0].countryId,extended.provinces[1].countryId)
 queue[1].result='done';assert.equal(provinceProgress(extended.provinces[0],queue).bonus,1)
 assert.deepEqual(focusWorld(queue,extended,100),extended)
})
test('portable campaigns retain borders/results but never live ownership; malformed metadata cannot fabricate captures',()=>{
 const queue=[...tasks('a',2),...tasks('b',1)],strategy=createFocusWorld(queue,100,2)
 queue[0].result='done'
 const saved=portableFocus({queue,strategy,presentation:'strategy',startedAt:100,phase:'working',owner:'tab',leaseUntil:900})
 assert.deepEqual(saved.strategy,strategy);assert.equal(saved.presentation,'strategy');assert.equal(saved.phase,'suspended');assert.equal(saved.owner,undefined)
 for(const corrupted of [null,{...strategy,provinces:[{...strategy.provinces[0],taskIds:['other-user']}]},{...strategy,provinces:[{...strategy.provinces[0],taskIds:[]}]},{...strategy,provinces:[{...strategy.provinces[0],taskIds:['a-0','a-0']}]}]){
  const repaired=focusWorld(queue,corrupted,100)
  assert.equal(focusCountries(repaired,queue).reduce((sum,c)=>sum+c.done,0),1)
 }
})
test('200 distinct subjects fit bounded groups, including an empty campaign',()=>{
 const queue=Array.from({length:200},(_,i)=>tasks('s'+i,1)[0]),world=createFocusWorld(queue,100,5)
 assert.equal(world.provinces.length,200);assert.equal(focusCountries(world,queue).length,40)
 assert.deepEqual(focusWorld(queue,world,100),world)
 assert.deepEqual(focusCountries(createFocusWorld([],100),[]),[])
})
