import {solarStatus,type SolarInfo,type Observer} from './skyModel.ts'
export type WeatherSnapshot={code:number;night:boolean;at:number;solar?:SolarInfo;observer?:Observer;temperature?:number;apparent?:number}
let value:WeatherSnapshot|undefined
const listeners=new Set<()=>void>()
export const subscribeWeather=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)}}
export const currentWeather=()=>value
export function publishWeather(next?:WeatherSnapshot){value=next;listeners.forEach(fn=>fn())}
export function weatherAtmosphere(season:string,snapshot:WeatherSnapshot|undefined,now:Date){
  const fresh=snapshot && now.getTime()-snapshot.at<40*60_000 && now.getTime()>=snapshot.at-60_000 ? snapshot:undefined
  const code=fresh?.code??-1
  const hour=now.getHours()
  const sun=fresh?solarStatus(fresh.solar,now):undefined
  // Darkness is independent of the civil-time greeting (sunset at 18:00 is still evening).
  const night=sun?.night??(fresh?.solar?fresh.night:hour>=22||hour<6||Boolean(fresh?.night??hour>=20))
  const effect=[95,96,99].includes(code)?'thunder':[71,73,75,77,85,86].includes(code)?'winter':[51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code)?'rain':[45,48].includes(code)?'fog':night?'stars':season
  return {effect,night}
}
