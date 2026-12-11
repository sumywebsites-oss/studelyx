import { DashboardHomework } from "../components/DashboardHomework"
import { DashboardBackground } from '../components/DashboardBackground'
import { DashboardStack } from '../components/DashboardStack'
import {hasDashboardSurfaceStyle} from '../services/dashboardItemStyle'
import {DashboardContainer} from '../components/DashboardContainer'
import {DashboardFocus} from '../components/DashboardFocus'
import '../components/DashboardAdaptive.css'
import { DashboardSurface } from '../components/DashboardSurface'
import { resolveDashboardDetail,needsReadableDashboardFlow } from '../services/dashboardDetail'
import { contextualStackItem,normalizeStackOptions } from '../services/dashboardStack'
import { homeworkRemaining } from '../services/homeworkOverview'
import {homeworkTitle} from '../services/homeworkModel'
import {customWidgetVisible,isCustomWidget,CUSTOM_WIDGET_IDS} from '../services/dashboardCustomWidgets'
import {DashboardCustomCard} from '../components/DashboardCustomCard'
import { packedCollection, dashboardBounds, dashboardCollectionFor, dashboardSurfaceItems } from '../services/dashboardCollections'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, BookOpen, Bookmark, CalendarDays, Clock3, Heart, Search, Sigma } from 'lucide-react'
import { useState, useSyncExternalStore, useRef, useLayoutEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CurrentLessonCard } from '../components/CurrentLessonCard'
import { BirthdayFutureMessageCard } from '../components/BirthdayFutureMessageCard'
import { AcademicStatusCard } from '../components/AcademicStatusCard'
import { TodaySchedule } from '../components/TodaySchedule'
import { StreakWidget } from '../components/StreakWidget'
import { DashboardWeather } from '../components/DashboardWeather'
import { DashboardClock } from '../components/DashboardClock'
import { DashboardDateWidget } from '../components/DashboardDateWidget'
import { DashboardSeason } from '../components/DashboardSeason'
import { SeasonParticles } from '../components/SeasonParticles'
import { calendarSeason, dashboardGreetingKey } from '../services/seasons'
import {currentWeather,subscribeWeather,weatherAtmosphere} from '../services/weatherAtmosphere'
import { DashboardCalendar } from '../components/DashboardCalendar'
import { db } from '../database/db'
import { subjectName, useTranslation } from '../i18n'
import { bookCoverSource } from '../services/bookCovers'
import { BookCover } from '../components/BookCover'
import { useNow } from '../hooks/useNow'
import { getCurrentDayState, localDateKey, resolveLessonsForDate } from '../services/schedule'
import { DASHBOARD_ROW_HEIGHT, DASHBOARD_WIDGET_IDS, completeDashboardPlacements, dashboardDisplayMode, dashboardHiddenSections, dashboardSectionOrder, dashboardPlacementSize, dashboardPlacementStyle, normalizeDashboardOrder } from '../services/dashboardLayout'
import { dashboardItemVisualStyle, normalizeDashboardCanvas, resolveDashboardCanvas } from '../services/dashboardCanvas'
import { useAppStore } from '../store/useAppStore'
import type { DashboardSlotTarget, DashboardItemId, DashboardLayoutDocument, DashboardSectionId, DashboardWidgetId, DashboardWidgetSize } from '../types'
import '../components/HomeLayoutEditor.css'
import './DashboardPage.css'
import './DashboardLessonTile.css'
import '../components/DashboardCanvas.css'

export function DashboardPage({ layoutOverride, embeddedPreview = false, editingCanvas = false, headerOnly = false }: { layoutOverride?: DashboardLayoutDocument; embeddedPreview?: boolean; editingCanvas?: boolean; headerOnly?: boolean } = {}) {
  const { t, language } = useTranslation()
  const userId = useAppStore((state) => state.userId)!
  const navigate = useNavigate()
  const now = useNow()
  const weather=useSyncExternalStore(subscribeWeather,currentWeather)
  const night=weatherAtmosphere(calendarSeason(now),weather,now).night
  const [calendarOpen, setCalendarOpen] = useState(false)
  const storedData = useLiveQuery(async () => {
    const settings = await db.settings.where('userId').equals(userId).first()
    return {
      user: await db.users.get(userId), settings, subjects: await db.subjects.toArray(),
      books: await db.books.where('userId').equals(userId).toArray(), answers: await db.answers.where('userId').equals(userId).toArray(),
      favorites: await db.favorites.where('userId').equals(userId).reverse().sortBy('createdAt'), history: await db.history.where('userId').equals(userId).reverse().sortBy('createdAt'),
      homework: await db.homework.where('userId').equals(userId).toArray(), lessons: await db.scheduleLessons.where('userId').equals(userId).toArray(),
      periods: await db.bellPeriods.where('userId').equals(userId).toArray(),
      exceptions: await db.scheduleExceptions.where('userId').equals(userId).toArray(), calendar: await db.schoolCalendar.where('userId').equals(userId).toArray(),
      schoolEvents: await db.schoolEvents.where('userId').equals(userId).toArray(),
    }
  }, [userId])
  const root=useRef<HTMLDivElement>(null),[metrics,setMetrics]=useState({width:0,font:1})
  const hasData=!!storedData
  useLayoutEffect(()=>{
    const el=root.current;if(!el)return
    const measure=()=>{const width=el.clientWidth,font=(parseFloat(getComputedStyle(document.documentElement).fontSize)||16)/16;setMetrics(previous=>previous.width===width&&previous.font===font?previous:{width,font})}
    const observer=new ResizeObserver(measure),attributes=new MutationObserver(measure);observer.observe(el);attributes.observe(document.documentElement,{attributes:true,attributeFilter:['style','data-font-size']});measure()
    return()=>{observer.disconnect();attributes.disconnect()}
  },[hasData,embeddedPreview])
  if (!storedData) return <div className="loading-screen">{t('common.loading')}</div>
  const data = { ...storedData, settings: storedData.settings && layoutOverride ? {
    ...storedData.settings, dashboardWidgetOrder: layoutOverride.widgetOrder, dashboardHiddenWidgets: layoutOverride.hiddenWidgets,
    dashboardWidgetSizes: layoutOverride.widgetSizes, dashboardSectionOrder: layoutOverride.sectionOrder,
    dashboardHiddenSections: layoutOverride.hiddenSections, dashboardSectionSizes: layoutOverride.sectionSizes,
    dashboardPlacements: layoutOverride.placements, dashboardCanvas: layoutOverride.canvas, dashboardLayoutMode: 'custom' as const,
  } : storedData.settings }
  const calendarDay = data.calendar.find((item) => item.date === localDateKey(now))
  const templateId = calendarDay?.bellScheduleId ?? data.settings?.activeBellScheduleId
  const todayPeriods = data.periods.filter((item) => item.templateId === templateId)
  const todayLessons = resolveLessonsForDate(now, data.lessons, todayPeriods, data.subjects, data.exceptions, data.calendar, data.schoolEvents)
  const dayState = getCurrentDayState(now, todayLessons)
  const recentBook = [...data.books].sort((a, b) => (b.lastOpenedAt ?? '').localeCompare(a.lastOpenedAt ?? ''))[0]
  const recentMaterials = data.history.filter(entry => ['book', 'page', 'answer'].includes(entry.type)).slice(0, 4)
  const greetingKey = dashboardGreetingKey(now,night)
  const widgetOrder = normalizeDashboardOrder(data.settings?.dashboardWidgetOrder, DASHBOARD_WIDGET_IDS)
  const sectionOrder = dashboardSectionOrder(data.settings?.dashboardSectionOrder)
  const hiddenWidgets = new Set((data.settings?.dashboardHiddenWidgets ?? []).filter((id) => DASHBOARD_WIDGET_IDS.includes(id)))
  const hiddenSections = new Set(dashboardHiddenSections(data.settings?.dashboardHiddenSections))
  const layoutMode = dashboardDisplayMode(data.settings)
  const compactLayout = layoutMode === 'compact'
  const canvas = normalizeDashboardCanvas(data.settings?.dashboardCanvas)
  const headerWidgets = compactLayout ? widgetOrder : canvas.headerWidgets ?? []
  const visibleItems = [...widgetOrder, ...sectionOrder]
    .filter((id) => customWidgetVisible(id,canvas.customWidgets) && !headerWidgets.includes(id as DashboardWidgetId) && !hiddenWidgets.has(id as DashboardWidgetId) && !hiddenSections.has(id as DashboardSectionId)) as DashboardItemId[]
  // While dragging, use the exact draft coordinates. Resolve collisions on drop/save.
  const placements = editingCanvas && layoutOverride ? completeDashboardPlacements(layoutOverride.placements) : resolveDashboardCanvas(visibleItems, data.settings?.dashboardPlacements ?? {}, canvas)
  const positionedItems = dashboardSurfaceItems(visibleItems, canvas).sort((left, right) => placements[left].y - placements[right].y || placements[left].x - placements[right].x)
  const readableFlow=!editingCanvas&&!compactLayout&&needsReadableDashboardFlow(metrics.width,metrics.font,positionedItems,placements,canvas.styles)
  const layoutRows = Math.max(1, ...positionedItems.map((id) => placements[id].y + placements[id].h))
  const widgetSize = (id: DashboardWidgetId): DashboardWidgetSize => data.settings?.dashboardWidgetSizes?.[id] ?? (compactLayout || headerWidgets.includes(id as DashboardWidgetId) ? 'normal' : dashboardPlacementSize(placements[id]))
  const sectionSize = (id: DashboardSectionId): DashboardWidgetSize => data.settings?.dashboardSectionSizes?.[id] ?? (compactLayout ? 'normal' : dashboardPlacementSize(placements[id]))
  const locale = language === 'uk' ? 'uk-UA' : language === 'ru' ? 'ru-RU' : language === 'de' ? 'de-DE' : language === 'es' ? 'es-ES' : 'en-GB'
  const dashboardWidget = (id: DashboardWidgetId, detail?: DashboardWidgetSize) => {
    if (hiddenWidgets.has(id)) return null
    const size = detail ?? widgetSize(id)
    if (id === 'date' && detail) return <DashboardDateWidget key={id} now={now} size={size} language={language} onOpen={()=>setCalendarOpen(true)} homework={data.homework} lessons={data.lessons} periods={data.periods} subjects={data.subjects} exceptions={data.exceptions} calendar={data.calendar} events={data.schoolEvents} templateId={data.settings?.activeBellScheduleId}/>
    if (id === 'date') return <button type="button" className={`dashboard-date dashboard-widget-size-${size}`} onClick={() => setCalendarOpen(true)} key={id}><CalendarDays size={17} /><strong>{new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short' }).format(now)}</strong><small>{new Intl.DateTimeFormat(locale, { weekday: 'short', year: 'numeric' }).format(now)}</small></button>
    if (id === 'time') return <DashboardClock now={now} settings={canvas.cards?.clock??data.settings} size={size} key={id} expanded={!!detail} language={language} nextLesson={dayState.next}/>
    if (id === 'weather') return <DashboardWeather language={language} size={size} expanded={!!detail} key={id} />
    return <StreakWidget userId={userId} language={language} now={now} size={size} expanded={!!detail} key={id} />
  }
  const dashboardSection = (id: DashboardSectionId, detail?: DashboardWidgetSize) => {
    if(isCustomWidget(id)){const widget=canvas.customWidgets?.find(w=>w.id===id);return widget?<DashboardCustomCard widget={widget} detail={detail} language={language}/>:null}
    if (hiddenSections.has(id)) return null
    const className = `dashboard-section dashboard-section-${id} dashboard-section-size-${detail ?? sectionSize(id)}`
    if (id === 'continue' && !recentBook) return <section className={`${className} continue-card card`}><div className="section-kicker"><BookOpen size={15} />{t('home.continue')}</div><p>{t('common.noData')}</p><Link to="/books">{t('nav.books')} <ArrowRight size={14} /></Link></section>
    if (id === 'lesson') return <div className={className} key={id}><CurrentLessonCard detail={detail} summary={(()=>{const focus=dayState.type==='lesson'?dayState.current:dayState.next;if(!focus)return null;const books=data.books.filter(b=>b.subjectId===focus.subjectId),tasks=data.homework.filter(h=>h.subjectId===focus.subjectId&&homeworkRemaining(h));return <div className="dashboard-lesson-summary"><strong>{language==='ru'?'Материалы к уроку':'Матеріали до уроку'}</strong>{books.slice(0,1).map(b=><p key={b.id}>📘 {language==='ru'?b.titleRu:b.titleUk}</p>)}{tasks.slice(0,2).map(h=><p key={h.id}>ДЗ · {homeworkTitle(h,language)}</p>)}{!books.length&&!tasks.length&&<p>{language==='ru'?'Материалы пока не добавлены':'Матеріали поки не додані'}</p>}</div>})()} bounded={!compactLayout} dayMaterials={data.settings?{lessons:todayLessons,settings:data.settings}:undefined} state={dayState} language={language} showCountdown={data.settings?.showCountdown} showMaterials={data.settings?.schedulePreferences?.showMaterials} /></div>
    if (id === 'continue' && recentBook) return <section className={`${className} continue-card card`} key={id}><div className="section-kicker"><BookOpen size={15} />{t('home.continue')}</div><div className="continue-body"><BookCover size="mini" style={canvas.cards?.books} src={bookCoverSource(recentBook)} color={recentBook.color} grade={recentBook.grade??data.user?.grade} subject={subjectName(data.subjects.find(item=>item.id===recentBook.subjectId),language)} title={language==='ru'?recentBook.titleRu:recentBook.titleUk} author={recentBook.author} pageCount={recentBook.pageCount} language={language}/><div><span className="muted">{subjectName(data.subjects.find((item) => item.id === recentBook.subjectId), language)}</span><h2>{language === 'ru' ? recentBook.titleRu : recentBook.titleUk}</h2><p>{recentBook.author}</p><div className="progress-track"><span style={{ width: `${recentBook.progress}%` }} /></div><small>{t('books.page')} {recentBook.currentPage} · {recentBook.progress}%</small></div></div>{detail==='large'&&<div className="dashboard-continue-details"><span>{recentBook.grade??data.user?.grade} · {language==='ru'?'класс':'клас'}</span><span>{recentBook.pageCount} · {language==='ru'?'страниц':'сторінок'}</span><span>{language==='ru'?'Осталось':'Залишилось'}: {Math.max(0,100-recentBook.progress)}%</span></div>}<button className="text-button" onClick={() => navigate(`/books/${recentBook.id}`)}>{t('home.continueButton')} <ArrowRight size={15} /></button></section>
    if (id === 'today') return <section className={`${className} card today-card`} key={id}><div className="card-title"><div><span className="section-kicker"><Clock3 size={15} />{t('common.today')}</span><h2>{t('home.todayLessons')}</h2></div><Link to="/schedule">{t('nav.schedule')} <ArrowRight size={14} /></Link></div><TodaySchedule detail={detail} focusDetails={!compactLayout} lessons={todayLessons} state={dayState} language={language} /></section>
    if (id === 'academic') return <div className={className} key={id}><AcademicStatusCard userId={userId} language={language} now={now} detail={detail} /></div>
    if (id === 'homework') return <DashboardHomework key={id} userId={userId} items={data.homework} subjects={data.subjects} now={now} language={language} className={className} detailLimit={detail} preferredSize={data.settings?.dashboardSectionSizes?.homework} preview={embeddedPreview || editingCanvas}/>
    if (id === 'stats') return <section className={`${className} card dashboard-material-card dashboard-material-hub`} key={id}>
      <header className="material-hub-heading"><span className="section-kicker"><BookOpen size={15} />{language === 'ru' ? 'Мои материалы' : language === 'uk' ? 'Мої матеріали' : 'My materials'}</span><Link to="/statistics">{t('nav.statistics')} <ArrowRight size={14} /></Link></header>
      <div className="material-hub-stats"><Link to="/books"><BookOpen size={18} /><strong>{data.books.length}</strong><span>{language === 'ru' ? 'учебники' : 'підручники'}</span></Link><Link to="/answers"><Sigma size={18} /><strong>{data.answers.length}</strong><span>{language === 'ru' ? 'ответы' : 'відповіді'}</span></Link><Link to="/favorites"><Heart size={18} /><strong>{data.favorites.length}</strong><span>{language === 'ru' ? 'сохранено' : 'збережено'}</span></Link></div>
      <div className="material-hub-columns"><section data-material-list="recent">
      <header className="material-hub-column-title"><h2><Clock3 size={14} />{t('home.recent')}</h2><Link to="/statistics#history">{t('nav.history')} <ArrowRight size={14} /></Link></header>
      <div className="activity-list">{recentMaterials.slice(0,detail==='normal'?2:4).map((entry) => <article key={entry.id}><span>{entry.type === 'answer' ? <Sigma size={17} /> : entry.type === 'search' ? <Search size={17} /> : <BookOpen size={17} />}</span><div><strong>{language === 'ru' ? entry.titleRu ?? entry.title : entry.title}</strong><small>{(language === 'ru' ? entry.detailRu ?? entry.detail : entry.detail) ?? new Intl.DateTimeFormat(language === 'uk' ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'short' }).format(new Date(entry.createdAt))}</small></div></article>)}{!recentMaterials.length && <p>{t('common.noData')}</p>}</div>
      </section><section data-material-list="favorites">
      <header className="material-hub-column-title"><h2><Heart size={14} />{t('nav.favorites')}</h2><Link to="/favorites">{language === 'ru' ? 'Открыть' : language === 'uk' ? 'Відкрити' : 'Open'} <ArrowRight size={14} /></Link></header>
      <div className="activity-list">{data.favorites.slice(0, 4).map((item) => <article key={item.id}><span><Bookmark size={17} /></span><div><strong>{language === 'ru' ? item.titleRu ?? item.title : item.title}</strong><small>{language === 'ru' ? item.subtitleRu ?? item.subtitle : item.subtitle}</small></div></article>)}{!data.favorites.length && <p>{t('common.noData')}</p>}</div>
      </section></div>
    </section>
    return null
  }
  const baseTitles = language === 'ru' ? {date:'Дата',time:'Время',weather:'Погода',streak:'Серия',lesson:'Текущий урок',continue:'Продолжить чтение',today:'Сегодняшние уроки',academic:'Учебный год',homework:'Домашние задания',stats:'Мои материалы',recent:'Материалы',favorites:'Избранное'} : language === 'uk' ? {date:'Дата',time:'Час',weather:'Погода',streak:'Серія',lesson:'Поточний урок',continue:'Продовжити читання',today:'Сьогоднішні уроки',academic:'Навчальний рік',homework:'Домашні завдання',stats:'Мої матеріали',recent:'Матеріали',favorites:'Обране'} : {date:'Date',time:'Time',weather:'Weather',streak:'Streak',lesson:'Current lesson',continue:'Continue reading',today:'Today’s lessons',academic:'School year',homework:'Homework',stats:'My materials',recent:'Materials',favorites:'Favorites'}
  const stackTitles:Record<DashboardItemId,string>={...baseTitles,...Object.fromEntries(CUSTOM_WIDGET_IDS.map(id=>[id,canvas.customWidgets?.find(w=>w.id===id)?.title||'Моя картка']))} as Record<DashboardItemId,string>;
  const renderItem = (id: DashboardItemId, capacity: DashboardWidgetSize) => { const detail=resolveDashboardDetail(canvas.styles[id]?.detail,capacity); return DASHBOARD_WIDGET_IDS.includes(id as DashboardWidgetId) ? dashboardWidget(id as DashboardWidgetId,detail) : dashboardSection(id as DashboardSectionId,detail) }
  const renderSurface = (id: DashboardItemId, capacity: DashboardWidgetSize) => {
    const c=dashboardCollectionFor(canvas,id),items=c?.items.filter(item=>visibleItems.includes(item))??[];
    if(c?.kind==='container')return <DashboardContainer collection={c} items={items} canvas={canvas} render={renderItem}/>;
    if(c?.kind==='stack'||c?.kind==='dynamic'){
      const options=normalizeStackOptions(c.stack),targets:DashboardSlotTarget[]=[...items,...(options.focus?['focus' as const]:[])];
      return <DashboardStack key={`${userId}-${c.id}`} collection={c} items={targets} language={language} preview={embeddedPreview} relevant={contextualStackItem(targets,dayState.type,data.homework.some(homeworkRemaining),now,options,c.activeItem)} title={item=>item==='focus'?'Focus Mode':stackTitles[item]} render={item=><DashboardSurface bounded id={item==='focus'?'homework':item} className={`dashboard-stack-member dashboard-styled-item${item!=='focus'&&hasDashboardSurfaceStyle(canvas.styles[item])?' dashboard-stack-custom-surface':''}`} style={item==='focus'?{}:dashboardItemVisualStyle(item,canvas)}>{size=>item==='focus'?<DashboardFocus userId={userId} homework={data.homework} language={language} size={size}/>:renderItem(item,size)}</DashboardSurface>}/>;
    }
    return renderItem(id,capacity)
  }
  return <div ref={root} className={`dashboard-page${embeddedPreview ? ' dashboard-embedded-preview' : ''}`} data-background-readable={canvas.background?.kind!=='none'&&canvas.background?.readable===true} data-dashboard-mode={layoutMode} style={embeddedPreview ? { '--dashboard-rows': layoutRows } as React.CSSProperties : undefined}>
    {embeddedPreview&&<DashboardBackground value={canvas.background} still/>}
    {(!embeddedPreview || headerOnly) && <><header className="dashboard-greeting dashboard-compact-greeting" data-season={data.settings?.seasonalDecorations !== false ? calendarSeason(now) : undefined} data-night={data.settings?.seasonalDecorations !== false && night ? 'true' : undefined}>
      {data.settings?.seasonalDecorations !== false && <DashboardSeason now={now} language={language} decorative/>}
      <div className="dashboard-welcome">{data.settings?.seasonalDecorations !== false && <DashboardSeason now={now} language={language}/>}<h1>{t(greetingKey)}, {data.user?.name}</h1><p>{greetingKey==='home.goodNight'?t('home.nightHint'):language === 'uk' ? 'Зберімо все потрібне для продуктивного дня.' : language === 'ru' ? 'Соберём всё нужное для продуктивного дня.' : 'Everything you need for a productive day.'}</p>
      </div>
      {headerWidgets.length > 0 && <div className="dashboard-live dashboard-compact-widgets">{headerWidgets.filter((id) => !hiddenWidgets.has(id)).map((id) => <div data-dashboard-item={id} className={canvas.styles[id]?'dashboard-header-styled':undefined} style={dashboardItemVisualStyle(id,canvas)} key={id}>{dashboardWidget(id)}</div>)}</div>}
    </header>
    {!headerOnly && <BirthdayFutureMessageCard user={data.user} language={language} />}
    </>}
    {!headerOnly && (compactLayout ? <div className="dashboard-flow-layout">{sectionOrder.filter((id) => visibleItems.includes(id)).map((id) => <div className={`dashboard-flow-item dashboard-flow-size-${sectionSize(id)}`} data-dashboard-item={id} key={id}>{dashboardSection(id)}</div>)}</div>
      : <div className="dashboard-freeform-layout" data-readable-flow={readableFlow||undefined} style={{ height: `${layoutRows * DASHBOARD_ROW_HEIGHT}px` }} data-layout-version={data.settings?.dashboardLayoutVersion ?? 2} data-canvas-mode={canvas.mode}>{canvas.collections?.filter(c=>c.kind==='group'&&c.background).map(c=>{const members=c.items.filter(id=>visibleItems.includes(id));if(members.length<2)return null;return <div key={c.id} className="dashboard-group-background" data-group-background={c.id} aria-hidden="true" style={{...dashboardPlacementStyle(dashboardBounds(members,placements)),background:`color-mix(in srgb, ${c.background!.color} ${c.background!.opacity}%, transparent)`,zIndex:Math.min(...members.map(id=>canvas.layerOrder.indexOf(id)+1))-.5}}/>})}{positionedItems.map((id) => <DashboardSurface id={id} className={`dashboard-freeform-item${canvas.styles[id] && !packedCollection(dashboardCollectionFor(canvas,id)?.kind) ? ' dashboard-styled-item' : ''}${dashboardCollectionFor(canvas,id)?.style ? ' dashboard-styled-collection' : ''}${DASHBOARD_WIDGET_IDS.includes(id as DashboardWidgetId) && !packedCollection(dashboardCollectionFor(canvas,id)?.kind) ? ' dashboard-freeform-widget' : ''}`} style={{ ...dashboardPlacementStyle(placements[id]), ...dashboardItemVisualStyle(id, canvas, packedCollection(dashboardCollectionFor(canvas,id)?.kind)?dashboardCollectionFor(canvas,id)?.style??{}:undefined) } as React.CSSProperties} key={id}>{capacity=>renderSurface(id,capacity)}</DashboardSurface>)}</div>)}
    {!embeddedPreview && data.settings?.seasonalDecorations !== false && data.settings?.seasonalEffects !== false && <SeasonParticles now={now} season={calendarSeason(now)} reducedMotion={data.settings?.reducedMotion}/>}
    {!embeddedPreview && <DashboardCalendar open={calendarOpen} onClose={() => setCalendarOpen(false)} userId={userId} language={language} />}
  </div>
}
