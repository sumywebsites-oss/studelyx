import { useRef, useState } from 'react'
import { Modal } from './Modal'
import { Check, ChevronDown, Clock3, Info, Pencil, Plus, Trash2 } from 'lucide-react'
import { db } from '../database/db'
import { commitSchedule, scheduleDiff } from '../services/scheduleHistory'
import { changeBreak, clock, generatePeriods, minute, validatePeriods } from '../services/scheduleModel'
import type { BellPeriod, BellSchedule, SchedulePreferences, UserSettings } from '../types'
import './ScheduleBellsPanel.css'

type BellView = SchedulePreferences['bellView']
export function ScheduleBellsPanel({ userId, templates, periods, settings, preferences, device, run, busy = false }: { userId: string; templates: BellSchedule[]; periods: BellPeriod[]; settings: UserSettings; preferences: SchedulePreferences; device: 'mobile'|'tablet'|'desktop'; run: (fn: () => Promise<unknown>) => void; busy?: boolean }) {
  const active = templates.find(t => t.id === settings.activeBellScheduleId) ?? templates[0]
  const rows = periods.filter(p => p.templateId === active?.id).toSorted((a, b) => a.lessonNumber - b.lessonNumber)
  const lessonTotal = rows.reduce((sum,p)=>sum+minute(p.endTime)-minute(p.startTime),0)
  const breakTotal = rows.slice(0,-1).reduce((sum,p,i)=>sum+Math.max(0,minute(rows[i+1].startTime)-minute(p.endTime)),0)
  const [preset, setPreset] = useState(false)
  const [presetType, setPresetType] = useState<string>('first')
  const view = preferences.bellViews?.[device] ?? preferences.bellView
  const write = async (next: BellPeriod[], label: string) => {
    validatePeriods(next)
    await commitSchedule(userId, label, scheduleDiff('bellPeriods', rows, next))
  }
  const activate = async (id: string) => {
    if (!templates.some(t=>t.id===id)) throw new Error('Шаблон не знайдено.')
    const fresh = await db.settings.get(settings.id)
    if (!fresh) throw new Error('Профіль не знайдено.')
    await commitSchedule(userId, 'Активний шаблон дзвінків', [...scheduleDiff('settings', [fresh], [{ ...fresh, activeBellScheduleId: id }]), ...scheduleDiff('bellSchedules', templates, templates.map(t => ({ ...t, active: t.id === id })))])
  }
  const changeView = (next: BellView) => run(async()=>{
    const fresh=await db.settings.get(settings.id)
    if(!fresh) throw new Error('Профіль не знайдено.')
    await db.settings.update(settings.id,{schedulePreferences:{...preferences,...fresh.schedulePreferences,bellViews:{...preferences.bellViews,...fresh.schedulePreferences?.bellViews,[device]:next}}})
  })
  const presets = [ ['first', 'Перша зміна', '08:00', 45], ['second', 'Друга зміна', '13:30', 45], ['short', 'Скорочені уроки', '08:00', 30], ['holiday', 'Святковий день', '08:00', 35], ['saturday', 'Субота', '09:00', 40], ['custom', 'Власний шаблон', '08:00', preferences.lessonMinutes] ] as const
  const base = presets.find(p => p[0] === presetType)!
  return <section className="schedule-bells-v2" data-bell-view={view} aria-busy={busy}>
    <div className="bell-toolbar">
      <label>Шаблон<select aria-label="Шаблон дзвінків" value={active?.id ?? ''} disabled={busy} onChange={e => { const id=e.currentTarget.value; run(() => activate(id)) }}>{templates.map(t => <option key={t.id} value={t.id}>{t.nameUk}</option>)}</select></label>
      <button type="button" onClick={() => setPreset(!preset)} disabled={busy} aria-expanded={preset} aria-label="+ Шаблон" className="secondary-button bell-preset-button"><Plus size={16}/>Шаблон</button>
      <label>Вигляд<select aria-label="Вигляд дзвінків" value={view} disabled={busy} onChange={e => changeView(e.currentTarget.value as BellView)}><option value="table">Таблиця</option><option value="cards">Картки</option><option value="timeline">Шкала часу</option><option value="compact">Компактно</option></select></label>
      <span className="bell-active-summary" role="status">{busy?'Зберігаємо…':rows.length?<><Clock3 size={15}/>{rows[0].startTime}–{rows.at(-1)!.endTime}<small>{rows.length} уроків</small></>:'У цьому шаблоні ще немає дзвінків'}</span>
    </div>
    {preset && <form className="bell-preset-form form-grid" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => {
      const id = crypto.randomUUID(), generated = generatePeriods(userId, id, String(f.get('start')), Number(f.get('count')), Number(f.get('duration')), Array(30).fill(Number(f.get('break'))))
      const name = String(f.get('name')).trim(); if (!name) throw new Error('Вкажи назву.')
      const fresh = await db.settings.get(settings.id); if(!fresh)throw new Error('Профіль не знайдено.')
      await commitSchedule(userId, 'Новий шаблон дзвінків', [...scheduleDiff('bellSchedules', templates, [...templates.map(t => ({ ...t, active: false })), { id, userId, nameUk: name, nameRu: name, shift: presetType === 'second' ? 2 : 1, active: true }]), ...scheduleDiff('bellPeriods', [], generated), ...scheduleDiff('settings', [fresh], [{ ...fresh, activeBellScheduleId: id }])]); setPreset(false)
    }) }}>
      <label>Зразок<select disabled={busy} value={presetType} onChange={e => setPresetType(e.currentTarget.value)}>{presets.map(p => <option key={p[0]} value={p[0]}>{p[1]}</option>)}</select></label>
      <label>Назва<input key={presetType + 'name'} name="name" defaultValue={base[1]} required maxLength={120} disabled={busy}/></label><label>Початок<input key={presetType} type="time" name="start" defaultValue={base[2]} required disabled={busy}/></label><label>Уроків<input key={presetType+'count'} name="count" type="number" min={1} max={30} defaultValue={presetType === 'saturday' ? 5 : 7} required disabled={busy}/></label><label>Тривалість, хв<input key={presetType + 'duration'} name="duration" type="number" min={1} max={240} defaultValue={base[3]} required disabled={busy}/></label><label>Перерва, хв<input name="break" type="number" min={0} max={180} defaultValue={preferences.breakMinutes} required disabled={busy}/></label><div className="span-2 bell-preset-footer"><small>Інші шаблони залишаться. Створення можна скасувати.</small><button className="primary-button" disabled={busy}>Створити та застосувати</button></div>
    </form>}
    <details className="bell-help"><summary><Info size={15}/>Як налаштувати перерви<ChevronDown size={14}/></summary><p><strong>0 хв — уроки без перерви.</strong> Зміни початок, кінець або перерву й натисни «Зберегти» у рядку. Наступні дзвінки зсунуться зі збереженням тривалості уроків. Перетин часу не буде збережено.</p></details>
    {rows.length > 0 && <details className="bell-day-overview" key={view} open={view==='timeline'}><summary><Clock3 size={16}/><strong>Шкала дня</strong><span>{lessonTotal} хв навчання · {breakTotal} хв перерв</span><ChevronDown size={15}/></summary><div className="bell-timeline-scroll"><div className="bell-time-track" aria-label="Тривалість уроків і перерв">{rows.flatMap((p, i) => [<div key={p.id} style={{ flex: minute(p.endTime) - minute(p.startTime) }}><strong>№ {p.lessonNumber}</strong><small>{p.startTime}–{p.endTime}</small></div>, ...(rows[i + 1] && minute(rows[i + 1].startTime) > minute(p.endTime) ? [<span key={p.id + '-break'} style={{ flex: minute(rows[i + 1].startTime) - minute(p.endTime) }} title={'Перерва '+(minute(rows[i + 1].startTime) - minute(p.endTime))+' хв'}><small>{minute(rows[i + 1].startTime) - minute(p.endTime)} хв</small></span>] : [])])}</div></div><p>Кольорові відрізки — уроки, проміжки — перерви. Час визначає активний шаблон, а не наявність уроків сьогодні.</p></details>}
    <div className={'bell-v2-rows bell-view-'+view}>{rows.map((p, i) => <BellRow key={p.id+'-'+p.startTime+'-'+p.endTime+'-'+rows[i+1]?.startTime} period={p} next={rows[i+1]} view={view} busy={busy} onSave={(start,end,pause)=>{
      const next=rows.map(row=>row.id===p.id?{...row,startTime:start,endTime:end}:row)
      return write(pause===undefined?next:changeBreak(next,p.id,pause),'Час дзвінка та перерви')
    }} onRemove={()=>{if(confirm('Видалити дзвінок № '+p.lessonNumber+'? Уроки залишаться, але їхній час потрібно буде налаштувати.'))run(()=>write(rows.filter(v=>v.id!==p.id),'Видалення дзвінка'))}}/>)}</div>
    <button className="secondary-button bell-add" disabled={busy || !active || rows.length >= 30} onClick={() => run(() => { const start = rows.length ? clock(minute(rows.at(-1)!.endTime) + preferences.breakMinutes) : '08:00'; const item = generatePeriods(userId, active!.id, start, 1, preferences.lessonMinutes, [0])[0]; return write([...rows, { ...item, lessonNumber: (rows.at(-1)?.lessonNumber ?? 0) + 1 }], 'Додано дзвінок') })}><Plus size={16}/>Дзвінок</button>
  </section>
}


function BellRow({period:p,next,view,busy,onSave,onRemove}:{period:BellPeriod;next?:BellPeriod;view:BellView;busy:boolean;onSave:(start:string,end:string,pause?:number)=>Promise<void>;onRemove:()=>void}) {
  const [editing,setEditing]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('')
  const [start,setStart]=useState(p.startTime),[end,setEnd]=useState(p.endTime)
  const originalPause=next?minute(next.startTime)-minute(p.endTime):undefined
  const [pause,setPause]=useState(String(originalPause??0)),pending=useRef(false)
  const readonly=view!=='table',locked=busy||saving
  const dirty=start!==p.startTime||end!==p.endTime||pause!==String(originalPause??0)
  const validTime=/^([01]\d|2[0-3]):[0-5]\d$/
  const duration=validTime.test(start)&&validTime.test(end)?minute(end)-minute(start):0
  const close=()=>{if(locked)return;if(dirty&&!confirm('Вийти без збереження змін дзвінка?'))return;setEditing(false);setStart(p.startTime);setEnd(p.endTime);setPause(String(originalPause??0));setError('')}
  const save=async()=>{if(pending.current)return;pending.current=true;setSaving(true);setError('');try{await onSave(start,end,next?Number(pause):undefined);setEditing(false)}catch(reason){setError(reason instanceof Error?reason.message:String(reason))}finally{pending.current=false;setSaving(false)}}
  const form=<form className="bell-v2-row" onSubmit={e=>{e.preventDefault();void save()}}>
    <strong className="bell-number">№ {p.lessonNumber}</strong>
    <label>Початок<input aria-label={'Початок '+p.lessonNumber} name="start" type="text" inputMode="text" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" placeholder="08:00" required disabled={locked} value={start} onChange={e=>setStart(e.target.value)}/></label>
    <label>Кінець<input aria-label={'Кінець '+p.lessonNumber} name="end" type="text" inputMode="text" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" placeholder="08:00" required disabled={locked} value={end} onChange={e=>setEnd(e.target.value)}/></label>
    <span className="bell-duration">{validTime.test(start)&&validTime.test(end)&&duration>0?duration:'—'} хв<small>урок</small></span>
    {next?<label>Перерва, хв<input aria-label={'Перерва після '+p.lessonNumber} name="pause" type="number" min={0} max={180} required disabled={locked} value={pause} onChange={e=>setPause(e.target.value)}/></label>:<span className="bell-final">Кінець занять</span>}
    {readonly&&<p className="bell-edit-impact">{next?'Зміна перерви зсуне наступні дзвінки зі збереженням тривалості уроків.':'Це останній дзвінок: після нього заняття завершено.'} Зміни можна скасувати в історії розкладу.</p>}
    <div className="bell-row-actions"><button className="primary-button" disabled={locked}><Check size={15}/>{saving?'Зберігаємо…':'Зберегти'}</button>{readonly&&<button type="button" className="secondary-button" disabled={locked} onClick={close}>Скасувати</button>}<button type="button" className="icon-button" disabled={locked} aria-label={'Видалити дзвінок '+p.lessonNumber} onClick={onRemove}><Trash2 size={15}/></button></div>
    {error&&<p className="schedule-error bell-edit-error" role="alert">{error}</p>}
  </form>
  return <article className="bell-row-shell">{readonly?<><button type="button" className="bell-summary-row" disabled={locked} aria-haspopup="dialog" aria-expanded={editing} aria-label={'Редагувати дзвінок '+p.lessonNumber} onClick={()=>setEditing(true)}><strong>№ {p.lessonNumber}</strong><span>{p.startTime}–{p.endTime}</span><small>{minute(p.endTime)-minute(p.startTime)} хв</small><small>{originalPause===undefined?'Кінець занять':originalPause===0?'Без перерви':'Перерва '+originalPause+' хв'}</small><Pencil size={14}/>{view==='cards'&&<span className="bell-duration-meter" aria-hidden="true"><i style={{width:(100*(minute(p.endTime)-minute(p.startTime))/(minute(p.endTime)-minute(p.startTime)+Math.max(0,originalPause??0)))+'%'}}/></span>}</button><Modal open={editing} onClose={close} title={'Дзвінок № '+p.lessonNumber} className="bell-editor-modal">{form}</Modal></>:form}</article>
}
