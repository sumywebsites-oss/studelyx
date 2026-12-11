import {getMoonIllumination,getMoonPosition} from 'suncalc'
import type {Language} from '../types/index.ts'

export type SolarDay={date:string;sunrise?:number;sunset?:number}
export type SolarInfo={timezone:string;days:SolarDay[]}
export type Observer={latitude:number;longitude:number}
export function skyDate(now:Date,timezone?:string){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
 return ['year','month','day'].map(type=>p.find(v=>v.type===type)?.value).join('-')
}
export function skyTime(epoch:number,timezone?:string){return new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(epoch)}
export function parseSolar(payload:unknown):SolarInfo|undefined{
 const p=payload as {timezone?:unknown;daily?:{time?:unknown[];sunrise?:unknown[];sunset?:unknown[]}}
 if(!p||typeof p.timezone!=='string'||!Array.isArray(p.daily?.time))return
 try{new Intl.DateTimeFormat('en',{timeZone:p.timezone}).format()}catch{return}
 const epoch=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<8640000000000?v*1000:undefined
 const days=p.daily.time.flatMap((v,i)=>{const time=epoch(v);if(!time)return [];const sunrise=epoch(p.daily?.sunrise?.[i]),sunset=epoch(p.daily?.sunset?.[i]);return [{date:skyDate(new Date(time),p.timezone as string),sunrise,sunset}]})
 return days.length?{timezone:p.timezone,days}:undefined
}
/** API sunrise/set are absolute instants; the observer's IANA zone selects today's row. */
export function solarStatus(solar:SolarInfo|undefined,now:Date){
 const day=solar?.days.find(d=>d.date===skyDate(now,solar.timezone))
 if(!solar||!day?.sunrise||!day.sunset||day.sunrise>=day.sunset)return undefined
 const at=now.getTime(),night=at<day.sunrise||at>=day.sunset
 const events=solar.days.flatMap(d=>[{kind:'sunrise' as const,at:d.sunrise},{kind:'sunset' as const,at:d.sunset}]).filter((e):e is {kind:'sunrise'|'sunset';at:number}=>!!e.at&&e.at>at).sort((a,b)=>a.at-b.at)
 const twilight=Math.abs(at-day.sunrise)<30*60_000?'sunrise':Math.abs(at-day.sunset)<30*60_000?'sunset':undefined
 return {day,night,next:events[0],twilight,timezone:solar.timezone}
}
export function moonState(now:Date,observer?:Observer){
 const illumination=getMoonIllumination(now)
 const position=observer?getMoonPosition(now,observer.latitude,observer.longitude):undefined
 return {...illumination,index:Math.round(illumination.phase*8)%8,rotation:position?90-(illumination.angle-position.parallacticAngle):(illumination.waxing?0:180),aboveHorizon:position?position.altitude>=0:undefined}
}
export function moonLabel(index:number,language:Language){
 const labels={ru:['Новолуние','Растущий серп','Первая четверть','Растущая Луна','Полнолуние','Убывающая Луна','Последняя четверть','Убывающий серп'],uk:['Молодик','Зростаючий серп','Перша чверть','Зростаючий Місяць','Повня','Спадний Місяць','Остання чверть','Спадний серп'],en:['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent']}
 return labels[language==='ru'?'ru':language==='uk'?'uk':'en'][index]
}
/** Illuminated disk, not a static crescent; rotation is applied by the renderer. */
export function moonPath(fraction:number){
 const r=10,k=1-2*Math.min(1,Math.max(0,fraction)),points=Array.from({length:41},(_,i)=>{const y=r-i*r/20;return `${12+k*Math.sqrt(Math.max(0,r*r-y*y))},${12+y}`})
 return `M12,2 A10,10 0 0 1 12,22 L${points.join(' L')} Z`
}
