import {Flower2,Leaf,Snowflake,Star,Sun,Sunrise,Sunset,Sparkles} from 'lucide-react'
import {useSyncExternalStore} from 'react'
import {currentWeather,subscribeWeather,weatherAtmosphere} from '../services/weatherAtmosphere'
import {calendarSeason,seasonLabel,dashboardGreetingKey} from '../services/seasons'
import {useWeatherPreferences} from '../services/weatherPreferences'
import {seasonEvents} from '../services/seasonEvents'
import {solarStatus,skyTime} from '../services/skyModel'
import {MoonPhase} from './MoonPhase'
import type {Language} from '../types'
import './DashboardSeason.css'
const icons={winter:Snowflake,spring:Flower2,summer:Sun,autumn:Leaf}
export function DashboardSeason({now,language,decorative=false}:{now:Date;language:Language;decorative?:boolean}){
 const season=calendarSeason(now),Icon=icons[season],weather=useSyncExternalStore(subscribeWeather,currentWeather),{events}=useWeatherPreferences()
 const night=weatherAtmosphere(season,weather,now).night,sun=solarStatus(weather?.solar,now),isNightGreeting=dashboardGreetingKey(now)==='home.goodNight'
 const holiday=events?seasonEvents(now,language).find(e=>e.days<=7):undefined
 const ru=language==='ru',uk=language==='uk',t=(r:string,u:string,e:string)=>ru?r:uk?u:e
 if(decorative)return night?<div className="dashboard-season-art dashboard-night-art" aria-hidden="true"><MoonPhase now={now} language={language} observer={weather?.observer} className="night-art-moon"/>{Array.from({length:10},(_,i)=><Star className="night-art-star" key={i} style={{left:`${8+(i*29)%86}%`,top:`${10+(i*37)%78}%`,width:6+i%3*3,height:6+i%3*3,animationDelay:`-${i*1.7}s`}}/>)}</div>:<div className="dashboard-season-art" aria-hidden="true"><Icon/><Icon/><Icon/></div>
 const SunIcon=sun?.twilight==='sunset'?Sunset:Sunrise
 return <div className="dashboard-season-badges">
  <span className="dashboard-season-label"><Icon size={13} aria-hidden="true"/>{seasonLabel(season,language)}</span>
  {sun?.twilight?<span className="dashboard-season-label season-sun-label"><SunIcon size={15}/>{sun.twilight==='sunset'?t('Закат','Захід сонця','Sunset'):t('Восход','Схід сонця','Sunrise')} · {skyTime(sun.twilight==='sunset'?sun.day.sunset!:sun.day.sunrise!,sun.timezone)}</span>:night&&<span className="dashboard-season-label season-night-moon"><MoonPhase now={now} language={language} observer={weather?.observer} size={15}/>{isNightGreeting?t('Ночь','Ніч','Night'):now.getHours()<11?t('До восхода','До сходу','Before sunrise'):t('Вечер','Вечір','Evening')}</span>}
  {holiday&&<span className="dashboard-season-label season-event-label" data-holiday={holiday.id}><Sparkles size={14}/>{holiday.label}{holiday.days>0?' · '+t('через '+holiday.days+' дн.','за '+holiday.days+' дн.','in '+holiday.days+' days'):''}</span>}
 </div>
}
