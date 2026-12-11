import { Switch } from './Switch'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Bone, Eye, EyeOff, Focus, RotateCcw, ZoomIn, ZoomOut, Search, ExternalLink, MousePointer2, LoaderCircle, AlertTriangle, Layers2, Move, Rotate3D, ListTree, Info, PanelRightClose, PanelRightOpen, Undo2, ChevronRight, X } from 'lucide-react'
import type { Language } from '../types'
import { anatomyText } from '../data/anatomyCatalog'
import { anatomyPacks,searchAnatomy,type AnatomyLayer } from '../data/anatomyPacks'
import { muscleCopy,muscleUi } from '../data/anatomyMuscleCopy'
import {anatomyLayerNames,anatomySystemCopy,systemUi} from '../data/anatomySystemCopy'
import { type AnatomyView, type AnatomyTool } from '../services/anatomyScene'
import { useAnatomyScene } from '../hooks/useAnatomyScene'
import './AnatomyViewer.css'

const words = {
  uk: { skeleton:'Скелет людини',part:'Обрати кістку',search:'Назва кістки або код FMA',region:'Відділ',all:'Усі відділи',front:'Спереду',back:'Ззаду',left:'Лівий бік',right:'Правий бік',view:'Ракурс',reset:'Загальний вигляд',restore:'Показати всі',focus:'Наблизити',hide:'Сховати',show:'Показати',isolate:'Лише ця кістка',plus:'Збільшити',minus:'Зменшити',canvas:'3D-скелет. Мишкою: обертання; коліщатком: масштаб; правою кнопкою: переміщення. Стрілки: переміщення, Shift зі стрілками: обертання, плюс і мінус: масштаб, Home: загальний вигляд.',help:'Обертай · наближай · обирай кістку',controls:'Керування',instructions:'Миша: ліва кнопка — обертати, коліщатко — масштаб, права кнопка — пересувати. Подвійне натискання на кістку — наблизити. Touch: один палець — обертати, два — масштаб і переміщення.',keyboard:'Клавіатура на сцені: стрілки — переміщення; Shift + стрілки — обертання; + / − — масштаб; Home — загальний вигляд. Кістку також можна обрати зі списку.',loading:'Завантаження моделі',preparing:'Підготовка 3D-сцени',failed:'Не вдалося відкрити 3D-модель',failureHint:'Потрібні доступ до файлу моделі та підтримка WebGL 2. Спробуй ще раз або перевір апаратне прискорення браузера. Список і описи кісток залишаються доступними.',retry:'Спробувати ще раз',select:'Обери кістку на моделі або у списку.',type:'Форма',division:'Частина скелета',axial:'Осьовий скелет',appendicular:'Скелет кінцівок та їхніх поясів',role:'Функція / роль у відділі',source:'Навчальне джерело',empty:'Кісток не знайдено',hidden:'приховано',visible:'видно',info:'Про модель',scope:'Модель містить 199 кісток. Шість слухових кісточок і копчик у цьому наборі відсутні. У дорослого зазвичай 206 кісток; кількість об’єктів моделі — не анатомічна норма.',modelNote:'BodyParts3D 4.0 · навчальна модель зменшеної деталізації. Не для діагностики. Файл завантажується лише при відкритті; у web для першого завантаження потрібен інтернет.',layers:'Скелет · перший 3D-модуль',count:'кісток',defaultTitle:'Досліджуй будову скелета',defaultBody:'Почни з кістки або відділу. Підсвічування допоможе знайти вибране, а кнопка «Лише ця кістка» — роздивитися її з усіх боків.' },
  ru: { skeleton:'Скелет человека',part:'Выбрать кость',search:'Название кости или код FMA',region:'Отдел',all:'Все отделы',front:'Спереди',back:'Сзади',left:'Левый бок',right:'Правый бок',view:'Ракурс',reset:'Общий вид',restore:'Показать все',focus:'Приблизить',hide:'Скрыть',show:'Показать',isolate:'Только эта кость',plus:'Увеличить',minus:'Уменьшить',canvas:'3D-скелет. Мышь: вращение; колёсико: масштаб; правая кнопка: перемещение. Стрелки: перемещение, Shift со стрелками: вращение, плюс и минус: масштаб, Home: общий вид.',help:'Вращай · приближай · выбирай кость',controls:'Управление',instructions:'Мышь: левая кнопка — вращать, колёсико — масштаб, правая кнопка — перемещать. Двойное нажатие на кость — приблизить. Touch: один палец — вращать, два — масштаб и перемещение.',keyboard:'Клавиатура на сцене: стрелки — перемещение; Shift + стрелки — вращение; + / − — масштаб; Home — общий вид. Кость также можно выбрать из списка.',loading:'Загрузка модели',preparing:'Подготовка 3D-сцены',failed:'Не удалось открыть 3D-модель',failureHint:'Нужны доступ к файлу модели и поддержка WebGL 2. Попробуй ещё раз или проверь аппаратное ускорение браузера. Список и описания костей остаются доступными.',retry:'Попробовать снова',select:'Выбери кость на модели или в списке.',type:'Форма',division:'Часть скелета',axial:'Осевой скелет',appendicular:'Скелет конечностей и их поясов',role:'Функция / роль в отделе',source:'Учебный источник',empty:'Кости не найдены',hidden:'скрыто',visible:'видно',info:'О модели',scope:'Модель содержит 199 костей. Шесть слуховых косточек и копчик в этом наборе отсутствуют. У взрослого обычно 206 костей; число объектов модели — не анатомическая норма.',modelNote:'BodyParts3D 4.0 · учебная модель уменьшенной детализации. Не для диагностики. Файл загружается только при открытии; в web для первой загрузки нужен интернет.',layers:'Скелет · первый 3D-модуль',count:'костей',defaultTitle:'Изучай строение скелета',defaultBody:'Начни с кости или отдела. Подсветка поможет найти выбранное, а кнопка «Только эта кость» — рассмотреть её со всех сторон.' },
  en: { skeleton:'Human skeleton',part:'Select a bone',search:'Bone name or FMA code',region:'Region',all:'All regions',front:'Front',back:'Back',left:'Left side',right:'Right side',view:'View',reset:'Overview',restore:'Show all',focus:'Focus',hide:'Hide',show:'Show',isolate:'Isolate bone',plus:'Zoom in',minus:'Zoom out',canvas:'3D skeleton. Mouse: orbit; wheel: zoom; right button: pan. Arrow keys: pan, Shift with arrows: orbit, plus and minus: zoom, Home: overview.',help:'Orbit · zoom · select a bone',controls:'Controls',instructions:'Mouse: left button to orbit, wheel to zoom, right button to pan. Double-click a bone to focus. Touch: one finger to orbit, two to zoom and pan.',keyboard:'With the scene focused: arrows to pan; Shift + arrows to orbit; + / − to zoom; Home for overview. You can also select a bone in the list.',loading:'Loading model',preparing:'Preparing 3D scene',failed:'Could not open the 3D model',failureHint:'The model file and WebGL 2 support are required. Retry or check browser hardware acceleration. The bone list and descriptions remain available.',retry:'Try again',select:'Select a bone in the model or list.',type:'Shape',division:'Skeletal division',axial:'Axial skeleton',appendicular:'Appendicular skeleton',role:'Function / role in region',source:'Learning source',empty:'No bones found',hidden:'hidden',visible:'visible',info:'About this model',scope:'This model contains 199 bones. The six auditory ossicles and coccyx are absent from this set. Adults usually have 206 bones; a model’s object count is not an anatomical norm.',modelNote:'BodyParts3D 4.0 · reduced-detail educational model. Not for diagnosis. Loaded only when opened; first web download requires internet.',layers:'Skeleton · first 3D module',count:'bones',defaultTitle:'Explore the skeleton',defaultBody:'Start with a bone or region. Highlighting helps locate the selection; isolate a bone to inspect it from every side.' },
}

export default function AnatomyViewer({ language }: { language: Language }) {
  const lang=language === 'uk' || language === 'ru' ? language : 'en'
  const [layer,setLayer]=useState<AnatomyLayer>('skeleton'),[skeletonContext,setSkeletonContext]=useState(true)
  const [organVariant,setOrganVariant]=useState<'general'|'male'>('general')
  const rawPack=anatomyPacks[layer],pack={...rawPack,parts:rawPack.parts.filter(part=>layer!=='organs'||organVariant==='male'||part.variant!=='male')},regions=pack.regions
  const w = {...words[lang],...(layer==='muscles'?muscleCopy[lang]:layer==='organs'||layer==='nervous'?anatomySystemCopy(lang,layer):{})}
  const host = useRef<HTMLDivElement>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null), [hoveredId, setHoveredId] = useState<string | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(() => new Set()), [query, setQuery] = useState(''), [region, setRegion] = useState('all')
  const [view, setView] = useState<AnatomyView|'free'>('front')
  const [visibilityHistory, setVisibilityHistory] = useState<Set<string>[]>([])
  const [tool,setTool]=useState<AnatomyTool>('orbit'), [panelHidden,setPanelHidden]=useState(false)
  const [panelTab,setPanelTab]=useState<'catalog'|'info'>('catalog')
  const [expandedRegions,setExpandedRegions]=useState<Set<string>>(()=>new Set(['skull']))
  const [visibilityFilter,setVisibilityFilter]=useState<'all'|'visible'|'hidden'>('all')
  const listRef=useRef<HTMLDivElement>(null)
  const ui=language==='uk'
    ? { orbit:'Обертати',pan:'Пересувати',select:'Обирати',catalog:'Каталог',info:'Інформація',wide:'Тільки модель',panel:'Показати панель',visible:'Видимі',hidden:'Приховані',all:'Усі кістки',visibility:'Видимість у каталозі',selected:'Вибрана кістка',hint:'Натисни на кістку, щоб дізнатися про неї',source:'Назва в джерелі',location:'Розташування',shortcuts:'F — наблизити вибране · H — сховати · Home — весь скелет',searchClear:'Очистити пошук' }
    : language==='ru'
      ? { orbit:'Вращать',pan:'Перемещать',select:'Выбирать',catalog:'Каталог',info:'Информация',wide:'Только модель',panel:'Показать панель',visible:'Видимые',hidden:'Скрытые',all:'Все кости',visibility:'Видимость в каталоге',selected:'Выбранная кость',hint:'Нажми на кость, чтобы узнать о ней',source:'Название в источнике',location:'Расположение',shortcuts:'F — приблизить выбранное · H — скрыть · Home — весь скелет',searchClear:'Очистить поиск' }
      : { orbit:'Orbit',pan:'Pan',select:'Select',catalog:'Catalog',info:'Information',wide:'Model only',panel:'Show panel',visible:'Visible',hidden:'Hidden',all:'All bones',visibility:'Catalog visibility',selected:'Selected bone',hint:'Click a bone to learn about it',source:'Source name',location:'Location',shortcuts:'F — focus selection · H — hide · Home — overview',searchClear:'Clear search' }
  if(layer==='muscles')Object.assign(ui,muscleUi[lang])
  if(layer==='organs'||layer==='nervous')Object.assign(ui,systemUi[lang])
  const systemLabel=lang==='uk'?'Система':lang==='ru'?'Система':'System'
  const fitLabel=lang==='uk'?'Уся система':lang==='ru'?'Вся система':'Fit system'
  const sourceUrl=layer==='skeleton'?'https://training.seer.cancer.gov/anatomy/skeletal/divisions/':layer==='muscles'?'https://openstax.org/books/anatomy-and-physiology-2e/pages/11-introduction':layer==='nervous'?'https://openstax.org/books/anatomy-and-physiology-2e/pages/12-introduction':'https://openstax.org/books/anatomy-and-physiology-2e/pages/1-2-structural-organization-of-the-human-body'
  const contextLabel=lang==='uk'?'Скелет-орієнтир':lang==='ru'?'Скелет-ориентир':'Skeleton guide'
  const wholeMuscleLabels=lang==='uk'?{focus:'Наблизити весь м’яз',isolate:'Лише цей м’яз'}:lang==='ru'?{focus:'Приблизить всю мышцу',isolate:'Только эта мышца'}:{focus:'Focus whole muscle',isolate:'Isolate whole muscle'}
  const actions = language === 'uk'
    ? { free:'Вільний ракурс', focus:'Наблизити відділ', isolate:'Лише цей відділ', hide:'Сховати відділ', undo:'Скасувати приховування' }
    : language === 'ru'
      ? { free:'Свободный ракурс', focus:'Приблизить отдел', isolate:'Только этот отдел', hide:'Скрыть отдел', undo:'Отменить скрытие' }
      : { free:'Free view', focus:'Focus region', isolate:'Isolate region', hide:'Hide region', undo:'Undo visibility change' }
  const selected = pack.parts.find(part => part.id === selectedId), hovered = pack.parts.find(part => part.id === hoveredId)
  const visibleParts = searchAnatomy(layer,query, region).filter(part=>pack.parts.some(item=>item.id===part.id)).filter(part=>visibilityFilter==='all'||(visibilityFilter==='hidden')===hidden.has(part.id))
  const choosePart = (id:string,fromScene=false) => {
    setSelectedId(id)
    const part=pack.parts.find(part=>part.id===id)
    if(part)setExpandedRegions(current=>new Set([...current,part.region]))
    if(fromScene){setQuery('');setRegion('all');setVisibilityFilter('all')}
  }
  const sceneHidden=useMemo(()=>new Set([...hidden,...(layer==='organs'&&organVariant==='general'?anatomyPacks.organs.parts.filter(part=>part.variant==='male').map(part=>part.id):[])]),[hidden,layer,organVariant])
  const {scene,status,loadingLayer,progress,retry}=useAnatomyScene({host,layer,context:skeletonContext,selectedId,hidden:sceneHidden,tool,
    canvasLabel:lang==='uk'?'3D-анатомія. Обери інструмент обертання, переміщення або вибору. Коліщатко: масштаб; Home: загальний вигляд.':lang==='ru'?'3D-анатомия. Выбери инструмент вращения, перемещения или выбора. Колёсико: масштаб; Home: общий вид.':'3D anatomy. Choose Orbit, Pan or Select. Wheel: zoom; Home: overview.',
    onSelect:id=>choosePart(id,true),onHover:setHoveredId,onViewChange:setView})
  const changeLayer=(next:AnatomyLayer)=>{
    setLayer(next);if(next==='organs'||next==='nervous')setSkeletonContext(false);setSelectedId(null);setHoveredId(null);setHidden(new Set());setVisibilityHistory([]);setQuery('');setRegion('all');setVisibilityFilter('all');setExpandedRegions(new Set([next==='muscles'?'arms':next==='organs'?'circulatory':next==='nervous'?'brain':'skull']))
  }
  useEffect(()=>{
    if(query.trim()||region!=='all')setExpandedRegions(new Set(searchAnatomy(layer,query,region).map(part=>part.region)))
  },[query,region,layer])
  useEffect(()=>{
    if(panelTab!=='catalog'||panelHidden||!selectedId)return
    const list=listRef.current,row=list?.querySelector<HTMLElement>(`[data-part-id="${selectedId}"]`)
    if(!list||!row||!row.getClientRects().length)return
    const r=row.getBoundingClientRect(),l=list.getBoundingClientRect()
    if(r.top<l.top||r.bottom>l.bottom)list.scrollTop+=r.top-l.top-(list.clientHeight-row.clientHeight)/2
  },[selectedId,panelTab,panelHidden,expandedRegions])
  const changeVisibility = (next: Set<string>) => {
    if (next.size === hidden.size && [...next].every(id=>hidden.has(id))) return
    setVisibilityHistory(history=>[...history.slice(-19), hidden]); setHidden(next)
  }
  const reveal = (ids: string[]) => { const next=new Set(hidden); ids.forEach(id=>next.delete(id)); changeVisibility(next) }
  const focus = () => { if (!selectedId) return; reveal([selectedId]); scene.current?.focus(selectedId) }
  const toggleHidden = (id: string) => { const next=new Set(hidden); if(next.has(id))next.delete(id);else next.add(id);changeVisibility(next) }
  const restore = () => { changeVisibility(new Set()); scene.current?.view('front') }
  const isolateParts = (ids: string[]) => { const keep = new Set(ids); changeVisibility(new Set(pack.parts.filter(part=>!keep.has(part.id)).map(part=>part.id))); scene.current?.focusParts(ids) }
  const isolate = () => { if (selectedId) isolateParts([selectedId]) }
  const regionIds = pack.parts.filter(part=>part.region===region).map(part=>part.id)
  const wholeMuscleIds=selected&&layer==='muscles'?pack.parts.filter(part=>part.kind===selected.kind&&part.side===selected.side).map(part=>part.id):[]
  const undo = () => { const previous=visibilityHistory.at(-1); if(previous) { setHidden(previous); setVisibilityHistory(history=>history.slice(0,-1)) } }
  return <section className={'anatomy-workspace'+(panelHidden?' anatomy-panel-hidden':'')} data-anatomy-status={status} data-anatomy-layer={layer} onKeyDown={event=>{
    if(!(event.target instanceof HTMLCanvasElement))return
    if(event.key.toLowerCase()==='f'){event.preventDefault();focus()}
    if(event.key.toLowerCase()==='h'&&selectedId){event.preventDefault();toggleHidden(selectedId)}
  }}>
    <header className="anatomy-topbar"><div><Bone size={20}/><strong>{w.skeleton}</strong><span>{pack.parts.length} {w.count}</span></div><div className="anatomy-layer-controls"><select aria-label={systemLabel} value={layer} onChange={event=>changeLayer(event.target.value as AnatomyLayer)}>{(['skeleton','muscles','organs','nervous'] as const).map(id=><option key={id} value={id}>{anatomyLayerNames[lang][id]}</option>)}</select>{layer==='organs'&&<select aria-label={systemUi[lang].variant} value={organVariant} onChange={event=>{setOrganVariant(event.target.value as 'general'|'male');setSelectedId(null);setHoveredId(null);setHidden(new Set());setVisibilityHistory([]);setRegion('all');setQuery('')}}><option value="general">{systemUi[lang].overview}</option><option value="male">{systemUi[lang].male}</option></select>}{layer!=='skeleton'&&<label><Switch checked={skeletonContext} onChange={event=>setSkeletonContext(event.target.checked)}/>{contextLabel}</label>}<button type="button" className="anatomy-panel-toggle" aria-expanded={!panelHidden} onClick={()=>setPanelHidden(!panelHidden)}>{panelHidden?<PanelRightOpen size={17}/>:<PanelRightClose size={17}/>}<span>{panelHidden?ui.panel:ui.wide}</span></button></div></header>
    <div className="anatomy-workbench">
      <div className="anatomy-stage-column">
        <div className="anatomy-tools" role="group" aria-label={w.controls}>{(['orbit','pan','select'] as const).map(id=><button type="button" key={id} aria-pressed={tool===id} onClick={()=>setTool(id)}>{id==='orbit'?<Rotate3D size={17}/>:id==='pan'?<Move size={17}/>:<MousePointer2 size={17}/>}<span>{ui[id]}</span></button>)}<button type="button" disabled={status!=='ready'} onClick={()=>{changeVisibility(new Set());scene.current?.focusParts(pack.parts.map(part=>part.id))}}><Focus size={17}/><span>{fitLabel}</span></button><span className="anatomy-tools-hint">{ui.hint}</span></div>
        <div className="anatomy-stage" data-anatomy-stage>
          <div ref={host} className="anatomy-canvas-host" />
          {status !== 'ready' && <div className="anatomy-stage-message" role="status">{status==='error'?<><AlertTriangle size={30}/><h3>{w.failed}</h3><p>{w.failureHint}</p><button type="button" className="primary-button" onClick={retry}>{w.retry}</button></>:<><LoaderCircle size={30}/><strong>{progress<100?w.loading:w.preparing}</strong><progress value={progress} max={100}/><span>{Math.round(anatomyPacks[loadingLayer].bytes/1024/1024*10)/10} MB · {progress}%</span></>}</div>}
          <div className="anatomy-stage-top"><span><Layers2 size={14}/>{w.layers}</span>{hidden.size>0&&<button type="button" onClick={restore}><Eye size={14}/>{w.restore} · {hidden.size} {w.hidden}</button>}</div>
          {hovered&&status==='ready'&&<div className="anatomy-hover-label">{anatomyText(language,hovered.label)}</div>}
          <div className="anatomy-camera-bar" aria-label={w.controls}>
            <select aria-label={w.view} value={view} disabled={status!=='ready'} onChange={event=>scene.current?.view(event.target.value as AnatomyView)}><option value="free" disabled>{actions.free}</option>{(['front','back','left','right'] as const).map(view=><option key={view} value={view}>{w[view]}</option>)}</select>
            <button type="button" title={w.minus} aria-label={w.minus} disabled={status!=='ready'} onClick={()=>scene.current?.zoom(1.2)}><ZoomOut size={18}/></button>
            <button type="button" title={w.plus} aria-label={w.plus} disabled={status!=='ready'} onClick={()=>scene.current?.zoom(.83)}><ZoomIn size={18}/></button>
            <button type="button" title={w.reset} aria-label={w.reset} disabled={status!=='ready'} onClick={()=>scene.current?.view('front')}><RotateCcw size={18}/></button>
            {visibilityHistory.length>0&&<button type="button" title={actions.undo} aria-label={actions.undo} onClick={undo}><Undo2 size={18}/></button>}
          </div>
        </div>
        <details className="anatomy-help"><summary><MousePointer2 size={14}/>{w.help}</summary><p>{w.instructions}</p><p>{w.keyboard} {ui.shortcuts}</p></details>
      </div>
      <aside className="anatomy-side-panel" hidden={panelHidden}>
        <div className="anatomy-panel-tabs" role="tablist" aria-label={ui.panel} onKeyDown={event=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
          event.preventDefault()
          const next=event.key==='Home'?'catalog':event.key==='End'?'info':panelTab==='catalog'?'info':'catalog'
          setPanelTab(next);document.getElementById(`anatomy-${next}-tab`)?.focus()
        }}>
          <button type="button" role="tab" tabIndex={panelTab==='catalog'?0:-1} aria-selected={panelTab==='catalog'} aria-controls="anatomy-catalog-panel" id="anatomy-catalog-tab" onClick={()=>setPanelTab('catalog')}><ListTree size={17}/>{ui.catalog}</button>
          <button type="button" role="tab" tabIndex={panelTab==='info'?0:-1} aria-selected={panelTab==='info'} aria-controls="anatomy-info-panel" id="anatomy-info-tab" onClick={()=>setPanelTab('info')}><Info size={17}/>{ui.info}</button>
        </div>
        <section className="anatomy-selection-panel" aria-live="polite" data-anatomy-selection={selectedId??''}>
          {selected?<><small>{ui.selected}</small><h3>{anatomyText(language,selected.label)}</h3><div className="anatomy-selection-actions"><button type="button" onClick={focus} disabled={status!=='ready'}><Focus size={15}/>{w.focus}</button><button type="button" aria-label={hidden.has(selected.id)?w.show:w.hide} title={hidden.has(selected.id)?w.show:w.hide} onClick={()=>toggleHidden(selected.id)}>{hidden.has(selected.id)?<Eye size={15}/>:<EyeOff size={15}/>}</button><button type="button" aria-label={w.isolate} title={w.isolate} onClick={isolate} disabled={status!=='ready'}><Layers2 size={15}/></button></div></>:<><small>3D ATLAS</small><h3>{w.defaultTitle}</h3></>}
        </section>
        <section className="anatomy-information" role="tabpanel" id="anatomy-info-panel" aria-labelledby="anatomy-info-tab" hidden={panelTab!=='info'}>
          {wholeMuscleIds.length>1&&<div className="anatomy-selection-actions anatomy-whole-muscle-actions"><button type="button" disabled={status!=='ready'} onClick={()=>{reveal(wholeMuscleIds);scene.current?.focusParts(wholeMuscleIds)}}><Focus size={15}/>{wholeMuscleLabels.focus}</button><button type="button" disabled={status!=='ready'} onClick={()=>isolateParts(wholeMuscleIds)}><Layers2 size={15}/>{wholeMuscleLabels.isolate}</button></div>}
          {selected?<><dl><div><dt>{ui.location}</dt><dd>{anatomyText(language,selected.location)}</dd></div><div><dt>{w.type}</dt><dd>{anatomyText(language,selected.category)}</dd></div><div><dt>{w.division}</dt><dd>{anatomyText(language,selected.group)}</dd></div></dl><h4>{w.role}</h4><p>{anatomyText(language,selected.role)}</p>{selected.mechanism&&<><h4>{systemUi[lang].mechanism}</h4><p>{anatomyText(language,selected.mechanism)}</p></>}{Boolean(selected.related?.length)&&<><h4>{systemUi[lang].related}</h4><div className="anatomy-related">{selected.related?.map(id=>{const part=pack.parts.find(part=>part.id===id);return part?<button type="button" key={id} onClick={()=>{choosePart(id,true);reveal([id]);scene.current?.focus(id)}}>{anatomyText(language,part.label)}</button>:null})}</div></>}<details><summary>{ui.source}</summary><p>{selected.id} · {selected.sourceName}</p><a href={selected.source} target="_blank" rel="noopener noreferrer">{layer!=='skeleton'?'OpenStax · Anatomy & Physiology 2e':'NCI / SEER'} <ExternalLink size={13}/></a></details></>:<p>{w.defaultBody}</p>}
        </section>
        <section className="anatomy-browser" role="tabpanel" id="anatomy-catalog-panel" aria-labelledby="anatomy-catalog-tab" hidden={panelTab!=='catalog'}>
          <div className="anatomy-search"><Search size={16}/><input type="search" value={query} placeholder={w.search} aria-label={w.search} onChange={event=>setQuery(event.target.value)}/>{query&&<button type="button" aria-label={ui.searchClear} onClick={event=>{setQuery('');event.currentTarget.parentElement?.querySelector('input')?.focus()}}><X size={15}/></button>}</div>
          <div className="anatomy-filters"><select aria-label={w.region} value={region} onChange={event=>setRegion(event.target.value)}><option value="all">{w.all}</option>{Object.keys(regions).map(id=><option value={id} key={id}>{anatomyText(language,regions[id])}</option>)}</select><select aria-label={ui.visibility} value={visibilityFilter} onChange={event=>setVisibilityFilter(event.target.value as 'all'|'visible'|'hidden')}><option value="all">{ui.all}</option><option value="visible">{ui.visible}</option><option value="hidden">{ui.hidden}</option></select></div>
          {region!=='all'&&<div className="anatomy-selection-actions anatomy-region-actions">
            <span>{w.region}</span>
            <button type="button" aria-label={actions.focus} title={actions.focus} disabled={status!=='ready'} onClick={()=>{reveal(regionIds);scene.current?.focusParts(regionIds)}}><Focus size={15}/></button>
            <button type="button" aria-label={actions.isolate} title={actions.isolate} disabled={status!=='ready'} onClick={()=>isolateParts(regionIds)}><Layers2 size={15}/></button>
            <button type="button" aria-label={actions.hide} title={actions.hide} onClick={()=>changeVisibility(new Set([...hidden,...regionIds]))}><EyeOff size={15}/></button>
          </div>}
          <div className="anatomy-list-caption"><span>{visibleParts.length} {w.count}</span><span>{pack.parts.length-hidden.size} {w.visible}</span></div>
          <div ref={listRef} className="anatomy-bone-list">{Object.keys(regions).map(group=>{
            const parts=visibleParts.filter(part=>part.region===group)
            if(!parts.length)return null
            const open=expandedRegions.has(group)
            return <div className="anatomy-region-group" key={group}><button type="button" className="anatomy-region-heading" aria-expanded={open} onClick={()=>setExpandedRegions(current=>{const next=new Set(current);if(next.has(group))next.delete(group);else next.add(group);return next})}><ChevronRight size={15}/><span>{anatomyText(language,regions[group])}</span><small>{parts.length}</small></button><div hidden={!open}>{parts.map(part=><div data-part-id={part.id} className={'anatomy-bone-row'+(selectedId===part.id?' is-selected':'')+(hidden.has(part.id)?' is-hidden':'')} key={part.id}><button type="button" className="anatomy-bone-select" aria-pressed={selectedId===part.id} onClick={()=>choosePart(part.id)}>{anatomyText(language,part.label)}</button><button type="button" className="anatomy-eye" aria-label={`${hidden.has(part.id)?w.show:w.hide}: ${anatomyText(language,part.label)}`} onClick={()=>toggleHidden(part.id)}>{hidden.has(part.id)?<EyeOff size={15}/>:<Eye size={15}/>}</button></div>)}</div></div>
          })}{!visibleParts.length&&<p className="anatomy-empty">{w.empty}</p>}</div>
        </section>
      </aside>
    </div>
    <details className="anatomy-about"><summary>{w.info} · {w.source}</summary><p>{w.scope}</p><p>{w.modelNote}</p><p>{pack.attribution}</p><div><a href={pack.sourceLicense} target="_blank" rel="noopener noreferrer">BodyParts3D · CC BY 4.0 <ExternalLink size={13}/></a><a href={sourceUrl} target="_blank" rel="noopener noreferrer">{layer!=='skeleton'?'OpenStax · Anatomy & Physiology 2e · CC BY 4.0':'NCI / SEER · Skeleton'} <ExternalLink size={13}/></a></div></details>
  </section>
}
