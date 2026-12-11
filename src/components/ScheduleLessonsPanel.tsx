import {markManualScheduleLessonOpen} from '../services/lessonAutoOpen'
import { ArrowDown, ArrowUp, BookOpen, CalendarDays, Check, Clock3, Edit3, ExternalLink, FileText, GripVertical, LayoutGrid, List, Plus, Trash2, Utensils } from 'lucide-react'
import type { CSSProperties, DragEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { subjectName, useTranslation } from '../i18n'
import { getDayOfWeek, localDateKey } from '../services/schedule'
import type { BellPeriod, ScheduleException, ScheduleLesson, Subject } from '../types'
import './ScheduleLessonsPanel.css'

interface Props {
  days: number[]; selectedDay: number; onSelectDay: (day: number) => void;
  view: 'day' | 'week'; onView: (view: 'day' | 'week') => void; savingView: boolean;
  lessons: ScheduleLesson[]; subjects: Subject[]; periods: BellPeriod[]; exceptions: ScheduleException[];
  now: Date; activeLessonId?: string; actions: ReactNode;
  onAdd: (day: number) => void; onEdit: (lesson: ScheduleLesson) => void; onDelete: (lesson: ScheduleLesson) => void;
  onMove: (lesson: ScheduleLesson, direction: -1 | 1) => void;
  onDragStart: (id: string) => void; onDragEnd: () => void; onDrop: (lesson: ScheduleLesson, event: DragEvent) => void;
}

export function ScheduleLessonsPanel(props: Props) {
  const { t, language } = useTranslation()
  const label = (ru: string, uk: string, en: string) => language === 'ru' ? ru : language === 'uk' ? uk : en
  const today = getDayOfWeek(props.now)
  const visibleDays = props.view === 'day' ? [props.selectedDay] : props.days
  return <section className={`schedule-lessons-panel view-${props.view}`} data-schedule-view={props.view}>
    <header className="schedule-view-toolbar">
      <div><span className="section-kicker"><CalendarDays size={15} />{label('Еженедельное расписание', 'Щотижневий розклад', 'Weekly timetable')}</span><p>{label('Выбери день для просмотра и редактирования.', 'Обери день для перегляду та редагування.', 'Choose a day to view and edit.')}</p></div>
      <div className="schedule-view-buttons" role="group" aria-label={label('Вид расписания', 'Вигляд розкладу', 'Schedule view')} aria-busy={props.savingView}>
        <button type="button" aria-pressed={props.view === 'day'} disabled={props.savingView} onClick={() => props.onView('day')}><List size={16} />{label('День', 'День', 'Day')}</button>
        <button type="button" aria-pressed={props.view === 'week'} disabled={props.savingView} onClick={() => props.onView('week')}><LayoutGrid size={16} />{label('Неделя', 'Тиждень', 'Week')}</button>
      </div>
    </header>
    <div className="schedule-day-picker" role="group" aria-label={label('День недели', 'День тижня', 'Weekday')}>
      {props.days.map(day => <button type="button" key={day} aria-pressed={day === props.selectedDay} onClick={() => props.onSelectDay(day)}><span>{t(`days.${day}`)}</span><small>{props.lessons.filter(lesson => lesson.dayOfWeek === day).length}</small>{day === today && <i aria-label={t('common.today')} />}</button>)}
    </div>
    <details className="schedule-day-tools"><summary>{label('Действия с днём', 'Дії з днем', 'Day actions')} · {t(`days.${props.selectedDay}`)}</summary>{props.actions}</details>
    <div className="schedule-days-layout">{visibleDays.map(day => {
      const lessons = props.lessons.filter(lesson => lesson.dayOfWeek === day).sort((a, b) => a.lessonNumber - b.lessonNumber)
      return <section className="schedule-day-sheet" data-schedule-day={day} key={day}>
        <header><button type="button" onClick={() => props.onSelectDay(day)}><h2>{t(`days.${day}`)}</h2><small>{lessons.length} · {label('уроков', 'уроків', 'lessons')}</small></button><button type="button" className="icon-button" aria-label={`${t('schedule.addLesson')} · ${t(`days.${day}`)}`} onClick={() => props.onAdd(day)}><Plus size={17} /></button></header>
        <div className="schedule-lesson-rows">{lessons.map((lesson, index) => {
          const subject = props.subjects.find(item => item.id === lesson.subjectId)
          const period = props.periods.find(item => item.lessonNumber === lesson.lessonNumber)
          const exception = day === today ? props.exceptions.find(item => item.date === localDateKey(props.now) && item.lessonNumber === lesson.lessonNumber) : undefined
          const cancelled = exception?.type === 'cancelled'
          let joinUrl: string | undefined
          try { const url = new URL(lesson.onlineUrl ?? ''); if (['https:', 'http:'].includes(url.protocol)) joinUrl = url.href } catch { /* Invalid legacy links are not actionable. */ }
          return <article className={`schedule-lesson-row${cancelled ? ' is-cancelled' : ''}${props.activeLessonId === lesson.id ? ' is-current' : ''}`} data-lesson-id={lesson.id} style={{ '--lesson-color': lesson.color } as CSSProperties} key={lesson.id} draggable onDragStart={() => props.onDragStart(lesson.id)} onDragEnd={props.onDragEnd} onDragOver={event => event.preventDefault()} onDrop={event => props.onDrop(lesson, event)}>
            <div className="schedule-lesson-clock"><span><GripVertical size={14} />{lesson.lessonNumber}</span><strong>{period?.startTime ?? '—'}</strong><small>{period?.endTime ?? '—'}</small></div>
            <div className="schedule-lesson-info"><h3>{subjectName(subject, language)}</h3><p>{lesson.teacher || label('Учитель не указан', 'Вчителя не вказано', 'Teacher not set')}{lesson.classroom && ` · ${t('schedule.classroom')} ${lesson.classroom}`}</p>
              <div className="schedule-lesson-labels">{props.activeLessonId === lesson.id && <span><Clock3 size={12} />{label('Сейчас', 'Зараз', 'Now')}</span>}{exception && <span>{cancelled ? label('Отменён сегодня', 'Скасовано сьогодні', 'Cancelled today') : label('Есть изменение на сегодня', 'Є зміна на сьогодні', 'Changed today')}</span>}{lesson.meal && <span><Utensils size={12} />{lesson.mealNote || label('Питание после урока', 'Харчування після уроку', 'Meal after lesson')}</span>}</div>
              {lesson.note && <p className="schedule-lesson-note">{lesson.note}</p>}
              <nav className="schedule-lesson-links" aria-label={subjectName(subject, language)}><Link to={`/books?subject=${lesson.subjectId}`} title={t('nav.books')}><BookOpen size={14} /><span>{t('nav.books')}</span></Link><Link to={`/answers?subject=${lesson.subjectId}`} title={t('nav.answers')}><Check size={14} /><span>{t('nav.answers')}</span></Link><Link to="/homework" title={t('nav.homework')}><FileText size={14} /><span>{t('nav.homework')}</span></Link>{joinUrl && !cancelled && <a onClick={()=>markManualScheduleLessonOpen(lesson)} href={joinUrl} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} /><span>{label('Присоединиться', 'Приєднатися', 'Join')}</span></a>}</nav>
            </div>
            <div className="schedule-row-actions"><button type="button" disabled={index === 0} onClick={() => props.onMove(lesson, -1)} aria-label={t('schedule.moveUp')}><ArrowUp size={14} /></button><button type="button" disabled={index === lessons.length - 1} onClick={() => props.onMove(lesson, 1)} aria-label={t('schedule.moveDown')}><ArrowDown size={14} /></button><button type="button" onClick={() => props.onEdit(lesson)} aria-label={t('common.edit')}><Edit3 size={14} /></button><button type="button" onClick={() => props.onDelete(lesson)} aria-label={t('common.delete')}><Trash2 size={14} /></button></div>
          </article>
        })}</div>
        {!lessons.length && <p className="schedule-day-empty">{t('schedule.noLessons')}</p>}
        <button type="button" className="schedule-day-add" onClick={() => props.onAdd(day)}><Plus size={15} />{t('schedule.addLesson')}</button>
      </section>
    })}</div>
  </section>
}
