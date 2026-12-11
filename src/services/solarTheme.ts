import {useEffect,useState,useSyncExternalStore} from 'react'
import {currentWeather,subscribeWeather,weatherAtmosphere} from './weatherAtmosphere'
import {useWeatherPreferences} from './weatherPreferences'

/** Re-evaluate on the minute and on wake, even when the weather widget is hidden. */
export function useSolarTheme(){
 const {solarTheme,enabled}=useWeatherPreferences(),weather=useSyncExternalStore(subscribeWeather,currentWeather)
 const [now,setNow]=useState(()=>new Date())
 useEffect(()=>{if(!solarTheme||!enabled)return;const update=()=>setNow(new Date());update();const timer=setInterval(update,15_000);document.addEventListener('visibilitychange',update);window.addEventListener('studelyx:background-tick',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('studelyx:background-tick',update)}},[solarTheme,enabled])
 return solarTheme&&enabled?(weatherAtmosphere('autumn',weather,now).night?'dark':'light'):undefined
}
