import {markManualScheduleLessonOpen} from '../services/lessonAutoOpen'
import { Edit3, ExternalLink, GripVertical, Plus, CalendarDays, Columns3, LayoutGrid, List, Rows3, Table2 } from 'lucide-react'
import { ScheduleViewPicker } from './ScheduleViewPicker'
import { useRef, useState, type CSSProperties, type ReactNode, type DragEvent } from 'react'
import { subjectName, useTranslation } from '../i18n'
import { getDayOfWeek, localDateKey } from '../services/schedule'
import { safeScheduleUrl, scheduleViews, minute } from '../services/scheduleModel'
import type { BellPeriod, Homework, ScheduleException, ScheduleLesson, SchedulePreferences, ScheduleView, Subject } from '../types'
import './ScheduleLessonsPanel.css'
import './ScheduleV2.css'

interface Props {
  days: number[]; selectedDay: number; onSelectDay: (day: number) => void;
  view: ScheduleView; onView: (view: ScheduleView) => void; savingView: boolean;
  preferences: SchedulePreferences; lessons: ScheduleLesson[]; subjects: Subject[]; periods: BellPeriod[]; exceptions: ScheduleException[]; homework: Homework[];
  now: Date; activeLessonId?: string; actions: ReactNode; selected: string[]; onSelect: (id: string, multiple: boolean) => void;
  onAdd: (day: number, number?: number) => void; onEdit: (lesson: ScheduleLesson) => void; onDetails: (lesson: ScheduleLesson) => void;
  onDrop: (id: string, day: number, number: number, swap: boolean) => void;
}
const scheduleViewLabels: Record<ScheduleView, string> = { day: 'День', cards: 'Картки', table: 'Таблиця', week: 'Тиждень', timeline: 'Шкала часу', compact: 'Компактно' }
const viewIcons = {day:CalendarDays,cards:LayoutGrid,table:Table2,week:Columns3,timeline:Rows3,compact:List}
export function ScheduleWorkspace(p: Props) {
  const { t, language } = useTranslation(), prefs = p.preferences
  const [drag, setDrag] = useState<{ id: string; x?: number; y?: number } | null>(null), [hover, setHover] = useState('')
  const dragRef = useRef<string | null>(null), hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), suppressClick = useRef(false)
  const today = getDayOfWeek(p.now), multi = p.view === 'week' || p.view === 'table'
  const dayLessons = (day: number) => p.lessons.filter(l => l.dayOfWeek === day).toSorted((a, b) => a.lessonNumber - b.lessonNumber)
  const targetAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-day]')
  const finish = () => { clearTimeout(hold.current); dragRef.current = null; setDrag(null); setHover('') }
  const validPeriods = p.periods.filter(b => /^\d{2}:\d{2}$/.test(b.startTime) && /^\d{2}:\d{2}$/.test(b.endTime))
  const start = Math.min(...validPeriods.map(b => minute(b.startTime)), 8 * 60), end = Math.max(...validPeriods.map(b => minute(b.endTime)), start + 60)
  const dropProps = (day: number, number: number) => ({
    'data-drop-day': day, 'data-drop-number': number,
    onDragOver: (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; setHover(`${day}:${number}`) },
    onDrop: (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); if (dragRef.current) p.onDrop(dragRef.current, day, number, e.shiftKey); finish() },
  })
  const renderLesson = (lesson: ScheduleLesson, inTable = false) => {
    const exception = lesson.dayOfWeek === today ? p.exceptions.find(e => !e.actual && e.date === localDateKey(p.now) && e.lessonNumber === lesson.lessonNumber && e.type !== 'extra') : undefined
    const effective = { ...lesson, teacher: exception?.teacher ?? lesson.teacher, classroom: exception?.classroom ?? lesson.classroom, subjectId: exception?.replacementSubjectId ?? lesson.subjectId }
    const subject = p.subjects.find(s => s.id === effective.subjectId), b = p.periods.find(b => b.lessonNumber === lesson.lessonNumber)
    const from = exception?.startTime ?? b?.startTime, to = exception?.endTime ?? b?.endTime, label = subjectName(subject, language)
    const homeworkCount = p.homework.filter(h => h.subjectId === effective.subjectId && !['done', 'archived', 'none'].includes(h.status)).length
    const selected = p.selected.includes(lesson.id), target = hover === `${lesson.dayOfWeek}:${lesson.lessonNumber}`
    return <article key={lesson.id} tabIndex={0} role="option" aria-selected={selected} aria-label={`${label}, ${t(`days.${lesson.dayOfWeek}`)}, ${lesson.lessonNumber}`}
      data-lesson-id={lesson.id} {...dropProps(lesson.dayOfWeek, lesson.lessonNumber)}
      className={`schedule-lesson-row${selected ? ' is-selected' : ''}${target ? ' is-drop-target' : ''}${drag?.id === lesson.id ? ' is-dragging' : ''}${exception?.type === 'cancelled' ? ' is-cancelled' : ''}${p.activeLessonId === lesson.id ? ' is-current' : ''}`}
      style={{ '--lesson-color': prefs.showColor ? lesson.color : 'transparent', ...(p.view === 'timeline' && from && to ? { position: 'absolute', top: (minute(from) - start) * 3, height: Math.max(42, (minute(to) - minute(from)) * 3), left: 64, right: 8 } : {}) } as CSSProperties}
      draggable onDragStart={e => { dragRef.current = lesson.id; e.dataTransfer.setData('text/plain', lesson.id); e.dataTransfer.effectAllowed = 'move'; setDrag({ id: lesson.id }) }} onDragEnd={finish}
      onPointerDown={e => { if (!(e.target as HTMLElement).closest('button,a')) { clearTimeout(hold.current); hold.current = setTimeout(() => { p.onSelect(lesson.id, true); suppressClick.current = true }, 450) } }}
      onPointerUp={() => clearTimeout(hold.current)} onPointerCancel={() => clearTimeout(hold.current)} onPointerMove={() => clearTimeout(hold.current)}
      onClick={e => { if ((e.target as HTMLElement).closest('button,a')) return; if (suppressClick.current) { suppressClick.current = false; return } if (e.ctrlKey || e.metaKey) p.onSelect(lesson.id, true); else p.onDetails(effective) }}
      onKeyDown={e => { if (e.target !== e.currentTarget) return; if (e.key === ' ') { e.preventDefault(); p.onSelect(lesson.id, e.ctrlKey || e.metaKey) } if (e.key === 'Enter') p.onDetails(effective) }}>
      {!inTable && <div className="schedule-lesson-clock">{prefs.showNumber && <small>№ {lesson.lessonNumber}</small>}<strong>{from ?? '—'}</strong><small>{to ?? '—'}</small></div>}
      <div className="schedule-lesson-info"><div className="schedule-subject-line"><h3>{label}</h3><button type="button" className="schedule-pencil" aria-label={`Редагувати ${label}`} onClick={() => p.onEdit(lesson)}><Edit3 size={14} /></button></div>
        {prefs.showTeacher && effective.teacher && <p className="lesson-teacher">{effective.teacher}</p>}{prefs.showRoom && effective.classroom && <p>Каб. {effective.classroom}</p>}
        <div className="schedule-lesson-labels">{p.activeLessonId === lesson.id && <span>Зараз</span>}{exception && <span>{exception.type === 'cancelled' ? 'Скасовано сьогодні' : 'Зміна сьогодні'}</span>}{prefs.showHomework && homeworkCount > 0 && <span>ДЗ: {homeworkCount}</span>}{prefs.showMeals && lesson.meal && <span>{lesson.mealNote || 'Харчування після уроку'}</span>}</div>
        {prefs.showOnline && safeScheduleUrl(lesson.onlineUrl) && exception?.type !== 'cancelled' && <a className="schedule-join" onClick={()=>markManualScheduleLessonOpen(lesson)} href={lesson.onlineUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} /> Приєднатися</a>}
      </div>
      <button type="button" className="schedule-drag-handle" aria-label={`Перенести ${label}`} title="Перетягни або виділи урок і обери Перенести" onClick={e => { e.stopPropagation(); p.onSelect(lesson.id, false) }}
        onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); dragRef.current = lesson.id; setDrag({ id: lesson.id, x: e.clientX, y: e.clientY }) }}
        onPointerMove={e => { if (!dragRef.current) return; const target = targetAt(e.clientX, e.clientY); setHover(target ? `${target.dataset.dropDay}:${target.dataset.dropNumber}` : ''); setDrag({ id: dragRef.current, x: e.clientX, y: e.clientY }) }}
        onPointerUp={e => { const id = dragRef.current, target = targetAt(e.clientX, e.clientY); if (id && target) p.onDrop(id, Number(target.dataset.dropDay), Number(target.dataset.dropNumber), e.shiftKey); finish() }} onPointerCancel={finish}><GripVertical size={15} /></button>
    </article>
  }
  return <section className={`schedule-lessons-panel schedule-workspace view-${p.view} density-${prefs.density}`} data-schedule-view={p.view}>
    <header className="schedule-view-toolbar"><div><span className="section-kicker">Щотижневий розклад</span><p>Натисни предмет — деталі. Утримуй — виділення. Перетягни за ручку — перенос.</p></div><ScheduleViewPicker value={p.view} label="Вигляд розкладу" disabled={p.savingView} onChange={p.onView} options={scheduleViews.map(value=>{const Icon=viewIcons[value];return {value,label:scheduleViewLabels[value],icon:<Icon size={16}/>}})}/></header>
    {!multi && <div className="schedule-day-picker" role="group" aria-label="День тижня">{p.days.map(day => <button key={day} aria-pressed={p.selectedDay === day} onClick={() => p.onSelectDay(day)}><span>{t(`days.${day}`)}</span>{day === today && <span className="schedule-today-badge">Сьогодні</span>}</button>)}</div>}
    {p.actions}
    {drag && <div className="schedule-drag-status" role="status">{hover ? `Відпусти: ${t(`days.${hover.split(':')[0]}`)}, урок ${hover.split(':')[1]}` : 'Можна перенести в інший день або між уроками'} · Shift — обмін місцями</div>}
    {drag?.x !== undefined && <div className="schedule-drag-ghost" style={{ left: drag.x + 14, top: (drag.y ?? 0) + 14 }}>{subjectName(p.subjects.find(s => s.id === p.lessons.find(l => l.id === drag.id)?.subjectId), language)}</div>}
    {p.view === 'table' ? <div className="schedule-table-scroll"><table className="schedule-week-table"><thead><tr><th>№ / Час</th>{p.days.map(day => <th key={day}>{t(`days.${day}`)}{day === today && <span className="schedule-today-badge">Сьогодні</span>}</th>)}</tr></thead><tbody>{Array.from({ length: Math.min(30, Math.max(...p.lessons.map(l => l.lessonNumber), prefs.showEmpty ? p.periods.length : 0, 1)) }, (_, i) => i + 1).map(n => <tr key={n}><th>{n}<small>{p.periods.find(b => b.lessonNumber === n)?.startTime ?? '—'}</small></th>{p.days.map(day => { const lesson = p.lessons.find(l => l.dayOfWeek === day && l.lessonNumber === n); return <td key={day} {...dropProps(day, n)}>{lesson ? renderLesson(lesson, true) : <button className="schedule-empty-slot" onClick={() => p.onAdd(day, n)}>+ Урок</button>}</td> })}</tr>)}</tbody></table></div>
    : <div className="schedule-days-scroll"><div className="schedule-days-layout" style={p.view === 'week' ? { gridTemplateColumns: `repeat(${p.days.length}, minmax(185px, 1fr))` } : undefined}>{(multi ? p.days : [p.selectedDay]).map(day => {
      const lessons = dayLessons(day), next = Math.max(0, ...lessons.map(l => l.lessonNumber)) + 1
      return <section className="schedule-day-sheet" data-schedule-day={day} key={day} {...dropProps(day, next)}>
        <header><div><h2>{t(`days.${day}`)}</h2>{day === today && <span className="schedule-today-badge">Сьогодні</span>}</div><button className="icon-button" aria-label={`Додати урок · ${t(`days.${day}`)}`} onClick={() => p.onAdd(day)}><Plus size={16} /></button></header>
        <div className="schedule-lesson-rows" style={p.view === 'timeline' ? { position: 'relative', height: (end - start) * 3 + 15 } : undefined} role="listbox" aria-label={`Уроки · ${t(`days.${day}`)}`} aria-multiselectable>
          {p.view === 'timeline' && Array.from({ length: Math.ceil((end - start) / 30) + 1 }, (_, i) => <span className="schedule-time-tick" key={i} style={{ top: i * 90 }}>{`${String(Math.floor((start + i * 30) / 60)).padStart(2, '0')}:${String((start + i * 30) % 60).padStart(2, '0')}`}</span>)}
          {lessons.map(l => renderLesson(l))}
          {p.view === 'timeline' && day === today && p.now.getHours() * 60 + p.now.getMinutes() >= start && p.now.getHours() * 60 + p.now.getMinutes() <= end && <div className="schedule-now-line" style={{ top: (p.now.getHours() * 60 + p.now.getMinutes() - start) * 3 }}><span>Зараз</span></div>}
        </div>
        {!lessons.length && <p className="schedule-day-empty">{t('schedule.noLessons')}</p>}
        {prefs.showMeals && prefs.meals.filter(m => m.days.includes(day)).map(m => <div className="schedule-meal" key={m.id}>🍽 {m.startTime}–{m.endTime} · {m.title}</div>)}
        <button className={`schedule-day-add${hover === `${day}:${next}` ? ' is-drop-target' : ''}`} {...dropProps(day, next)} onClick={() => p.onAdd(day)}>+ {drag ? 'Перенести сюди' : 'Додати урок'}</button>
      </section>
    })}</div></div>}
  </section>
}
