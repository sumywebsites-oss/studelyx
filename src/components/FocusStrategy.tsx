import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Compass, Crown, Flag, Maximize2, Minus, Plus, Play, Shield } from 'lucide-react'
import { subjectName, useTranslation } from '../i18n'
import type { Homework, Subject } from '../types'
import type { FocusSession } from '../services/focusModel'
import { focusCountries, focusWorld, provinceProgress } from '../services/focusStrategy'
import { homeworkRemaining } from '../services/homeworkOverview'
import './FocusStrategy.css'
import './FocusStrategyLayout.css'

const islands = ['Астер', 'Люмін', 'Велор', 'Орін', 'Еліон', 'Терра']
const colors = ['#60b8e8', '#bd9ae9', '#e7b76b', '#70c8ad', '#e79faa', '#91b4ed']
const centers = [[130, 157], [250, 157], [370, 157], [190, 262], [310, 262]]
const hex = '0,-70 60,-35 60,35 0,70 -60,35 -60,-35'

export function FocusStrategy({ session, subjects, homework, disabled, onStart }: {
  session: FocusSession; subjects: Subject[]; homework: Homework[]; disabled: boolean; onStart: (id: string) => void
}) {
  const { language } = useTranslation(), ru = language === 'ru'
  const world = useMemo(() => focusWorld(session.queue, session.strategy, session.startedAt), [session.queue, session.strategy, session.startedAt])
  const countries = focusCountries(world, session.queue)
  const [selected, setSelected] = useState<string>(), [zoom, setZoom] = useState(1)
  const viewport = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const [columns, setColumns] = useState(2)
  useEffect(() => {
    const node = viewport.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setColumns(entry.contentRect.width < 920 ? 1 : 2))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const province = world.provinces.find(p => p.id === selected) ?? world.provinces.find(p => p.subjectId === session.queue.find(t => t.homeworkId === session.currentId)?.subjectId) ?? world.provinces[0]
  const progress = province ? provinceProgress(province, session.queue) : undefined
  const tasks = session.queue.filter(t => t.subjectId === province?.subjectId)
  const captured = world.provinces.filter(p => provinceProgress(p, session.queue).captured).length
  const done = session.queue.filter(t => t.result === 'done').length
  const name = (id: string) => subjectName(subjects.find(s => s.id === id), language) || (ru ? 'Предмет' : 'Предмет')
  const title = (index: number) => `${islands[index % islands.length]}${index >= islands.length ? ' ' + (Math.floor(index / islands.length) + 1) : ''}`
  const rank = (value: string) => value === 'empire' ? (ru ? 'Империя' : 'Імперія') : value === 'country' ? (ru ? 'Страна' : 'Країна') : (ru ? 'Малая страна' : 'Мала країна')
  const rows = Array.from({ length: Math.ceil(countries.length / columns) }, (_, i) => countries.slice(i * columns, (i + 1) * columns).some(c => c.provinces.length > 3) ? 370 : 280)
  const height = rows.reduce((sum, h) => sum + h, 20)
  return <section className="focus-strategy" aria-label={ru ? 'Стратегия заданий' : 'Стратегія завдань'}>
    <header className="strategy-heading"><div><span className="strategy-eyebrow"><Compass size={16}/> FOCUS · STRATEGY</span><h2>{ru ? 'Атлас твоих побед' : 'Атлас твоїх перемог'}</h2><p>{ru ? 'Предмет — область. Выполняй задания и расширяй свои владения.' : 'Предмет — область. Виконуй завдання та розширюй свої володіння.'}</p></div><div className="strategy-score"><Flag size={20}/><strong data-strategy-score>{done * 10}</strong><small>{ru ? 'очков за сессию' : 'балів за сесію'}</small></div></header>
    <div className="strategy-summary"><span><Shield size={16}/>{ru ? 'Области под контролем' : 'Області під контролем'} <strong data-strategy-captured>{captured} / {world.provinces.length}</strong></span><span><Crown size={16}/>{ru ? 'Страны' : 'Країни'} <strong>{countries.filter(c => c.captured).length} / {countries.length}</strong></span><span>{ru ? 'Задания' : 'Завдання'} <strong>{done} / {session.queue.length}</strong></span></div>
    <div className="strategy-workspace">
      <div className="strategy-map-shell">
        <div className="strategy-map-tools"><span><Compass size={15}/>{ru ? 'Карта этой очереди' : 'Карта цієї черги'}</span><div><button className="icon-button" aria-label={ru ? 'Уменьшить карту' : 'Зменшити карту'} disabled={zoom <= 1} onClick={() => setZoom(z => Math.max(1, z - .25))}><Minus size={16}/></button><output>{Math.round(zoom * 100)}%</output><button className="icon-button" aria-label={ru ? 'Увеличить карту' : 'Збільшити карту'} disabled={zoom >= 2.5} onClick={() => setZoom(z => Math.min(2.5, z + .25))}><Plus size={16}/></button><button className="icon-button" aria-label={ru ? 'Исходный вид карты' : 'Початковий вигляд карти'} onClick={() => { setZoom(1); viewport.current?.scrollTo({ left: 0, top: 0 }) }}><Maximize2 size={15}/></button></div></div>
        <div className="strategy-map-viewport" ref={viewport} tabIndex={0} aria-label={ru ? 'Карта: прокрутка или перетаскивание фона' : 'Карта: прокручування або перетягування тла'}
          onPointerDown={e => { if (e.button !== 0 || e.pointerType !== 'mouse' || (e.target as Element).closest('[role=button]')) return; drag.current = { x: e.clientX, y: e.clientY, left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={e => { if (drag.current) { e.currentTarget.scrollLeft = drag.current.left - (e.clientX - drag.current.x); e.currentTarget.scrollTop = drag.current.top - (e.clientY - drag.current.y) } }}
          onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }}>
          <svg className="strategy-atlas" viewBox={`0 0 ${columns * 500} ${height}`} style={{ width: `${zoom * 100}%` }} aria-label={ru ? 'Вымышленный мир предметов' : 'Вигаданий світ предметів'}>
            {countries.map((country, index) => {
              const count = country.provinces.length, left = count === 1 ? 160 : count === 2 ? 100 : 40, right = 500 - left, bottom = count > 3 ? 350 : 245
              const coast = `M ${left + 25} 100 C ${left + 60} 80 ${right - 65} 85 ${right - 20} 104 C ${right + 25} 128 ${right + 10} ${bottom - 60} ${right - 5} ${bottom - 20} C ${right - 60} ${bottom + 25} ${left + 80} ${bottom + 10} ${left + 15} ${bottom - 4} C ${left - 25} ${bottom - 50} ${left - 20} 133 ${left + 25} 100 Z`
              return <g key={country.id} transform={`translate(${index % columns * 500} ${rows.slice(0, Math.floor(index / columns)).reduce((sum, h) => sum + h, 0)})`}>
              <path className="strategy-country-shape" d={coast} style={{ stroke: colors[index % colors.length] }}/>
              <text x="55" y="55" className="strategy-country-title">{country.captured ? '⚑ ' : ''}{title(index)} <tspan className="strategy-country-rank">· {rank(country.rank)}</tspan></text>
              <text x="55" y="77" className="strategy-country-count">{country.done}/{country.total} · {ru ? 'Нагрузка' : 'Навантаження'}: {country.load === 'heavy' ? (ru ? 'большая' : 'велике') : country.load === 'medium' ? (ru ? 'средняя' : 'середнє') : (ru ? 'небольшая' : 'невелике')}</text>
              {country.provinces.map((p, i) => {
                const state = provinceProgress(p, session.queue), active = session.phase !== 'finished' && session.queue.some(t => t.homeworkId === session.currentId && t.subjectId === p.subjectId)
                const label = `${name(p.subjectId)} · ${state.done}/${state.total}${state.captured ? (ru ? ' · Под контролем' : ' · Під контролем') : ''}`
                const words = name(p.subjectId).match(/.{1,13}(?:\s|$)|.{1,13}/g) ?? []
                const [x, y] = count === 1 ? [250, 157] : count === 2 ? [190 + i * 120, 157] : centers[i]
                return <g key={p.id} transform={`translate(${x} ${y})`} className="strategy-province" role="button" tabIndex={0} aria-label={label} aria-pressed={province?.id === p.id} data-selected={province?.id === p.id} data-captured={state.captured} data-active={active}
                  onClick={() => setSelected(p.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(p.id) } }}>
                  <title>{label}</title><polygon points={hex}/><text y="-35" className="strategy-province-status">{state.captured ? '⚑' : active ? '◎' : '◇'}</text>
                  <text y="-9" className="strategy-province-name">{words.slice(0, 2).map((word, row) => <tspan key={row} x="0" dy={row ? 16 : 0}>{word.trim()}{row === 1 && words.length > 2 ? '…' : ''}</tspan>)}</text>
                  <text y="34" className="strategy-province-count">{state.done} / {state.total}</text><rect className="strategy-progress-track" x="-30" y="43" width="60" height="4" rx="2"/><rect className="strategy-progress-fill" x="-30" y="43" width={60 * state.done / state.total} height="4" rx="2"/>
                </g>
              })}
            </g>})}
          </svg>
        </div>
        <div className="strategy-legend"><span>◎ {ru ? 'Текущее задание' : 'Поточне завдання'}</span><span>⚑ {ru ? 'Под контролем' : 'Під контролем'}</span><span>◇ {ru ? 'Предстоит освоить' : 'Належить опанувати'}</span></div>
      </div>
      <aside className="strategy-province-panel" aria-label={ru ? 'Задания области' : 'Завдання області'}>
        <label>{ru ? 'Выбрать область' : 'Обрати область'}<select aria-label={ru ? 'Выбрать область' : 'Обрати область'} value={province?.id ?? ''} onChange={e => setSelected(e.target.value)}>{world.provinces.map(p => <option key={p.id} value={p.id}>{name(p.subjectId)}</option>)}</select></label>
        <h3>{province && name(province.subjectId)}</h3>
        {progress && <><p className="strategy-region-status">{progress.captured ? <Flag size={18}/> : <Shield size={18}/>}<strong>{progress.captured ? (ru ? 'Область под контролем' : 'Область під контролем') : `${Math.round(progress.done / progress.total * 100)}% · ${ru ? 'освоено' : 'опановано'}`}</strong></p><progress value={progress.done} max={progress.total} aria-label={ru ? 'Захват области' : 'Захоплення області'}/><small>{progress.done} / {progress.total} · {ru ? 'осталось' : 'залишилося'}: {progress.pending}{progress.bonus ? ` · +${progress.bonus} ${ru ? 'подкреплений' : 'підкріплень'}` : ''}</small></>}
        <ol>{tasks.map(task => {
          const item = homework.find(h => h.id === task.homeworkId), available = item && homeworkRemaining(item), active = session.currentId === task.homeworkId && session.phase === 'working'
          return <li key={task.homeworkId} data-result={task.result} data-current={active}><span>{task.result === 'done' ? <Check size={17}/> : task.result === 'skipped' ? '—' : <Flag size={16}/>}</span><div><strong>{task.title}</strong><small>{task.result === 'done' ? (ru ? 'Выполнено · +10' : 'Виконано · +10') : task.result === 'skipped' ? (ru ? 'Пропущено · без захвата' : 'Пропущено · без захоплення') : !available ? (ru ? 'Изменено вне сессии' : 'Змінено поза сесією') : active ? (ru ? 'Сейчас в работе' : 'Зараз у роботі') : (ru ? 'В очереди' : 'У черзі')}</small>{task.result === 'pending' && session.phase !== 'finished' && <button className="secondary-button" disabled={disabled || !available} onClick={() => onStart(task.homeworkId)}><Play size={13}/>{active ? (ru ? 'Открыть задание' : 'Відкрити завдання') : (ru ? 'Начать задание' : 'Почати завдання')}</button>}</div></li>
        })}</ol>
      </aside>
    </div>
    <details className="strategy-rules"><summary>{ru ? 'Как устроена кампания' : 'Як влаштована кампанія'}</summary><p>{ru ? 'Карта включает только выбранную очередь. 15 заданий в группе — страна, 60 — империя. Нагрузка — среднее число оставшихся заданий на предмет, а не оценка их сложности. Только «Задание выполнено» даёт 10 очков и часть территории. Пропуск и перерыв ничего не отнимают. Вся область переходит под контроль после выполнения её исходных заданий.' : 'Карта охоплює лише обрану чергу. 15 завдань у групі — країна, 60 — імперія. Навантаження — середня кількість завдань, що залишилися на предмет, а не оцінка їхньої складності. Лише «Завдання виконано» дає 10 балів і частину території. Пропуск і перерва нічого не забирають. Уся область переходить під контроль після виконання її початкових завдань.'}</p><p>{ru ? 'Добавленные позже задания того же предмета — подкрепления: они не отнимают захваченное. Новый предмет открывает новый остров. Сохранённая кампания не меняет границы; завершённая остаётся в истории Focus. Баллы игровые и не меняют школьные оценки.' : 'Додані пізніше завдання того самого предмета — підкріплення: вони не забирають захоплене. Новий предмет відкриває новий острів. Збережена кампанія не змінює межі; завершена залишається в історії Focus. Бали ігрові й не змінюють шкільні оцінки.'}</p></details>
  </section>
}
