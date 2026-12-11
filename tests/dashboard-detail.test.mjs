import test from 'node:test'
import assert from 'node:assert/strict'
import {dashboardCapacity,resolveDashboardDetail} from '../src/services/dashboardDetail.ts'
import {dashboardForecast} from '../src/services/dashboardForecast.ts'
import {normalizeDashboardCanvas} from '../src/services/dashboardCanvas.ts'
test('detail respects width and height, not width alone',()=>{
 for(const [id,w,h] of [['date',350,430],['time',310,245],['weather',340,340],['homework',380,355]]){
  assert.equal(dashboardCapacity(id,w,h),'large');assert.notEqual(dashboardCapacity(id,w,h-1),'large');assert.notEqual(dashboardCapacity(id,w-1,h),'large')
 }
 assert.equal(dashboardCapacity('date',500,80),'small');assert.equal(dashboardCapacity('date',500,500,false),'normal');assert.equal(dashboardCapacity('date',NaN,500),'small')
})
test('manual detail can simplify large cards but cannot force overflow in tiny ones',()=>{
 assert.equal(resolveDashboardDetail('minimal','large'),'small');assert.equal(resolveDashboardDetail('normal','large'),'normal');assert.equal(resolveDashboardDetail('detailed','small'),'small');assert.equal(resolveDashboardDetail('auto','large'),'large');assert.equal(resolveDashboardDetail(undefined,'normal'),'normal')
 const canvas=normalizeDashboardCanvas({styles:{date:{detail:'invalid'},time:{detail:'minimal'},weather:{detail:'detailed'}}});assert.equal(canvas.styles.date.detail,'auto');assert.equal(canvas.styles.time.detail,'minimal');assert.deepEqual(normalizeDashboardCanvas(JSON.parse(JSON.stringify(canvas))),canvas)
})
test('content scale is independent, bounded and preserved by canvas serialization',()=>{
 const canvas=normalizeDashboardCanvas({styles:{lesson:{contentScale:130},date:{contentScale:999},time:{contentScale:0},weather:{contentScale:'bad'}}})
 assert.equal(canvas.styles.lesson.contentScale,130);assert.equal(canvas.styles.date.contentScale,150);assert.equal(canvas.styles.time.contentScale,75);assert.equal(canvas.styles.weather.contentScale,100)
 assert.deepEqual(normalizeDashboardCanvas(JSON.parse(JSON.stringify(canvas))),canvas)
})
test('forecast starts in API local hour, filters corrupt entries and caps output',()=>{
 const time=Array.from({length:12},(_,i)=>`2026-10-06T${String(i+7).padStart(2,'0')}:00`)
 const result=dashboardForecast({current:{time:'2026-10-06T10:15'},hourly:{time,temperature_2m:time.map(()=>12),weather_code:time.map(()=>3),is_day:time.map(()=>1)},daily:{time:['2026-10-06','2026-10-07','2026-10-08'],temperature_2m_min:[9,null,15],temperature_2m_max:[14,13,10],weather_code:[2,3,0]}})
 assert.equal(result.hours.length,6);assert.equal(result.hours[0].time,'2026-10-06T10:00');assert.equal(result.days.length,1);assert.deepEqual(dashboardForecast(null),{hours:[],days:[]});assert.deepEqual(dashboardForecast({hourly:{time:'bad'}}),{hours:[],days:[]})
})
