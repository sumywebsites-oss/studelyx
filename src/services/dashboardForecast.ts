export interface ForecastHour {time:string;temperature:number;code:number;night:boolean;at?:number}
export interface ForecastDay {date:string;min:number;max:number;code:number}
import {skyDate,skyTime} from './skyModel.ts'
type Series=Record<string,unknown>
const series=(v:unknown):Series=>v&&typeof v==='object'?v as Series:{}
const values=(v:unknown):unknown[]=>Array.isArray(v)?v:[]
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
/** Reject malformed values independently: current conditions can survive missing forecast data. */
export function dashboardForecast(payload:unknown){
 const p=series(payload),h=series(p.hourly),d=series(p.daily),c=series(p.current)
 let timezone:string|undefined
 try{if(typeof p.timezone==='string'){new Intl.DateTimeFormat('en',{timeZone:p.timezone});timezone=p.timezone}}catch{/* Invalid remote zone: runtime fallback. */}
 const iso=(v:unknown)=>finite(v)&&v>0?skyDate(new Date(v*1000),timezone)+'T'+skyTime(v*1000,timezone):typeof v==='string'?v:''
 const hour=iso(c.time).slice(0,13)
 const hours:ForecastHour[]=values(h.time).flatMap((time,i)=>{
  const temperature=values(h.temperature_2m)[i],code=values(h.weather_code)[i]
 const text=iso(time)
 return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)&&text.slice(0,13)>=hour&&finite(temperature)&&finite(code)?[{time:text,temperature,code,night:values(h.is_day)[i]===0,...(finite(time)?{at:time*1000}:{})}]:[]
 }).slice(0,6)
 const days:ForecastDay[]=values(d.time).flatMap((date,i)=>{
  const min=values(d.temperature_2m_min)[i],max=values(d.temperature_2m_max)[i],code=values(d.weather_code)[i]
  const text=iso(date).slice(0,10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text)&&finite(min)&&finite(max)&&min<=max&&finite(code)?[{date:text,min,max,code}]:[]
 }).slice(0,3)
 return {hours,days}
}
