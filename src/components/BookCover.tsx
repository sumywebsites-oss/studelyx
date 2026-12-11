import {BookOpen} from 'lucide-react'
import {useRef,useState,type CSSProperties} from 'react'
import type {BookCoverStyle} from '../types'
import './BookCover.css'

/** CSS-only volume. Detail mode is a keyboard/touch slider; decorative covers
 * inside library buttons stay non-interactive. The PDF is never reloaded. */
export function BookCover({src,grade,subject,title,author,pageCount,color,style='flat',size='library',interactive=false,language='uk'}:{src?:string;grade?:number;subject?:string;title?:string;author?:string;pageCount?:number;color?:string;style?:BookCoverStyle;size?:'library'|'mini'|'detail';interactive?:boolean;language?:string}){
 const safeColor=color&&/^#[\da-f]{6}$/i.test(color)?color:'#6284fa'
 // Keep the fallback until pixels are available; an invalid URL is not proof
 // that a cover exists. Keying status by source also handles live book edits.
 const [imageState,setImageState]=useState<{src:string;status:'ready'|'error'}|null>(null)
 const imageStatus=!src?'empty':imageState?.src===src?imageState.status:'loading',hasImage=imageStatus==='ready'
 const [angle,setAngle]=useState(-22),[tilt,setTilt]=useState(0),drag=useRef<{id:number;x:number;y:number;angle:number;tilt:number}|null>(null),rotate=interactive&&style==='3d'
 const normalize=(value:number)=>((value+180)%360+360)%360-180,ru=language==='ru'
 const bookTitle=title?.trim()||subject?.trim()||(ru?'Учебник':language==='uk'?'Підручник':'Textbook'),bookAuthor=author?.trim(),validGrade=typeof grade==='number'&&Number.isInteger(grade)&&grade>0&&grade<100?grade:undefined
 const pageLabel=typeof pageCount==='number'&&Number.isInteger(pageCount)&&pageCount>0?`${pageCount} ${ru?'стр.':language==='uk'?'стор.':'pp.'}`:undefined
 const classLabel=validGrade?`${validGrade} ${ru?'класс':language==='uk'?'клас':'grade'}`:undefined
 return <div className={`${size==='mini'?'mini-cover':size==='detail'?'book-detail-cover':'book-cover'} illustrated-book${hasImage?' has-image':''}${rotate?' is-rotatable':''}`} data-book-style={style} data-cover-state={imageStatus} aria-hidden={rotate?undefined:true}
  style={{'--book-angle':`${angle}deg`,'--book-tilt':`${tilt}deg`,'--book-back':safeColor} as CSSProperties}
  role={rotate?'slider':undefined} tabIndex={rotate?0:undefined} aria-label={rotate?(ru?'Поворот 3D-книги':'Обертання 3D-книжки'):undefined} aria-valuemin={rotate?-180:undefined} aria-valuemax={rotate?180:undefined} aria-valuenow={rotate?Math.round(normalize(angle)):undefined} aria-valuetext={rotate?`${Math.round(normalize(angle))}°`:undefined}
  onPointerDown={e=>{if(!rotate||e.button!==0)return;e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,angle,tilt}}}
  onPointerMove={e=>{const d=drag.current;if(!rotate||!d||d.id!==e.pointerId)return;setAngle(normalize(d.angle+(e.clientX-d.x)*.7));setTilt(Math.max(-30,Math.min(30,d.tilt-(e.clientY-d.y)*.3)))}}
  onPointerUp={e=>{if(drag.current?.id===e.pointerId){drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}}
  onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}
  onDoubleClick={()=>{if(rotate){setAngle(-22);setTilt(0)}}}
  onKeyDown={e=>{if(!rotate)return;if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();setAngle(a=>e.key==='Home'?-22:e.key==='End'?158:normalize(a+(e.key==='ArrowLeft'?-10:10)));if(e.key==='Home')setTilt(0)}}}>
  <div className="book-cover-volume">
   <div className="book-volume-back"><div className="book-back-content"><BookOpen size={19}/>{subject&&<small className="book-back-subject">{subject}</small>}<strong className="book-back-title">{bookTitle}</strong>{bookAuthor&&<span className="book-back-author">{bookAuthor}</span>}<span className="book-back-rule"/>{(classLabel||pageLabel)&&<small className="book-back-facts">{[classLabel,pageLabel].filter(Boolean).join(' · ')}</small>}<small className="book-back-brand">Studelyx</small></div></div>
   <div className="book-volume-spine"><span>{bookTitle}</span></div><div className="book-volume-top"/><div className="book-volume-bottom"/>
   <div className="book-volume-pages"/>
   <div className="book-volume-front" style={{background:`linear-gradient(155deg, ${safeColor}, #181525)`}}>
    {!hasImage&&<div className="book-cover-fallback"><div className="book-fallback-heading"><BookOpen size={20}/>{validGrade&&<span className="cover-grade">{validGrade}</span>}</div><strong>{bookTitle}</strong>{bookAuthor&&<span className="book-fallback-author">{bookAuthor}</span>}<small>{subject&&subject!==bookTitle?subject:'Studelyx'}</small></div>}
    {src&&imageStatus!=='error'&&<img key={src} className="book-cover-image" src={src} alt="" loading="lazy" draggable={false} onLoad={e=>setImageState({src,status:e.currentTarget.naturalWidth>0?'ready':'error'})} onError={()=>setImageState({src,status:'error'})}/>}
   </div>
  </div>
 </div>
}
