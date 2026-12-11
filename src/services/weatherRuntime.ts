import {useEffect,useSyncExternalStore} from 'react'
import {useWeatherPreferences} from './weatherPreferences'
import {publishWeather} from './weatherAtmosphere'
import {dashboardForecast} from './dashboardForecast'
import {parseSolar} from './skyModel'

type WeatherStatus={state:'idle'|'loading'|'error';forecast:ReturnType<typeof dashboardForecast>}
const empty=()=>({hours:[],days:[]})
let status:WeatherStatus={state:'idle',forecast:empty()}
const listeners=new Set<()=>void>(),event='studelyx-weather-refresh'
const setStatus=(next:WeatherStatus)=>{status=next;listeners.forEach(fn=>fn())}
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}}
export const useWeatherStatus=()=>useSyncExternalStore(subscribe,()=>status)
export const refreshWeather=()=>window.dispatchEvent(new Event(event))

/** One owner for all pages/widgets. Coordinates live only in memory until profile lock/exit. */
export function useWeatherController(active:boolean,profileId:string|null){
 const {enabled,source}=useWeatherPreferences()
 useEffect(()=>{
  publishWeather(undefined);setStatus({state:'idle',forecast:empty()})
  if(!active||!enabled)return
  let cancelled=false,busy=false,lastAttempt=0
  const controller=new AbortController()
  const refresh=()=>{
   if(cancelled||busy)return
   lastAttempt=Date.now();busy=true;setStatus({...status,state:'loading'})
   const fail=()=>{busy=false;if(!cancelled){publishWeather(undefined);setStatus({state:'error',forecast:empty()})}}
   if(!navigator.geolocation){fail();return}
   navigator.geolocation.getCurrentPosition(async({coords})=>{
    if(cancelled)return
    try{
     const url=new URL('https://api.open-meteo.com/v1/forecast')
     for(const [key,value]of Object.entries({latitude:String(coords.latitude),longitude:String(coords.longitude),current:'temperature_2m,apparent_temperature,weather_code,is_day',timezone:'auto',timeformat:'unixtime',hourly:'temperature_2m,weather_code,is_day',daily:'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',forecast_days:'3'}))url.searchParams.set(key,value)
     if(source.model)url.searchParams.set('models',source.model)
     const response=await fetch(url,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
     if(!response.ok)throw Error('weather')
     const payload=await response.json(),c=payload.current
     if(!c||!Number.isFinite(c.temperature_2m)||!Number.isFinite(c.apparent_temperature)||!Number.isInteger(c.weather_code))throw Error('weather')
     if(!cancelled){publishWeather({code:c.weather_code,night:c.is_day===0,at:Date.now(),temperature:c.temperature_2m,apparent:c.apparent_temperature,solar:parseSolar(payload),observer:{latitude:coords.latitude,longitude:coords.longitude}});setStatus({state:'idle',forecast:dashboardForecast(payload)})}
    }catch{fail()}finally{busy=false}
   },fail,{enableHighAccuracy:false,timeout:9000,maximumAge:15*60_000})
  }
  const resume=()=>{if(Date.now()-lastAttempt>=15*60_000)refresh()}
  refresh();const timer=setInterval(refresh,15*60_000)
  window.addEventListener(event,refresh);window.addEventListener('studelyx:background-tick',resume);document.addEventListener('visibilitychange',resume)
  return()=>{cancelled=true;controller.abort();clearInterval(timer);window.removeEventListener(event,refresh);window.removeEventListener('studelyx:background-tick',resume);document.removeEventListener('visibilitychange',resume);publishWeather(undefined);setStatus({state:'idle',forecast:empty()})}
 },[active,profileId,enabled,source.id,source.model])
}
