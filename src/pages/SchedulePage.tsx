import { Switch } from '../components/Switch'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Settings2, Share2, Undo2, Redo2, ChevronDown } from 'lucide-react'
import { CurrentLessonCard } from '../components/CurrentLessonCard'
import { ScheduleWorkspace } from '../components/ScheduleWorkspace'
import { ScheduleBellsPanel } from '../components/ScheduleBellsPanel'
import { ScheduleShareDialog } from '../components/ScheduleShareDialog'
import { FormSections, FormStepActions, useFormSections } from '../components/FormSections'
import { ScheduleBulkEditDialog } from '../components/ScheduleBulkEditDialog'
import { LessonDetailsDialog, LessonMaterialFields } from '../components/LessonDetailsDialog'
import { ScheduleCalendarPanel } from '../components/ScheduleCalendarPanel'
import { SchoolEventsCard } from '../components/SchoolEventsCard'
import { StudentPlanner } from '../components/StudentPlanner'
import { SubgroupsPanel } from '../components/SubgroupsPanel'
import { ScheduleActionsMenu } from '../components/ScheduleActionsMenu'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { db } from '../database/db'
import { subjectAvailableForGrade } from '../data/seed'
import { subjectName, useTranslation } from '../i18n'
import { useNow } from '../hooks/useNow'
import { getCurrentDayState, getDayOfWeek, localDateKey, resolveLessonsForDate } from '../services/schedule'
import { defaultSchedulePreferences, moveLesson, transferLessonBlock, validateLessons, safeScheduleUrl, minute } from '../services/scheduleModel'
import { commitSchedule, replaySchedule, scheduleDiff, type ScheduleEdit, type ScheduleChange } from '../services/scheduleHistory'
import { useAppStore } from '../store/useAppStore'
import type { LessonMaterial, ScheduleException, ScheduleLesson, SchedulePreferences, SchoolCalendarDay, Subject } from '../types'

type Tab = 'lessons' | 'bells' | 'calendar' | 'subgroups'
const deviceClass = (): 'mobile' | 'tablet' | 'desktop' => window.innerWidth < 640 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop'
export function SchedulePage() {
  const userId = useAppStore(s => s.userId)!
  return <ScheduleEditor key={userId} userId={userId} />
}
function ScheduleEditor({ userId }: { userId: string }) {
  const { language, t } = useTranslation(), now = useNow()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const tab: Tab = params.get('tab') === 'classmates' ? 'subgroups' : ['bells','calendar','subgroups'].includes(params.get('tab') ?? '') ? params.get('tab') as Tab : 'lessons'
  const setTab = (value: Tab) => setParams(value === 'lessons' ? {} : { tab: value === 'subgroups' ? 'classmates' : value })
  const [requestedDay, setDay] = useState(getDayOfWeek())
  const [device, setDevice] = useState(deviceClass)
  useEffect(() => { const update = () => setDevice(deviceClass()); window.addEventListener('resize', update); return () => window.removeEventListener('resize', update) }, [])
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), pending = useRef(false)
  const [auxiliary,setAuxiliary]=useState<'events'|'planner'|'history'>()
  const [shareOpen, setShareOpen] = useState(false)
  const settingsRequest = params.get('settings')
  useEffect(() => { if (settingsRequest !== null) navigate((settingsRequest==='notifications'?'/settings?section=notifications&setting=lesson-reminders':'/settings?section=schedule'),{replace:true}) }, [settingsRequest,navigate])
  const [selected, setSelected] = useState<string[]>([]), [details, setDetails] = useState<ScheduleLesson>()
  const [lessonForm, setLessonForm] = useState<{ day: number; number: number; lesson?: ScheduleLesson }>()
  const [bulk, setBulk] = useState(false), [transfer, setTransfer] = useState<'move' | 'copy'>()
  const [changeDate, setChangeDate] = useState(''), [calendarDate, setCalendarDate] = useState('')
  const [clipboard, setClipboard] = useState<{ lessons: ScheduleLesson[]; cut: boolean }>()
  const data = useLiveQuery(async () => {
    const settings = await db.settings.where('userId').equals(userId).first(), user = await db.users.get(userId)
    const lessons = await db.scheduleLessons.where('userId').equals(userId).toArray(), linked = new Set(lessons.map(l => l.subjectId))
    return { settings, user, lessons,
      subjects: (await db.subjects.toArray()).filter(s => (!s.userId || s.userId === userId) && (linked.has(s.id) || subjectAvailableForGrade(s, user?.grade ?? 8) && !settings?.hiddenSubjectIds?.includes(s.id))),
      schedules: await db.schedules.where('userId').equals(userId).toArray(),
      templates: await db.bellSchedules.where('userId').equals(userId).toArray(), periods: await db.bellPeriods.where('userId').equals(userId).toArray(),
      exceptions: await db.scheduleExceptions.where('userId').equals(userId).toArray(), calendar: await db.schoolCalendar.where('userId').equals(userId).toArray(),
      events: await db.schoolEvents.where('userId').equals(userId).toArray(), teachers: await db.teachers.where('userId').equals(userId).toArray(),
      books: await db.books.where('userId').equals(userId).toArray(), homework: await db.homework.where('userId').equals(userId).toArray(),
      edits: await db.table<ScheduleEdit>('scheduleEdits').where('userId').equals(userId).toArray(),
    }
  }, [userId])
  const run = (fn: () => Promise<unknown>) => {
    if (pending.current) return
    pending.current = true; setBusy(true); setError('')
    void Promise.resolve().then(fn).catch(e => setError(e instanceof Error ? e.message : 'Не вдалося зберегти. Спробуй ще раз.')).finally(() => { pending.current = false; setBusy(false) })
  }
  if (!data?.settings) return <div className="loading-screen">{t('common.loading')}</div>
  const settings = data.settings
  const prefs: SchedulePreferences = { ...defaultSchedulePreferences, days: settings.showSaturday ? [1,2,3,4,5,6] : [1,2,3,4,5], ...settings.schedulePreferences }
  const days = [...prefs.days].sort((a,b) => (a-prefs.firstDay+7)%7 - (b-prefs.firstDay+7)%7)
  const day = days.includes(requestedDay) ? requestedDay : days[0] ?? 1
  const activeTemplateId = settings.activeBellScheduleId || data.templates[0]?.id
  const activePeriods = data.periods.filter(p => p.templateId === activeTemplateId).toSorted((a,b) => a.lessonNumber-b.lessonNumber)
  const todayLessons = resolveLessonsForDate(now, data.lessons, data.periods, data.subjects, data.exceptions, data.calendar, data.events, activeTemplateId)
  const currentState = getCurrentDayState(now, todayLessons)
  const view = prefs.views[device] ?? settings.scheduleViewMode ?? 'day'
  const selectedLessons = selected.map(id => data.lessons.find(l => l.id === id)).filter((l): l is ScheduleLesson => !!l)
  const selectedIds = new Set(selectedLessons.map(l => l.id))
  const add = (day: number, number?: number) => { setDay(day); setError(''); setLessonForm({ day, number: number ?? Math.max(0,...data.lessons.filter(l => l.dayOfWeek === day).map(l=>l.lessonNumber))+1 }) }
  const writeLessons = async (next: ScheduleLesson[], title: string) => { validateLessons(next); await commitSchedule(userId, title, scheduleDiff('scheduleLessons', data.lessons, next)) }
  const remove = () => { if (selectedLessons.length && confirm('Видалити вибрані уроки? Можна скасувати.')) run(async () => { await writeLessons(data.lessons.filter(l=>!selectedIds.has(l.id)), 'Видалення уроків'); setSelected([]) }) }
  const copy = (cut = false) => { if (selectedLessons.length) setClipboard({ lessons: structuredClone(selectedLessons), cut }) }
  const paste = () => run(async () => {
    if (!clipboard?.lessons.length) return
    const position = selectedLessons.find(l=>l.dayOfWeek===day)?.lessonNumber ?? 'end'
    const next = transferLessonBlock(data.lessons, clipboard.lessons, day, position, activePeriods, !clipboard.cut)
    await writeLessons(next, clipboard.cut ? 'Вирізати та вставити' : 'Вставити копію')
    if (clipboard.cut) setClipboard(undefined)
  })
  const errorBlock = error && <p role="alert" className="schedule-error">{error}</p>
  return <div className="page schedule-page" onKeyDown={e => {
    if (tab!=='lessons'||!(e.target as HTMLElement).closest('.schedule-workspace')||(e.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"],[role="dialog"]')) return
    const key = e.key.toLowerCase(), modifier = e.ctrlKey || e.metaKey
    if (modifier && ['c','x','v','z','y'].includes(key)) { e.preventDefault(); if (key==='c') copy(); if(key==='x') copy(true); if(key==='v') paste(); if(key==='z'||key==='y') run(()=>replaySchedule(userId,key==='y'||e.shiftKey)) }
    if(e.key==='Delete' && tab==='lessons') { e.preventDefault(); remove() }
  }}>
    <PageHeader title={t('nav.schedule')} subtitle="Уроки, дзвінки, матеріали та навчальні події" actions={<><button className="secondary-button" onClick={()=>navigate('/settings?section=schedule')}><Settings2 size={16}/>Налаштування</button><button className="secondary-button" onClick={()=>setShareOpen(true)}><Share2 size={16}/>Імпорт / експорт</button><button className="primary-button" onClick={()=>add(day)}><Plus size={16}/>Додати урок</button></>}/>
    <div className="schedule-action-bar"><button className="secondary-button" disabled={busy || !data.edits.some(e=>!e.undone)} onClick={()=>run(()=>replaySchedule(userId))}><Undo2 size={15}/>Скасувати</button><button className="secondary-button" disabled={busy || !data.edits.some(e=>e.undone)} onClick={()=>run(()=>replaySchedule(userId,true))}><Redo2 size={15}/>Повторити</button><small>{busy?'Збереження…':'Останні 50 змін зберігаються в цьому профілі'}</small></div>
    {errorBlock}
    {tab==='lessons'&&<CurrentLessonCard state={currentState} language={language} compact showCountdown={settings.showCountdown} showMaterials={prefs.showMaterials} dayMaterials={{lessons:todayLessons,settings}}/>}
    <div className="segmented schedule-tabs">{([['lessons','Уроки'],['bells','Дзвінки'],['calendar','Календар'],['subgroups','Однокласники']] as const).map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</div>
    {tab==='lessons' && <ScheduleWorkspace days={days} selectedDay={day} onSelectDay={setDay} view={view} preferences={prefs} savingView={busy} onView={v=>run(async()=>{
      const fresh = await db.settings.get(settings.id); if(!fresh) throw new Error('Профіль не знайдено.')
      const changed = await db.settings.update(settings.id,{ scheduleViewMode:v, schedulePreferences:{...prefs,...fresh.schedulePreferences,views:{...prefs.views,...fresh.schedulePreferences?.views,[device]:v}} })
      if(changed!==1) throw new Error('Не вдалося зберегти вигляд розкладу.')
    })} lessons={data.lessons} subjects={data.subjects} periods={activePeriods} exceptions={data.exceptions} homework={data.homework} now={now} activeLessonId={currentState.type==='lesson'?currentState.current?.id:undefined}
      selected={selected} onSelect={(id,multiple)=>{setSelected(v=>multiple?v.includes(id)?v.filter(x=>x!==id):[...v,id]:[id]);const l=data.lessons.find(x=>x.id===id);if(l)setDay(l.dayOfWeek)}}
      onAdd={add} onEdit={lesson=>{setError('');setLessonForm({day:lesson.dayOfWeek,number:lesson.lessonNumber,lesson})}} onDetails={setDetails}
      onDrop={(id,target,n,swap)=>run(()=>writeLessons(moveLesson(data.lessons,id,target,n,activePeriods,swap?'swap':'insert'),'Перенесення уроку'))}
      actions={<div className="schedule-action-bar">
        {selectedLessons.length>0&&<><strong>Виділено: {selectedLessons.length}</strong><button className="secondary-button" onClick={()=>setTransfer('move')}>Перенести</button><button className="secondary-button" onClick={()=>setTransfer('copy')}>Дублювати</button><button className="secondary-button" onClick={()=>setSelected([])}>Зняти виділення</button></>}
        <ScheduleActionsMenu label={<>{selectedLessons.length?'Дії з виділеним':'Дії з днем'}<ChevronDown size={14}/></>}><div className="schedule-actions-popover" onClick={e=>{if((e.target as HTMLElement).closest('button'))e.currentTarget.closest('details')?.removeAttribute('open')}}>
          {selectedLessons.length?<><button onClick={()=>copy()}>Копіювати</button><button onClick={()=>copy(true)}>Вирізати</button><button onClick={()=>setBulk(true)}>Масова зміна</button><button onClick={remove}>Видалити вибрані</button></>:<><strong className="schedule-action-context">{t('days.'+day)}</strong><button disabled={!data.lessons.some(l=>l.dayOfWeek===day)} onClick={()=>setSelected(data.lessons.filter(l=>l.dayOfWeek===day).map(l=>l.id))}>Виділити весь день</button></>}
          <button onClick={()=>setChangeDate(localDateKey(now))}>Заміна / скасування на дату</button><button onClick={()=>setAuxiliary('history')}>Переглянути зміни</button>
        </div></ScheduleActionsMenu>
        {clipboard&&<button className="secondary-button" onClick={paste}>Вставити ({clipboard.lessons.length})</button>}
      </div>}/>}
    {tab==='bells' && <ScheduleBellsPanel userId={userId} templates={data.templates} periods={data.periods} settings={settings} preferences={prefs} device={device} run={run} busy={busy}/>}
    {tab==='subgroups' && <SubgroupsPanel userId={userId} language={language}/>}
    {tab==='calendar'&&<ScheduleCalendarPanel lessons={data.lessons} periods={data.periods} subjects={data.subjects} exceptions={data.exceptions} calendar={data.calendar} events={data.events} homework={data.homework} preferences={prefs} activeTemplateId={activeTemplateId} onDetails={setDetails} onChange={setChangeDate} onCalendar={setCalendarDate} onManageEvents={()=>setAuxiliary('events')} onPlanner={()=>setAuxiliary('planner')} onHistory={()=>setAuxiliary('history')}/>}
    <Modal open={!!auxiliary} title={auxiliary==='events'?'Події та канікули':auxiliary==='planner'?'Навчальний планер':'Зміни та особливі дні'} onClose={()=>setAuxiliary(undefined)} wide className="schedule-dialog">
      <div className="schedule-auxiliary-body">
        {auxiliary==='events'&&<SchoolEventsCard userId={userId} language={language}/>}
        {auxiliary==='planner'&&<StudentPlanner userId={userId} language={language}/>}
        {auxiliary==='history'&&<div className="schedule-change-list">
          {errorBlock}
          {!data.calendar.length&&!data.exceptions.length&&<div className="schedule-dialog-empty"><strong>Поки що без змін</strong><p>Тут будуть заміни уроків, фактичний час і особливі навчальні дні.</p></div>}
          {data.calendar.toSorted((a,b)=>b.date.localeCompare(a.date)).map(c=><article key={c.id}><span className="schedule-change-date">{c.date}</span><div><strong>{c.title||t('calendar.'+c.type)}</strong><small>Особливий навчальний день</small></div><button className="secondary-button" onClick={()=>{setAuxiliary(undefined);setCalendarDate(c.date)}}>Редагувати</button><button className="secondary-button" disabled={busy} onClick={()=>run(()=>commitSchedule(userId,'Прибрано особливий день',scheduleDiff('schoolCalendar',[c],[])))}>Прибрати</button></article>)}
          {data.exceptions.toSorted((a,b)=>b.date.localeCompare(a.date)||a.lessonNumber-b.lessonNumber).map(c=><article key={c.id}><span className="schedule-change-date">{c.date}<small>Урок № {c.lessonNumber}</small></span><div><strong>{c.actual?'Фактичний час':({changed:'Зміна часу',cancelled:'Скасований урок',replacement:'Заміна',extra:'Додатковий урок'} as Record<string,string>)[c.type]??'Зміна уроку'}</strong><small>{c.startTime&&c.endTime?`${c.startTime}–${c.endTime}`:c.note||'Лише на цю дату'}</small></div><button className="secondary-button" disabled={busy} onClick={()=>run(()=>commitSchedule(userId,'Скасовано зміну уроку',scheduleDiff('scheduleExceptions',[c],[])))}>Відновити за планом</button></article>)}
        </div>}
      </div>
    </Modal>
    <LessonDetailsDialog lesson={details} onClose={()=>setDetails(undefined)}/>
    {shareOpen&&<ScheduleShareDialog open userId={userId} onClose={()=>setShareOpen(false)}/>}
    {lessonForm&&<LessonForm key={lessonForm.lesson?.id??'new'} initial={lessonForm} data={data} userId={userId} days={days} max={prefs.maxLessons} error={error} busy={busy} onClose={()=>setLessonForm(undefined)} onSubmit={(form,materials)=>run(async()=>{
      let subjectId=String(form.get('subjectId')), extra:ScheduleChange[]=[]
      if(subjectId==='custom'){const name=String(form.get('customSubject')).trim();if(!name)throw new Error('Вкажи назву предмета.');subjectId=crypto.randomUUID();extra=scheduleDiff('subjects',[],[{id:subjectId,userId,nameUk:name,nameRu:name,color:String(form.get('color')),icon:'BookOpenText',custom:true,booksCount:0,answersCount:0} satisfies Subject])}
      if(materials.some(m=>!m.title.trim()||m.url&&!safeScheduleUrl(m.url)))throw new Error('Перевір назви й посилання матеріалів.')
      const number=Number(form.get('lessonNumber'))
      const lesson:ScheduleLesson={...lessonForm.lesson,id:lessonForm.lesson?.id??crypto.randomUUID(),userId,scheduleId:lessonForm.lesson?.scheduleId??data.schedules.find(s=>s.active)?.id??'main-'+userId,dayOfWeek:Number(form.get('dayOfWeek')),lessonNumber:number,subjectId,teacher:String(form.get('teacher')),classroom:String(form.get('classroom')),color:String(form.get('color')),note:String(form.get('note')),online:!!String(form.get('onlineUrl')),onlineUrl:String(form.get('onlineUrl')),meal:form.has('meal'),mealNote:String(form.get('mealNote')),isActive:true,bellPeriodId:activePeriods.find(p=>p.lessonNumber===number)?.id??'',materials,replaceSubjectMaterials:form.has('replaceMaterials')}
      const next=[...data.lessons.filter(l=>l.id!==lesson.id),lesson];validateLessons(next)
      if(number>prefs.maxLessons)throw new Error('Перевищено максимум уроків. Зміни налаштування.')
      if(form.has('subjectDefault')){const fresh=await db.settings.get(settings.id);extra.push(...scheduleDiff('settings',[fresh!],[{...fresh!,subjectMaterials:{...fresh?.subjectMaterials,[subjectId]:materials}}]));lesson.materials=[];lesson.replaceSubjectMaterials=false}
      await commitSchedule(userId,'Збереження уроку',[...extra,...scheduleDiff('scheduleLessons',data.lessons,next)]);setLessonForm(undefined)
    })}/>}
    <Modal className="schedule-dialog" open={!!transfer} title={transfer==='copy'?'Дублювати уроки':'Перенести уроки'} onClose={()=>setTransfer(undefined)}><form className="form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{
      const targets=f.getAll('day').map(Number),position=Number(f.get('position'));if(!targets.length)throw new Error('Обери день.')
      let next=data.lessons
      for(const target of targets)next=transferLessonBlock(next,selectedLessons,target,position,activePeriods,transfer==='copy')
      await writeLessons(next,transfer==='copy'?'Дублювання уроків':'Перенесення уроків');setTransfer(undefined);setSelected([])
    })}}>{errorBlock}<p className="span-2">Уроків: {selectedLessons.length}. Наступні уроки зсунуться; жоден не буде перезаписаний.</p>{days.map(d=><label className="check-field" key={d}><input type={transfer==='copy'?'checkbox':'radio'} name="day" value={d} defaultChecked={d===day}/>{t('days.'+d)}</label>)}<label>Вставити з номера<input type="number" name="position" min={1} max={30} defaultValue={1} required/></label><button className="primary-button" disabled={busy}>Застосувати</button></form></Modal>
    {bulk&&<ScheduleBulkEditDialog lessons={selectedLessons} subjects={data.subjects} books={data.books} busy={busy} error={error} onClose={()=>setBulk(false)} onSave={patch=>run(async()=>{await writeLessons(data.lessons.map(l=>selectedIds.has(l.id)?{...l,...patch}:l),'Масова зміна');setBulk(false)})}/>}
    <Modal className="schedule-dialog" open={!!changeDate} title="Зміна лише на дату" onClose={()=>setChangeDate('')}><form className="form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{
      const type=String(f.get('type')) as ScheduleException['type'],date=String(f.get('date')),n=Number(f.get('number'))
      const start=String(f.get('start'))||undefined,end=String(f.get('end'))||undefined
      if((start&&!end)||(!start&&end)||(start&&end&&minute(end)<=minute(start)))throw new Error('Вкажи коректні початок і кінець.')
      if(type==='extra'&&(!start||!end))throw new Error('Додатковий урок потребує часу.')
      const existing=data.exceptions.find(x=>!x.actual&&x.date===date&&x.lessonNumber===n&&((x.type==='extra')===(type==='extra')))
      const item:ScheduleException={id:existing?.id??crypto.randomUUID(),userId,date,lessonNumber:n,type,replacementSubjectId:String(f.get('subject'))||undefined,teacher:String(f.get('teacher'))||undefined,classroom:String(f.get('room'))||undefined,startTime:start,endTime:end,note:String(f.get('note'))}
      await commitSchedule(userId,'Зміна уроку на дату',scheduleDiff('scheduleExceptions',existing?[existing]:[],[item]));setChangeDate('')
    })}}>{errorBlock}<label>Дата<input type="date" name="date" defaultValue={changeDate} required/></label><label>Урок №<input name="number" type="number" min={1} max={30} defaultValue={1} required/></label><label>Дія<select name="type"><option value="cancelled">Скасувати</option><option value="replacement">Замінити</option><option value="changed">Змінити час / кабінет</option><option value="extra">Додатковий урок</option></select></label><label>Предмет<select name="subject"><option value="">Без зміни</option>{data.subjects.map(s=><option key={s.id} value={s.id}>{subjectName(s,language)}</option>)}</select></label><label>Учитель<input name="teacher"/></label><label>Кабінет<input name="room"/></label><label>Початок<input type="time" name="start"/></label><label>Кінець<input type="time" name="end"/></label><label className="span-2">Примітка<textarea name="note"/></label><button className="primary-button" disabled={busy}>Зберегти</button></form></Modal>
    <Modal className="schedule-dialog" open={!!calendarDate} title="Особливий навчальний день" onClose={()=>setCalendarDate('')}><form className="form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{
      const date=String(f.get('date')),existing=data.calendar.find(c=>c.date===date)
      const item:SchoolCalendarDay={id:existing?.id??userId+'-'+date,userId,date,title:String(f.get('title')),type:String(f.get('type')) as SchoolCalendarDay['type'],bellScheduleId:String(f.get('bell'))||undefined}
      await commitSchedule(userId,'Особливий день',scheduleDiff('schoolCalendar',existing?[existing]:[],[item]));setCalendarDate('')
    })}}>{errorBlock}<label>Дата<input type="date" name="date" defaultValue={calendarDate} required/></label><label>Тип<select name="type" defaultValue={data.calendar.find(c=>c.date===calendarDate)?.type??'remote'}>{['holiday','vacation','weekend','remote','shortened','no-lessons'].map(v=><option key={v} value={v}>{t('calendar.'+v)}</option>)}</select></label><label>Назва<input name="title" defaultValue={data.calendar.find(c=>c.date===calendarDate)?.title}/></label><label>Дзвінки<select name="bell" defaultValue={data.calendar.find(c=>c.date===calendarDate)?.bellScheduleId??''}><option value="">Звичайні</option>{data.templates.map(b=><option key={b.id} value={b.id}>{b.nameUk}</option>)}</select></label><button className="primary-button" disabled={busy}>Зберегти</button></form></Modal>
  </div>
}
type FormDataSet = { subjects: Subject[]; teachers: {id:string;fullName:string}[]; books: {id:string;titleUk:string}[] }
function LessonForm({ initial, data, days, max, error, busy, onClose, onSubmit }: { initial:{day:number;number:number;lesson?:ScheduleLesson};data:FormDataSet;userId:string;days:number[];max:number;error:string;busy:boolean;onClose:()=>void;onSubmit:(f:FormData,m:LessonMaterial[])=>void }) {
  const [materials,setMaterials]=useState(initial.lesson?.materials??[]),{t,language}=useTranslation()
  const {section,setSection,revealInvalid}=useFormSections()
  const [subject,setSubject]=useState(initial.lesson?.subjectId??data.subjects[0]?.id??'')
  return <Modal className="schedule-dialog" open title={initial.lesson?'Редагувати урок':'Додати урок'} onClose={()=>!busy&&onClose()} wide><form className="form-grid" onInvalidCapture={revealInvalid} onSubmit={(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();onSubmit(new FormData(e.currentTarget),materials)}}>
    <FormSections labels={language==='ru'?['Урок','Материалы','Дополнительно']:['Урок','Матеріали','Додатково']} value={section} onChange={setSection} disabled={busy}/>
    {error&&<p role="alert" className="schedule-error span-2">{error}</p>}
    <div className="form-grid span-2" data-form-section="0" hidden={section!==0}>
    <label>День<select name="dayOfWeek" defaultValue={initial.day}>{days.map(d=><option key={d} value={d}>{t('days.'+d)}</option>)}</select></label><label>Урок №<input name="lessonNumber" type="number" min={1} max={Math.max(max,initial.number)} defaultValue={initial.number} required/></label>
    <label>Предмет<select name="subjectId" value={subject} onChange={event=>setSubject(event.target.value)}>{data.subjects.map(s=><option key={s.id} value={s.id}>{subjectName(s,language)}</option>)}<option value="custom">+ Власний предмет</option></select></label>{subject==='custom'&&<label>Назва власного предмета<input name="customSubject" maxLength={200} required/></label>}
    <label>Учитель<input name="teacher" list="schedule-teachers" defaultValue={initial.lesson?.teacher} maxLength={200}/><datalist id="schedule-teachers">{data.teachers.map(t=><option key={t.id} value={t.fullName}/>)}</datalist></label><label>Кабінет<input name="classroom" defaultValue={initial.lesson?.classroom} maxLength={100}/></label><label>Колір<input type="color" name="color" defaultValue={initial.lesson?.color??'#7669f3'}/></label><label>Посилання на урок<input name="onlineUrl" type="url" maxLength={2000} defaultValue={initial.lesson?.onlineUrl} placeholder="https://"/></label>
    </div><div className="form-grid span-2" data-form-section="2" hidden={section!==2}>
    <label className="span-2">Примітка<textarea name="note" defaultValue={initial.lesson?.note}/></label>
    <label className="check-field"><Switch name="meal"  defaultChecked={initial.lesson?.meal}/>Харчування після уроку</label><label>Примітка про харчування<input name="mealNote" defaultValue={initial.lesson?.mealNote}/></label>
    </div><div className="form-grid span-2" data-form-section="1" hidden={section!==1}>
    <LessonMaterialFields value={materials} onChange={setMaterials} books={data.books}/>
    <label className="check-field span-2"><Switch name="replaceMaterials"  defaultChecked={initial.lesson?.replaceSubjectMaterials}/>Ці матеріали замінюють типовий набір предмета</label><label className="check-field span-2"><input name="subjectDefault" type="checkbox"/>Зробити цей набір типовим для всіх уроків предмета</label>
    </div><div className="form-actions span-2"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Скасувати</button><FormStepActions section={section} count={3} onChange={setSection} disabled={busy} ru={language === 'ru'}/><button className={section<2?'secondary-button':'primary-button'} disabled={busy}>Зберегти</button></div>
  </form></Modal>
}
