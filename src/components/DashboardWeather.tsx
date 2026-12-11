import {Cloud,CloudFog,CloudLightning,CloudRain,CloudSun,LoaderCircle,MapPin,Snowflake,Sun,Sunrise,Sunset} from 'lucide-react'
import {useState,useSyncExternalStore} from 'react'
import {currentWeather,subscribeWeather,weatherAtmosphere} from '../services/weatherAtmosphere'
import type {DashboardWidgetSize,Language} from '../types'
import {useWeatherPreferences} from '../services/weatherPreferences'
import {useWeatherStatus,refreshWeather} from '../services/weatherRuntime'
import {solarStatus,skyTime,moonState,moonLabel} from '../services/skyModel'
import {useNow} from '../hooks/useNow'
import {Modal} from './Modal'
import {WeatherSettings} from './WeatherSettings'
import {MoonPhase} from './MoonPhase'
import './DashboardWeather.css'

function WeatherIcon({code,night,now,language}:{code:number;night:boolean;now:Date;language:Language}){
 const weather=useSyncExternalStore(subscribeWeather,currentWeather)
 if([45,48].includes(code))return <CloudFog size={18}/>
 if([95,96,99].includes(code))return <CloudLightning size={18}/>
 if([71,73,75,77,85,86].includes(code))return <Snowflake size={18}/>
 if(code>=51)return <CloudRain size={18}/>
 if(night&&code<=2)return <MoonPhase now={now} observer={weather?.observer} language={language}/>
 if(code===0)return <Sun size={18}/>
 return code===3?<Cloud size={18}/>:<CloudSun size={18}/>
}

export function DashboardWeather({language,size='normal',expanded=false}:{language:Language;size?:DashboardWidgetSize;expanded?:boolean}){
 const {enabled,source}=useWeatherPreferences(),[open,setOpen]=useState(false),now=useNow()
 const weather=useSyncExternalStore(subscribeWeather,currentWeather),{state,forecast}=useWeatherStatus()
 const ru=language==='ru',uk=language==='uk',t=(r:string,u:string,e:string)=>ru?r:uk?u:e
 const night=weatherAtmosphere('autumn',weather,now).night,sun=solarStatus(weather?.solar,now)
 const conditions=weather?(weather.code===0?t('Ясно','Ясно','Clear'):weather.code<=3?t('Облачно','Хмарно','Cloudy'):weather.code>=95?t('Гроза','Гроза','Thunderstorm'):[71,73,75,77,85,86].includes(weather.code)?t('Снег','Сніг','Snow'):weather.code>=51?t('Дождь','Дощ','Rain'):t('Туман','Туман','Fog')):''
 const next=sun?.next,NextIcon=next?.kind==='sunset'?Sunset:Sunrise
 return <>
  <button className={`dashboard-weather dashboard-widget-size-${size}${expanded?' dashboard-weather-expanded':''}`} type="button" title={source.name} aria-label={t('Погода и источник','Погода та джерело','Weather and source')} onClick={()=>setOpen(true)}>
   {state==='loading'&&!weather?<><LoaderCircle size={17}/><span>{t('Погода…','Погода…','Weather…')}</span></>:!enabled||!weather?<><MapPin size={16}/><span>{state==='error'?t('Погода недоступна','Погода недоступна','Weather unavailable'):t('Погода','Погода','Weather')}</span></>:<>
    <WeatherIcon code={weather.code} night={night} now={now} language={language}/><strong>{Math.round(weather.temperature!)}°</strong>
    {(!expanded||size!=='small')&&<small>{expanded&&conditions+' · '}{t('ощущается','відчувається','feels like')} {Math.round(weather.apparent!)}°</small>}
    {next&&<span className="dashboard-solar-next" title={new Date(next.at).toLocaleDateString(language,{timeZone:sun.timezone,day:'numeric',month:'long'})}><NextIcon size={13}/>{next.kind==='sunset'?t('Закат','Захід','Sunset'):t('Восход','Схід','Sunrise')} {skyTime(next.at,sun.timezone)}</span>}
    {expanded&&size==='large'&&<span className="dashboard-forecast">
     <span className="dashboard-forecast-title">{t('Ближайшие часы','Найближчі години','Next hours')}</span>
     <span className="dashboard-forecast-hours">{forecast.hours.map(h=><span key={h.time}><span>{h.time.slice(11,16)}</span><WeatherIcon code={h.code} night={h.night} now={h.at?new Date(h.at):now} language={language}/><b>{Math.round(h.temperature)}°</b></span>)}</span>
     <span className="dashboard-forecast-days">{forecast.days.map(d=><span key={d.date}><span>{new Date(d.date+'T12:00:00').toLocaleDateString(language,{weekday:'short',day:'numeric'})}</span><WeatherIcon code={d.code} night={false} now={now} language={language}/><b>{Math.round(d.min)}° / {Math.round(d.max)}°</b></span>)}</span>
     {!forecast.hours.length&&!forecast.days.length&&<span>{t('Подробный прогноз недоступен','Докладний прогноз недоступний','Detailed forecast unavailable')}</span>}
     <span className="dashboard-forecast-source">{source.name}</span>
    </span>}
   </>}
  </button>
  <Modal open={open} className="weather-dialog" title={t('Погода, Солнце и Луна','Погода, Сонце та Місяць','Weather, Sun and Moon')} onClose={()=>setOpen(false)}>
   <div className="weather-dialog-body"><SkyDetails language={language}/><WeatherSettings language={language}/>{enabled&&<footer><button className="secondary-button" disabled={state==='loading'} onClick={refreshWeather}>{t('Обновить прогноз','Оновити прогноз','Refresh forecast')}</button></footer>}</div>
  </Modal>
 </>
}

export function SkyDetails({language}:{language:Language}){
 const now=useNow(),weather=useSyncExternalStore(subscribeWeather,currentWeather),sun=solarStatus(weather?.solar,now),moon=moonState(now,weather?.observer)
 const ru=language==='ru',uk=language==='uk',t=(r:string,u:string,e:string)=>ru?r:uk?u:e
 return <section className="sky-details" aria-label={t('Солнце и Луна','Сонце та Місяць','Sun and Moon')}>
  <div className="sky-sun-times"><div><Sunrise size={22}/><span>{t('Восход','Схід сонця','Sunrise')}</span><strong>{sun?.day.sunrise?skyTime(sun.day.sunrise,sun.timezone):'—'}</strong></div><div><Sunset size={22}/><span>{t('Закат','Захід сонця','Sunset')}</span><strong>{sun?.day.sunset?skyTime(sun.day.sunset,sun.timezone):'—'}</strong></div></div>
  <small>{sun?t('Время местоположения','Час місцеперебування','Location time')+' · '+sun.timezone+' · Open-Meteo':t('Время восхода и заката недоступно. В полярный день/ночь эти события могут отсутствовать.','Час сходу й заходу недоступний. У полярний день/ніч цих подій може не бути.','Sunrise and sunset unavailable; they may not occur during polar day/night.')}</small>
  <div className="sky-moon-detail"><MoonPhase size={58} now={now} observer={weather?.observer} language={language}/><div><strong>{moonLabel(moon.index,language)}</strong><span>{t('Освещено','Освітлено','Illuminated')} {Math.round(moon.fraction*100)}%</span><small>{moon.aboveHorizon===undefined?t('Без геолокации — стандартный вид фазы','Без геолокації — стандартний вигляд фази','Without location: standard phase orientation'):moon.aboveHorizon?t('Сейчас над горизонтом','Зараз над горизонтом','Currently above the horizon'):t('Сейчас под горизонтом','Зараз під горизонтом','Currently below the horizon')}</small></div></div>
  <small>{t('Астрономический расчёт SunCalc, не снимок неба. Фаза общая для Земли, наклон зависит от координат и времени. Облачность может закрывать Луну.','Астрономічний розрахунок SunCalc, не знімок неба. Фаза спільна для Землі, нахил залежить від координат і часу. Хмари можуть закривати Місяць.','SunCalc astronomical calculation, not a sky image. Phase is shared across Earth; orientation depends on location and time. Clouds may hide the Moon.')}</small>
 </section>
}
