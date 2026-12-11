import {useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db} from '../database/db'
import {PanelsTopLeft, Activity} from 'lucide-react'
import type {DashboardCardAppearance,Language,LessonCountdownStyle,BookCoverStyle} from '../types'
import {normalizeCardAppearance} from '../services/dashboardCardAppearance'
import {LessonTimerFrame} from './LessonTimerFrame'
import {LessonCountdown} from './LessonCountdown'
import {BookCover} from './BookCover'
import {Modal} from './Modal'
import {DashboardClock} from './DashboardClock'
import {PageTransitionPicker} from './PageTransitionPicker'
import {ScrollEffectPicker} from './ScrollEffectPicker'
import './DashboardCardStyles.css'

export function DashboardCardStyles({value,language,disabled,onChange,profileId,motion}:{value?:DashboardCardAppearance;language:Language;disabled?:boolean;onChange:(value:DashboardCardAppearance)=>void;profileId?:string;motion?:{value:boolean;onChange:(value:boolean)=>void}}){
 const settings=useLiveQuery(()=>profileId?db.settings.where('userId').equals(profileId).first():undefined,[profileId])
 const [tab,setTab]=useState('clock'),[reduced,setReduced]=useState(false)
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(()=>normalizeCardAppearance(value)),ru=language==='ru',uk=language==='uk'
 const text=(r:string,u:string,e:string)=>ru?r:uk?u:e
 const timers:[LessonCountdownStyle,string][]=[['classic',text('Классический','Класичний','Classic')],['ring',text('Кольцо','Кільце','Ring')],['minimal',text('Минимальный','Мінімальний','Minimal')]]
 const covers:[BookCoverStyle,string][]=[['flat',text('Плоские','Пласкі','Flat')],['3d',text('Объёмные 3D','Об’ємні 3D','3D volume')]]
 function openTab(nextTab: string) {
   setTab(nextTab)
   const next=normalizeCardAppearance(value);setDraft({...next,clock:next.clock??{clockStyle:settings?.clockStyle??'digital',timeFormat:settings?.timeFormat??'24h',showSeconds:settings?.showSeconds??false}});setReduced(motion?.value??false);setOpen(true)
 }
 return <><button type="button" className="home-studio-snap dashboard-card-styles-trigger" aria-haspopup="dialog" disabled={disabled} onClick={()=>openTab('clock')}><PanelsTopLeft size={16}/>{text('Стили виджетов','Стилі віджетів','Widget styles')}</button>
  <button type="button" className="home-studio-snap editor-motion-trigger" aria-haspopup="dialog" disabled={disabled} onClick={()=>openTab('motion')}><Activity size={16}/>{text('Анимации','Анімації','Animations')}</button>
  <Modal open={open} title={text('Стили виджетов','Стилі віджетів','Widget styles')} className="dashboard-card-styles-dialog" onClose={()=>setOpen(false)}>
   <div className="widget-style-tabs" role="tablist" aria-label={text('Что настроить','Що налаштувати','Style category')}>{[['clock',text('Часы','Годинник','Clock')],['countdown',text('Отсчёт урока','Відлік уроку','Lesson countdown')],['books',text('Книги','Книжки','Books')],['motion',text('Анимации','Анімації','Motion')]].map(([id,title])=><button key={id} type="button" role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{title}</button>)}</div>
   <div className="dashboard-card-styles-body">
    <fieldset hidden={tab!=='clock'}><legend>{text('Стиль часов','Стиль годинника','Clock style')}</legend><p>{text('Одинаковые настройки для часов в шапке и на холсте.','Однакові налаштування для годинника в шапці й на полотні.','Shared by the header clock and canvas clock.')}</p><div className="card-style-choices clock-style-choices">{(['digital','analog','tiles'] as const).map(clockStyle=><button type="button" key={clockStyle} aria-pressed={draft.clock?.clockStyle===clockStyle} aria-label={clockStyle==='digital'?text('Цифровые','Цифровий','Digital'):clockStyle==='analog'?text('Циферблат','Циферблат','Analog'):text('Табло','Табло','Tiles')} onClick={()=>setDraft(v=>({...v,clock:{timeFormat:'24h',showSeconds:false,...v.clock,clockStyle}}))}><span className="clock-style-preview"><DashboardClock now={new Date(2026,0,1,14,35,42)} settings={{...draft.clock,timeFormat:draft.clock?.timeFormat??'24h',clockStyle}}/></span><strong>{clockStyle==='digital'?text('Цифровые','Цифровий','Digital'):clockStyle==='analog'?text('Циферблат','Циферблат','Analog'):text('Табло','Табло','Tiles')}</strong></button>)}</div><div className="clock-style-options"><label>{text('Формат времени','Формат часу','Time format')}<select aria-label={text('Формат времени','Формат часу','Time format')} value={draft.clock?.timeFormat??'24h'} onChange={e=>setDraft(v=>({...v,clock:{clockStyle:'digital',showSeconds:false,...v.clock,timeFormat:e.target.value as '12h'|'24h'}}))}><option value="24h">24</option><option value="12h">12 AM / PM</option></select></label><label><input type="checkbox" checked={draft.clock?.showSeconds??false} onChange={e=>setDraft(v=>({...v,clock:{clockStyle:'digital',timeFormat:'24h',...v.clock,showSeconds:e.target.checked}}))}/>{text('Показывать секунды','Показувати секунди','Show seconds')}</label></div></fieldset>
    <div hidden={tab!=='countdown'}>
    <fieldset><legend>{text('Отсчёт урока','Відлік уроку','Lesson countdown')}</legend><p>{text('Стиль применяется на главной и в расписании. Кольцо показывает прошедшую часть урока; до первого урока оно без заполнения.','Стиль діє на головній та в розкладі. Кільце показує минулу частину уроку; до першого уроку воно без заповнення.','Applies on Home and Schedule. The ring shows the elapsed portion; before the first lesson it has no progress fill.')}</p>
    <div className="card-style-choices">{timers.map(([style,label])=><button type="button" key={style} aria-pressed={draft.countdown===style} aria-label={label} onClick={()=>setDraft(v=>({...v,countdown:style}))}><span className="card-style-preview"><LessonTimerFrame style={style} progress={35} label={text('Пример прогресса','Приклад прогресу','Example progress')}><LessonCountdown minutes={26.1} language={language} caption={text('до конца урока','до кінця уроку','until lesson ends')}/></LessonTimerFrame></span><strong>{label}</strong></button>)}</div></fieldset>
    </div><fieldset hidden={tab!=='books'}><legend>{text('Обложки книг','Обкладинки книжок','Book covers')}</legend><p>{text('В библиотеке, карточке книги и «Продолжить чтение». Используется настоящая обложка; PDF не меняется.','У бібліотеці, картці книжки та «Продовжити читання». Використовується справжня обкладинка; PDF не змінюється.','In the library, book details and Continue reading. Uses the actual cover without changing the PDF.')}</p><div className="card-style-choices card-style-choices-books">{covers.map(([style,label])=><button type="button" key={style} aria-label={label} aria-pressed={draft.books===style} onClick={()=>setDraft(v=>({...v,books:style}))}><span className="card-cover-preview"><BookCover style={style} grade={8} subject={text('Алгебра','Алгебра','Algebra')} color="#459167" language={language}/></span><strong>{label}</strong></button>)}</div></fieldset>
    <fieldset hidden={tab!=='motion'}><legend>{text('Анимации интерфейса','Анімації інтерфейсу','Interface motion')}</legend>{motion&&<label className="clock-motion-setting"><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/>{text('Уменьшить анимации','Зменшити анімації','Reduce motion')}</label>}<PageTransitionPicker language={language} reduced={reduced} value={draft.pageTransition} onChange={pageTransition=>setDraft(current=>({...current,pageTransition}))}/><ScrollEffectPicker language={language} reduced={reduced} value={draft.scrollEffect} onChange={scrollEffect=>setDraft(current=>({...current,scrollEffect}))}/></fieldset>
    <p>{text('После применения сохрани холст. Стили входят в его шаблон, экспорт и резервную копию.','Після застосування збережи полотно. Стилі входять до його шаблону, експорту та резервної копії.','Save the canvas after applying. Styles travel with its template, export and backup.')}</p>
   </div>
   <footer className="dashboard-card-styles-footer"><button type="button" className="secondary-button" onClick={()=>setOpen(false)}>{text('Отмена','Скасувати','Cancel')}</button><button type="button" className="primary-button" onClick={()=>{onChange(draft);motion?.onChange(reduced);setOpen(false)}}>{text('Применить к холсту','Застосувати до полотна','Apply to canvas')}</button></footer>
  </Modal></>
}
