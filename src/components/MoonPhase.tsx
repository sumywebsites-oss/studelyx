import {useMemo} from 'react'
import {moonState,moonPath,moonLabel,type Observer} from '../services/skyModel'
import type {Language} from '../types'

export function MoonPhase({now,observer,language,size=18,className}:{now:Date;observer?:Observer;language:Language;size?:number;className?:string}){
 const minute=Math.floor(now.getTime()/60000),moon=useMemo(()=>moonState(new Date(minute*60000),observer),[minute,observer])
 const label=`${moonLabel(moon.index,language)} · ${Math.round(moon.fraction*100)}%`
 return <svg className={className} width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={label} data-moon-phase={moon.index}><title>{label}</title><circle cx="12" cy="12" r="10" fill="currentColor" opacity=".16"/><path d={moonPath(moon.fraction)} fill="currentColor" transform={`rotate(${moon.rotation} 12 12)`}/><circle cx="12" cy="12" r="10" stroke="currentColor" opacity=".5" fill="none" strokeWidth=".6"/></svg>
}
