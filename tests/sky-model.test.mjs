import assert from 'node:assert/strict'
import {test} from 'node:test'
import {parseSolar,solarStatus,skyDate,skyTime,moonState,moonPath} from '../src/services/skyModel.ts'
import {dashboardForecast} from '../src/services/dashboardForecast.ts'
import {weatherAtmosphere} from '../src/services/weatherAtmosphere.ts'
import {seasonEvents} from '../src/services/seasonEvents.ts'
const sec=s=>Date.parse(s)/1000
const payload={timezone:'Europe/Kyiv',current:{time:sec('2026-10-12T12:00:00Z')},daily:{time:[sec('2026-10-11T21:00:00Z'),sec('2026-10-12T21:00:00Z')],sunrise:[sec('2026-10-12T04:18:00Z'),sec('2026-10-13T04:20:00Z')],sunset:[sec('2026-10-12T15:13:00Z'),sec('2026-10-13T15:11:00Z')]}}
test('API epochs use observer time zone, sunset boundary and tomorrow sunrise',()=>{
 const solar=parseSolar(payload)
 assert.equal(solar.days[0].date,'2026-10-12');assert.equal(skyTime(solar.days[0].sunset,solar.timezone),'18:13')
 assert.equal(solarStatus(solar,new Date('2026-10-12T15:12:59Z')).night,false)
 const sunset=solarStatus(solar,new Date('2026-10-12T15:13:00Z'));assert.equal(sunset.night,true);assert.equal(sunset.next.at,Date.parse('2026-10-13T04:20:00Z'))
 const dawn=solarStatus(solar,new Date('2026-10-12T04:18:00Z'));assert.equal(dawn.night,false);assert.equal(dawn.twilight,'sunrise')
 assert.equal(solarStatus(solar,new Date('2026-10-15T12:00:00Z')),undefined)
 const now=new Date('2026-10-12T15:12:00Z');assert.equal(weatherAtmosphere('autumn',{code:0,night:true,at:now.getTime(),solar},now).night,false,'solar timestamp beats delayed flag')
})
test('DST, different date across zones, malformed and polar data are safe',()=>{
 assert.equal(skyDate(new Date('2026-01-01T01:00:00Z'),'America/Los_Angeles'),'2025-12-31')
 assert.equal(skyTime(Date.parse('2026-10-25T00:30:00Z'),'Europe/Kyiv'),'03:30')
 assert.equal(skyTime(Date.parse('2026-10-25T01:30:00Z'),'Europe/Kyiv'),'03:30')
 assert.equal(parseSolar(null),undefined);assert.equal(parseSolar({...payload,timezone:'bad-zone'}),undefined)
 const polar=parseSolar({...payload,daily:{time:payload.daily.time,sunrise:[null,null],sunset:[null,null]}})
 assert.equal(solarStatus(polar,new Date('2026-10-12T12:00:00Z')),undefined)
})
test('hourly forecast supports new epochs and legacy ISO without local-zone drift',()=>{
 const result=dashboardForecast({...payload,hourly:{time:[sec('2026-10-12T11:00:00Z'),sec('2026-10-12T12:00:00Z')],temperature_2m:[14,15],weather_code:[45,95],is_day:[1,1]}})
 assert.equal(result.hours.length,1);assert.equal(result.hours[0].time,'2026-10-12T15:00');assert.equal(result.hours[0].at,Date.parse('2026-10-12T12:00:00Z'))
 assert.equal(dashboardForecast({current:{time:'2026-10-12T15:00'},hourly:{time:['2026-10-12T15:00'],temperature_2m:[14],weather_code:[0]}}).hours.length,1)
})
test('moon varies by date; phase same worldwide, orientation differs by observer',()=>{
 // USNO phase table: aa.usno.navy.mil/api/moon/phases/date?date=2026-10-01&nump=8
 for(const [date,index]of [['2026-10-03T13:25:00Z',6],['2026-10-10T15:50:00Z',0],['2026-10-18T16:12:00Z',2],['2026-10-26T04:12:00Z',4]])assert.equal(moonState(new Date(date)).index,index)
 const fresh=moonState(new Date('2024-04-08T18:21:00Z')),full=moonState(new Date('2024-03-25T07:00:00Z'))
 assert.ok(fresh.fraction<.01);assert.equal(fresh.index,0);assert.ok(full.fraction>.99);assert.equal(full.index,4)
 const at=new Date('2026-10-18T18:00:00Z'),north=moonState(at,{latitude:50.45,longitude:30.52}),south=moonState(at,{latitude:-33.87,longitude:151.2})
 assert.equal(north.phase,south.phase);assert.equal(north.fraction,south.fraction);assert.notEqual(north.rotation,south.rotation)
 for(const v of [0,.01,.25,.5,.75,.99,1])assert.ok(!moonPath(v).includes('NaN'))
 assert.notEqual(moonPath(.1),moonPath(.9))
})
test('decorative holidays, two Easter traditions and year wrap do not infer a country',()=>{
 const events=seasonEvents(new Date(2026,0,1,12),'ru')
 assert.equal(events.find(e=>e.id==='easter-western').date.getDate(),5)
 assert.equal(events.find(e=>e.id==='easter-eastern').date.getDate(),12)
 assert.equal(seasonEvents(new Date(2026,9,31,12),'uk')[0].id,'halloween')
 const year=seasonEvents(new Date(2026,11,31,12),'en')[0];assert.equal(year.id,'new-year');assert.equal(year.days,1)
 assert.equal(seasonEvents(new Date(2026,9,24,12),'ru')[0].days,7)
})
