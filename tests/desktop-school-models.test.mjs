import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lessonMeal} from '../src/services/lessonMeal.ts'
import {textReadability} from '../src/services/textReadability.ts'

const at=(h,m,s=0)=>new Date(2026,8,8,h,m,s) // Tuesday
const breakfast={id:'a',title:'Сніданок',days:[2],startTime:'09:30',endTime:'09:40'}
const lunch={id:'b',title:'Обід',days:[2],startTime:'12:00',endTime:'12:30'}
const prefs={showMeals:true,meals:[lunch,breakfast]}
test('meal card picks the nearest interval, then the active meal, then the next',()=>{
  assert.deepEqual([lessonMeal(at(9,0),prefs,true).id,lessonMeal(at(9,0),prefs,true).active],['a',false])
  assert.equal(lessonMeal(at(9,30),prefs,true).active,true)
  assert.equal(lessonMeal(at(9,39,59),prefs,true).id,'a')
  assert.equal(lessonMeal(at(9,40),prefs,true).id,'b')
  assert.equal(lessonMeal(at(12,30),prefs,true),undefined)
  assert.deepEqual(prefs.meals,[lunch,breakfast],'no mutation of stored ordering')
})
test('meals are hidden on non-teaching days, other weekdays or when disabled',()=>{
  assert.equal(lessonMeal(at(9,0),prefs,false),undefined)
  assert.equal(lessonMeal(at(9,0),{...prefs,showMeals:false},true),undefined)
  assert.equal(lessonMeal(new Date(2026,8,9,9),prefs,true),undefined)
  assert.equal(lessonMeal(new Date('invalid'),prefs,true),undefined)
  assert.equal(lessonMeal(at(9,0),undefined,true),undefined)
  assert.equal(lessonMeal(new Date(2026,8,13,9),{meals:[{...breakfast,days:[7]}]},true).id,'a')
})
test('invalid or backwards meal intervals never become an active meal',()=>{
  for(const [startTime,endTime] of [['25:00','25:30'],['12:00','12:00'],['12:30','12:00'],['9:30','10:00']]) {
    assert.equal(lessonMeal(at(8,0),{meals:[{...breakfast,startTime,endTime}]},true),undefined)
  }
})
test('readability controls real weight/spacing, keeps explicit bold and migrates legacy sharp',()=>{
  assert.deepEqual(textReadability('legible'),{mode:'legible',weight:500,letterSpacing:'0.01em',rendering:'optimizeLegibility'})
  assert.equal(textReadability('legible',true).weight,700)
  assert.deepEqual(textReadability('sharp'),textReadability('balanced'))
  assert.deepEqual(textReadability(undefined),textReadability('balanced'))
  assert.equal(textReadability('balanced').letterSpacing,'normal')
})
