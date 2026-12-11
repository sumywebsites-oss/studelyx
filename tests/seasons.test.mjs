import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calendarSeason, seasonLabel,dashboardGreetingKey} from '../src/services/seasons.ts'
import {weatherAtmosphere} from '../src/services/weatherAtmosphere.ts'
import {transferableSettings, settingsTransferPatch} from '../src/services/settingsTransferModel.ts'
test('calendar seasons cover every month and local year transitions', () => {
  const expected=['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter']
  expected.forEach((season,month) => assert.equal(calendarSeason(new Date(2026,month,1)),season))
  assert.equal(calendarSeason(new Date(2026,11,31,23,59)),'winter')
  assert.equal(calendarSeason(new Date(2027,0,1,0,0)),'winter')
  for (const locale of ['uk','ru','en','de','es']) for (const season of new Set(expected)) assert.ok(seasonLabel(season,locale))
})
test('season preference is validated and belongs to appearance transfer', () => {
  assert.equal(transferableSettings({seasonalDecorations:false}).groups.appearance.seasonalDecorations,false)
  assert.equal(transferableSettings({seasonalDecorations:'false'}).groups.appearance.seasonalDecorations,undefined)
  assert.equal(settingsTransferPatch({seasonalDecorations:false},['appearance']).seasonalDecorations,false)
  assert.throws(()=>settingsTransferPatch({seasonalDecorations:false},['schedule']))
})

test('greeting follows civil time while darkness follows weather, including midnight and dawn',()=>{
 for(const [hour,minute,key,effect] of [[0,6,'goodNight','stars'],[5,59,'goodNight','stars'],[6,0,'goodMorning','autumn'],[10,59,'goodMorning','autumn'],[11,0,'goodDay','autumn'],[18,0,'goodEvening','autumn'],[20,0,'goodEvening','stars'],[23,59,'goodNight','stars']]){
  const now=new Date(2026,8,27,hour,minute),a=weatherAtmosphere('autumn',undefined,now)
  assert.equal(dashboardGreetingKey(now,a.night),'home.'+key);assert.equal(a.effect,effect)
 }
 const night=new Date(2026,8,27,0,6),snapshot={code:0,night:false,at:night.getTime()}
 assert.deepEqual(weatherAtmosphere('autumn',snapshot,night),{night:true,effect:'stars'},'midnight beats inconsistent daytime flag')
 for(const [code,effect] of [[61,'rain'],[75,'winter'],[45,'fog'],[48,'fog'],[95,'thunder'],[96,'thunder'],[99,'thunder']])assert.deepEqual(weatherAtmosphere('autumn',{...snapshot,code},night),{night:true,effect})
 for(const hour of [18,19,20,21])assert.equal(dashboardGreetingKey(new Date(2026,9,12,hour),true),'home.goodEvening','sunset is not a night greeting')
 for(const season of ['winter','spring','summer','autumn'])assert.equal(weatherAtmosphere(season,undefined,night).effect,'stars')
 const day=new Date(2026,8,27,12);assert.equal(weatherAtmosphere('autumn',{...snapshot,night:true},day).night,false,'expired night weather is ignored')
})
