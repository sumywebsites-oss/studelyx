import {useSyncExternalStore} from 'react'
export const WEATHER_SOURCES=[{id:'auto',name:'Open-Meteo · Auto',model:'',url:'https://open-meteo.com/en/docs'},{id:'icon',name:'DWD ICON',model:'icon_seamless',url:'https://open-meteo.com/en/docs/dwd-api'},{id:'gfs',name:'NOAA GFS',model:'gfs_seamless',url:'https://open-meteo.com/en/docs/gfs-api'}] as const
export type WeatherSource=typeof WEATHER_SOURCES[number]['id']
const event='studelyx-weather-preferences'
const subscribe=(fn:()=>void)=>{window.addEventListener(event,fn);window.addEventListener('storage',fn);return()=>{window.removeEventListener(event,fn);window.removeEventListener('storage',fn)}}
export function useWeatherPreferences(){
 const source=useSyncExternalStore(subscribe,()=>localStorage.getItem('studelyx-weather-source')??'auto'),enabled=useSyncExternalStore(subscribe,()=>localStorage.getItem('studyflow-weather-enabled')==='true')
 const solarTheme=useSyncExternalStore(subscribe,()=>localStorage.getItem('studelyx-solar-theme')==='true')
 const events=useSyncExternalStore(subscribe,()=>localStorage.getItem('studelyx-season-events')!=='false')
 const daypartNotices=useSyncExternalStore(subscribe,()=>localStorage.getItem('studelyx-daypart-notices')==='true')
 return {source:WEATHER_SOURCES.find(s=>s.id===source)??WEATHER_SOURCES[0],enabled,solarTheme,events,daypartNotices}
}
export function setWeatherPreferences(value:{source?:WeatherSource;enabled?:boolean;solarTheme?:boolean;events?:boolean;daypartNotices?:boolean}){
 if(value.source&&WEATHER_SOURCES.some(s=>s.id===value.source))localStorage.setItem('studelyx-weather-source',value.source)
 if(value.enabled!==undefined)localStorage.setItem('studyflow-weather-enabled',String(value.enabled))
 if(value.solarTheme!==undefined)localStorage.setItem('studelyx-solar-theme',String(value.solarTheme))
 if(value.events!==undefined)localStorage.setItem('studelyx-season-events',String(value.events))
 if(value.daypartNotices!==undefined)localStorage.setItem('studelyx-daypart-notices',String(value.daypartNotices))
 window.dispatchEvent(new Event(event))
}
