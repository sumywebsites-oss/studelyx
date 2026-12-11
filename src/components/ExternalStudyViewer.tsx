import {useState} from 'react'
import {ExternalLink,Maximize2,RotateCcw,BookOpen,Minus,Plus,X} from 'lucide-react'
import {externalStudyUrl} from '../services/externalStudyUrl'
import type {Language} from '../types'
import './ExternalStudyViewer.css'
export function ExternalStudyViewer({url,title,language}:{url:string;title:string;language:Language}){
 const [opened,setOpened]=useState(false),[expanded,setExpanded]=useState(false),[revision,setRevision]=useState(0),[zoom,setZoom]=useState(100)
 const safe=externalStudyUrl(url,window.location.origin),ru=language==='ru',en=language==='en'
 if(!safe)return <p>{en?'This address cannot be embedded.':ru?'Этот адрес нельзя встроить.':'Цю адресу не можна вбудувати.'}</p>
 return <section className={'external-study-viewer'+(expanded?' is-expanded':'')} aria-label={title}>
  <header><div><BookOpen size={18}/><strong>{title}</strong><small>{new URL(safe).hostname}</small></div><a className="secondary-button" href={safe} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>{en?'Open website':ru?'Открыть сайт':'Відкрити сайт'}</a></header>
  {!opened?<div className="external-study-intro"><p>{en?'Open this source inside the app. The website will receive a normal visit; it has no access to your Studelyx profile.':ru?'Можно открыть источник внутри приложения. Сайт увидит обычное посещение, но не получит доступ к профилю Studelyx.':'Можна відкрити джерело всередині застосунку. Сайт побачить звичайне відвідування, але не отримає доступу до профілю Studelyx.'}</p><button type="button" className="primary-button" onClick={()=>setOpened(true)}>{en?'View here':ru?'Смотреть здесь':'Переглянути тут'}</button></div>:<>
   <div className="external-study-toolbar"><button className="icon-button" aria-label="Зменшити масштаб сайту" disabled={zoom<=75} onClick={()=>setZoom(z=>Math.max(75,z-10))}><Minus size={15}/></button><output>{zoom}%</output><button className="icon-button" aria-label="Збільшити масштаб сайту" disabled={zoom>=160} onClick={()=>setZoom(z=>Math.min(160,z+10))}><Plus size={15}/></button><button className="icon-button" aria-label="Оновити вбудований сайт" onClick={()=>setRevision(n=>n+1)}><RotateCcw size={15}/></button><button className="icon-button" aria-label="Розгорнути вбудований сайт" aria-pressed={expanded} onClick={()=>setExpanded(v=>!v)}><Maximize2 size={15}/></button><button className="icon-button" aria-label="Закрити вбудований сайт" onClick={()=>{setOpened(false);setExpanded(false)}}><X size={15}/></button></div>
   <div className="external-study-frame"><iframe key={safe+revision} title={title} src={safe} sandbox="allow-scripts allow-same-origin allow-forms" referrerPolicy="no-referrer" style={{width:10000/zoom+'%',height:10000/zoom+'%',transform:`scale(${zoom/100})`}}/></div>
  </>}
  <p className="external-study-policy">{en?'Some websites block embedding. If the frame is blank, use “Open website”. Site restrictions are not bypassed.':ru?'Некоторые сайты запрещают встраивание. Если окно пустое, нажми «Открыть сайт». Ограничения источника не обходятся.':'Деякі сайти забороняють вбудовування. Якщо вікно порожнє, натисни «Відкрити сайт». Обмеження джерела не обходяться.'}</p>
 </section>
}
