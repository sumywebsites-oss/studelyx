import {useCallback,useEffect,useRef,useState} from 'react'
import {ScanText} from 'lucide-react'
import type {DesktopBackgroundState} from '../types/desktopBackground'
import type {Language} from '../types'
import './LensLauncher.css'
import { defaultShortcuts, describeShortcut, matchesShortcut } from '../services/appShortcuts'

export function LensLauncher({state,language,shortcut=defaultShortcuts.lens}:{state:DesktopBackgroundState|null;language:Language;shortcut?:string|null}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState(false),pending=useRef(false)
  const available=!!state?.lensSupported&&!!window.studyFlowDesktop?.background?.openOverlay
  const ready=available&&state?.profileReady===true
  const label=language==='ru'?'Открыть оверлей':language==='uk'?'Відкрити оверлей':'Open overlay'
  const open=useCallback(async()=>{
    if(!ready||pending.current)return
    pending.current=true;setBusy(true);setError(false)
    try{if(!await window.studyFlowDesktop?.background?.openOverlay?.())setError(true)}catch{setError(true)}
    finally{pending.current=false;setBusy(false)}
  },[ready])
  useEffect(()=>{
    if(!ready)return
    const key=(event:KeyboardEvent)=>{if(matchesShortcut(event,shortcut)){event.preventDefault();void open()}}
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[ready,open,shortcut])
  if(!available)return null
  return <span className="lens-launcher"><button type="button" className="icon-button" disabled={!ready||busy} aria-label={label} aria-keyshortcuts={describeShortcut(shortcut,true)} title={[label,describeShortcut(shortcut)].filter(Boolean).join(' · ')} aria-busy={busy} onClick={()=>void open()}><ScanText size={18}/></button>{error&&<span className="lens-launcher-error" role="alert">{language==='ru'?'Не удалось открыть оверлей. Попробуй снова.':language==='uk'?'Не вдалося відкрити оверлей. Спробуй знову.':'Could not open overlay. Please try again.'}</span>}</span>
}
