import { ArrowLeft, Atom, BadgeDollarSign, Binary, BookOpen, Check, ChevronDown, ChevronRight, Dna, FlaskConical, FolderClosed, Globe2, Landmark, Languages, Library, Map as MapIcon, MapPinned, Maximize2, Minimize2, Mountain, Orbit, Satellite, Search, Shapes, Sigma, Wifi, WifiOff, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigationType, useSearchParams } from 'react-router-dom'
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import { cheatSheets, referenceCardTypes, searchCheatSheets, sheetCategories, sheetText, type CheatSheet, type ReferenceCardType, type SheetCategory } from '../data/cheatSheets'
import { findElements, periodicElements, type PeriodicElement } from '../data/periodicElements'
import { atlasContinents, atlasCountries, type AtlasContinent } from '../data/worldAtlas'
import { withRecognizedUkraineBorders } from '../services/atlasBorders'
import type { Language } from '../types'
import { MathText } from './MathText'
import { Modal } from './Modal'
import { AtlasCapitalTime } from './ReferenceExplorers'
import { AtlasSkyControls, DaylightLegend } from './AtlasSky'
import { daylightLayers, useAtlasReducedMotion, useAtlasSky } from '../hooks/useAtlasSky'
import type { RotationSpeed } from '../services/atlasRotation'
import atlasWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import './AtlasFlags.css'
import './CheatSheets.css'

const words = {
  uk: { title: 'Шпаргалки', intro: 'Потрібна формула або таблиця — під рукою.', offline: 'Вбудовані довідники', search: 'Знайти таблицю, формулу або тему', all: 'Усі', folders: 'Предмети', folderHint: 'Обери предмет, щоб відкрити всі пов’язані матеріали.', back: 'Усі предмети', searchResults: 'Результати пошуку', topics: 'тем', open: 'Відкрити', empty: 'Нічого не знайдено', reset: 'Скинути пошук', expand: 'На весь екран', collapse: 'Звичайний розмір', sources: 'Джерела даних', elements: 'Назва, символ або номер елемента', group: 'Група', period: 'Період', number: 'Атомний номер', mass: 'Відносна атомна маса ≈', noMass: 'Стандартну атомну масу не встановлено.', massHint: 'Скорочені значення CIAAW (2024), без невизначеностей. «—» означає відсутність стандартної атомної маси, а не нуль. Для точних розрахунків звіряйся з джерелом.', scroll: 'Широку таблицю можна гортати горизонтально.', pickCell: 'Обери клітинку таблиці', size: 'Розмір таблиці', main: 'Основна частина', transition: 'Групи 3–12', lanthanides: 'Лантаноїди', actinides: 'Актиноїди', degrees: 'Градуси', radians: 'Радіани', undefined: 'Не визначено', trigHint: 'tg α = sin α / cos α, лише коли cos α ≠ 0. Кут 90°: тангенс не визначено.', count: 'Матеріалів', clear: 'Очистити пошук', reference: 'Для повторення та розв’язування задач. Звертай увагу на одиниці й умови застосування.' },
  ru: { title: 'Шпаргалки', intro: 'Нужная формула или таблица — под рукой.', offline: 'Встроенные справочники', search: 'Найти таблицу, формулу или тему', all: 'Все', folders: 'Предметы', folderHint: 'Выбери предмет, чтобы открыть все связанные материалы.', back: 'Все предметы', searchResults: 'Результаты поиска', topics: 'тем', open: 'Открыть', empty: 'Ничего не найдено', reset: 'Сбросить поиск', expand: 'На весь экран', collapse: 'Обычный размер', sources: 'Источники данных', elements: 'Название, символ или номер элемента', group: 'Группа', period: 'Период', number: 'Атомный номер', mass: 'Относительная атомная масса ≈', noMass: 'Стандартная атомная масса не установлена.', massHint: 'Сокращённые значения CIAAW (2024), без неопределённостей. «—» означает отсутствие стандартной атомной массы, а не ноль. Для точных расчётов сверяйся с источником.', scroll: 'Широкую таблицу можно прокручивать горизонтально.', pickCell: 'Выбери ячейку таблицы', size: 'Размер таблицы', main: 'Основная часть', transition: 'Группы 3–12', lanthanides: 'Лантаноиды', actinides: 'Актиноиды', degrees: 'Градусы', radians: 'Радианы', undefined: 'Не определён', trigHint: 'tg α = sin α / cos α, только когда cos α ≠ 0. Угол 90°: тангенс не определён.', count: 'Материалов', clear: 'Очистить поиск', reference: 'Для повторения и решения задач. Обращай внимание на единицы и условия применения.' },
  en: { title: 'Cheat sheets', intro: 'The formula or table you need, close at hand.', offline: 'Built-in references', search: 'Find a table, formula or topic', all: 'All', folders: 'Subjects', folderHint: 'Choose a subject to open all related references.', back: 'All subjects', searchResults: 'Search results', topics: 'topics', open: 'Open', empty: 'Nothing found', reset: 'Reset search', expand: 'Full screen', collapse: 'Normal size', sources: 'Data sources', elements: 'Element name, symbol or number', group: 'Group', period: 'Period', number: 'Atomic number', mass: 'Relative atomic weight ≈', noMass: 'No standard atomic weight is assigned.', massHint: 'Abridged CIAAW values (2024), without uncertainties. “—” means no standard atomic weight is assigned, not zero. Consult the source for precise calculations.', scroll: 'Wide tables can be scrolled horizontally.', pickCell: 'Select a table cell', size: 'Table size', main: 'Main section', transition: 'Groups 3–12', lanthanides: 'Lanthanides', actinides: 'Actinides', degrees: 'Degrees', radians: 'Radians', undefined: 'Undefined', trigHint: 'tan α = sin α / cos α, only if cos α ≠ 0. At 90°, the tangent is undefined.', count: 'References', clear: 'Clear search', reference: 'For revision and practice. Check the units and conditions before applying a formula.' },
}
type Copy = typeof words.en
const categoryIcons = {
  math: Sigma, geometry: Shapes, physics: Atom, chemistry: FlaskConical, biology: Dna,
  ukrainian: Languages, english: Languages, history: Landmark, ukraineHistory: MapPinned,
  geography: Globe2, informatics: Binary, literature: Library, economics: BadgeDollarSign,
}
const contentLanguage = (language: Language) => language === 'ru' ? 'ru' : language === 'uk' ? 'uk' : 'en'

function SearchField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <label className="cheat-search"><Search size={17} aria-hidden="true" /><input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={label} aria-label={label} /></label>
}

function MultiplicationTable({ copy }: { copy: Copy }) {
  const [size, setSize] = useState(10)
  const [layout, setLayout] = useState<'grid' | 'cards'>('grid')
  const [cell, setCell] = useState<[number, number]>([7, 8])
  const values = Array.from({ length: size }, (_, index) => index + 1)
  const ru = copy === words.ru
  const uk = copy === words.uk
  return <>
    <div className="multiplication-view-switch" role="group" aria-label={ru ? 'Вид таблицы' : uk ? 'Вигляд таблиці' : 'Table layout'}>
      <button type="button" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}>{ru ? 'Сетка' : uk ? 'Сітка' : 'Grid'}</button>
      <button type="button" aria-pressed={layout === 'cards'} onClick={() => setLayout('cards')}>{ru ? 'Карточки с примерами' : uk ? 'Картки з прикладами' : 'Calculation cards'}</button>
    </div>
    <div className="cheat-table-controls">
      <output className="multiplication-result" aria-live="polite">{cell[0]} × {cell[1]} <span>=</span> {cell[0] * cell[1]}</output>
      <label>{copy.size}<select value={size} onChange={(event) => { const next = Number(event.target.value); setSize(next); setCell(([row, col]) => [Math.min(row, next), Math.min(col, next)]) }}><option value={10}>10 × 10</option><option value={12}>12 × 12</option></select></label>
    </div>
    <p className="cheat-hint">{copy.pickCell}{layout === 'grid' ? ' · ' + copy.scroll : ''}</p>
    {layout === 'cards' ? <div className="multiplication-poster">
      <h3>{ru ? 'Таблица умножения' : uk ? 'Таблиця множення' : 'Multiplication table'}</h3>
      <div className={'multiplication-cards' + (size === 12 ? ' twelve' : '')}>{values.map((row) => <section className="multiplication-number-card" key={row}>
        <h4>× {row}</h4>{values.map((col) => <button type="button" key={col} aria-label={row + ' × ' + col + ' = ' + row * col} aria-pressed={cell[0] === row && cell[1] === col} onClick={() => setCell([row, col])}><span>{row} × {col}</span><span>=</span><strong>{row * col}</strong></button>)}
      </section>)}</div>
    </div> : <div className="cheat-table-scroll" role="region" aria-label={copy.pickCell} tabIndex={0}>
      <table className="cheat-data-table multiplication-table">
        <caption className="cheat-sr-only">{copy.pickCell}</caption>
        <thead><tr><th scope="col">×</th>{values.map((n) => <th scope="col" key={n} className={cell[1] === n ? 'highlight' : ''}>{n}</th>)}</tr></thead>
        <tbody>{values.map((row) => <tr key={row}><th scope="row" className={cell[0] === row ? 'highlight' : ''}>{row}</th>{values.map((col) => <td key={col} className={cell[0] === row || cell[1] === col ? 'highlight' : ''}><button type="button" aria-label={row + ' × ' + col + ' = ' + row * col} aria-pressed={cell[0] === row && cell[1] === col} onClick={() => setCell([row, col])}>{row * col}</button></td>)}</tr>)}</tbody>
      </table>
    </div>}
  </>
}

function PeriodicTable({ language, copy }: { language: Language; copy: Copy }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(periodicElements[25])
  const matches = findElements(query)
  const matchNumbers = new Set(matches.map((element) => element.number))
  const lang = contentLanguage(language)
  const select = (element: PeriodicElement, scroll = false) => {
    setSelected(element)
    if (scroll) document.getElementById('cheat-element-' + element.number)?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }
  return <>
    <SearchField value={query} onChange={setQuery} label={copy.elements} />
    {query.trim() && <div className="element-search-results" aria-live="polite">
      {matches.length ? matches.map((element) => <button type="button" key={element.number} onClick={() => select(element, true)}>{element.number} · {element.symbol} · {element[lang]}</button>) : <p>{copy.empty}</p>}
    </div>}
    <section className="element-detail" aria-live="polite" aria-label={selected[lang]}>
      <div className={'element-symbol element-' + selected.series}><small>{selected.number}</small><strong>{selected.symbol}</strong></div>
      <div><h3>{selected[lang]}</h3><dl><div><dt>{copy.number}</dt><dd>{selected.number}</dd></div><div><dt>{copy.period}</dt><dd>{selected.period}</dd></div><div><dt>{selected.group ? copy.group : copy[selected.series === 'lanthanides' ? 'lanthanides' : 'actinides']}</dt><dd>{selected.group ?? '—'}</dd></div><div><dt>{copy.mass}</dt><dd>{selected.weight ?? '—'}</dd></div></dl>{!selected.weight && <p>{copy.noMass}</p>}</div>
    </section>
    <p className="cheat-hint">{copy.scroll}</p>
    <div className="cheat-table-scroll periodic-scroll" tabIndex={0} role="region" aria-label={copy.elements}>
      <div className="periodic-grid">
        {Array.from({ length: 18 }, (_, index) => <span className="periodic-axis" key={'group-' + index} style={{ gridRow: 1, gridColumn: index + 2 }}>{index + 1}</span>)}
        {Array.from({ length: 7 }, (_, index) => <span className="periodic-axis" key={'period-' + index} style={{ gridRow: index + 2, gridColumn: 1 }}>{index + 1}</span>)}
        <span className="periodic-series-placeholder element-lanthanides" style={{ gridRow: 7, gridColumn: 4 }}>57–71</span>
        <span className="periodic-series-placeholder element-actinides" style={{ gridRow: 8, gridColumn: 4 }}>89–103</span>
        <span className="periodic-series-label" style={{ gridRow: 10, gridColumn: '1 / 5' }}>{copy.lanthanides}</span>
        <span className="periodic-series-label" style={{ gridRow: 11, gridColumn: '1 / 5' }}>{copy.actinides}</span>
        {periodicElements.map((element) => <button
          type="button" key={element.number} id={'cheat-element-' + element.number}
          className={'periodic-cell element-' + element.series + (query.trim() && !matchNumbers.has(element.number) ? ' dimmed' : '')}
          style={{ gridRow: element.row + 1, gridColumn: element.column + 1 }}
          aria-label={element.number + ' · ' + element.symbol + ' · ' + element[lang]}
          aria-pressed={selected.number === element.number} onClick={() => select(element)}
        ><small>{element.number}</small><strong>{element.symbol}</strong><span>{element.weight ?? '—'}</span></button>)}
      </div>
    </div>
    <div className="periodic-legend">{(['main', 'transition', 'lanthanides', 'actinides'] as const).map((series) => <span key={series}><i className={'element-' + series} />{copy[series]}</span>)}</div>
    <p className="cheat-hint">{copy.massHint}</p>
  </>
}

const referenceWords = {
  uk: { all: 'Усі типи', example: 'Приклад', units: 'Одиниці', related: 'Пов’язано', cards: 'Картки теми' },
  ru: { all: 'Все типы', example: 'Пример', units: 'Единицы', related: 'Связано', cards: 'Карточки темы' },
  en: { all: 'All types', example: 'Example', units: 'Units', related: 'Related', cards: 'Topic cards' },
}

const sheetCardTypes = (sheet: CheatSheet): ReferenceCardType[] => {
  if (sheet.cardTypes?.length) return sheet.cardTypes
  if (sheet.kind === 'multiplication') return ['table', 'example']
  if (sheet.kind === 'periodic') return ['table', 'definition']
  if (sheet.kind === 'powers' || sheet.kind === 'trigonometry') return ['table', 'formula']
  if (sheet.kind === 'worldAtlas') return ['map', 'table', 'quick']
  if (sheet.kind === 'geometryFigures') return ['scheme', 'formula', 'table']
  return Array.from(new Set((sheet.rows ?? []).map((row) => row.cardType ?? (row.formula ? 'formula' : 'quick'))))
}

function ReferenceCards({ sheet, language }: { sheet: CheatSheet; language: Language }) {
  const lang = contentLanguage(language)
  const labels = referenceWords[lang]
  const rows = sheet.rows ?? []
  const types = sheetCardTypes(sheet)
  const [activeType, setActiveType] = useState<ReferenceCardType | 'all'>('all')
  useEffect(() => setActiveType('all'), [sheet.id])
  const visible = activeType === 'all' ? rows : rows.filter((row) => (row.cardType ?? (row.formula ? 'formula' : 'quick')) === activeType)
  return <>
    {types.length > 1 && <div className="cheat-card-type-filter" role="group" aria-label={labels.cards}>
      <button type="button" aria-pressed={activeType === 'all'} onClick={() => setActiveType('all')}>{labels.all}</button>
      {types.map((type) => <button type="button" key={type} aria-pressed={activeType === type} onClick={() => setActiveType(type)}>{sheetText(language, referenceCardTypes[type])}</button>)}
    </div>}
    <div className="cheat-formula-list">{visible.map((row, index) => {
      const type = row.cardType ?? (row.formula ? 'formula' : 'quick')
      return <article className={'cheat-reference-card cheat-reference-' + type} key={index}>
        <span className="cheat-reference-type">{sheetText(language, referenceCardTypes[type])}</span>
        <h3>{sheetText(language, row.label)}</h3>
        {row.formula ? <div className="cheat-formula"><MathText>{'$' + row.formula + '$'}</MathText></div> : row.value && <div className="cheat-reference-value">{sheetText(language, row.value)}</div>}
        <p>{sheetText(language, row.detail)}</p>
        {(row.example || row.units || row.related) && <dl className="cheat-reference-meta">
          {row.example && <div><dt>{labels.example}</dt><dd>{sheetText(language, row.example)}</dd></div>}
          {row.units && <div><dt>{labels.units}</dt><dd>{sheetText(language, row.units)}</dd></div>}
          {row.related && <div><dt>{labels.related}</dt><dd>{sheetText(language, row.related)}</dd></div>}
        </dl>}
      </article>
    })}</div>
  </>
}

type FigureKind = 'rectangle' | 'triangle' | 'parallelogram' | 'trapezoid' | 'circle' | 'cube' | 'cylinder' | 'sphere'
function FigureDiagram({ kind }: { kind: FigureKind }) {
  if (kind === 'circle' || kind === 'sphere') return <svg viewBox="0 0 120 80" aria-hidden="true"><circle cx="60" cy="40" r="29" /><line x1="60" y1="40" x2="89" y2="40" /><text x="72" y="35">r</text>{kind === 'sphere' && <ellipse cx="60" cy="40" rx="29" ry="10" />}</svg>
  if (kind === 'triangle') return <svg viewBox="0 0 120 80" aria-hidden="true"><polygon points="18,68 102,68 66,12" /><line x1="66" y1="12" x2="66" y2="68" strokeDasharray="4 4" /><text x="70" y="43">h</text><text x="55" y="78">a</text></svg>
  if (kind === 'parallelogram') return <svg viewBox="0 0 120 80" aria-hidden="true"><polygon points="30,15 105,15 88,68 13,68" /><line x1="30" y1="15" x2="30" y2="68" strokeDasharray="4 4" /><text x="34" y="45">h</text></svg>
  if (kind === 'trapezoid') return <svg viewBox="0 0 120 80" aria-hidden="true"><polygon points="38,15 83,15 106,68 13,68" /><line x1="38" y1="15" x2="38" y2="68" strokeDasharray="4 4" /><text x="42" y="45">h</text></svg>
  if (kind === 'cube') return <svg viewBox="0 0 120 80" aria-hidden="true"><rect x="22" y="24" width="53" height="45" /><rect x="43" y="10" width="53" height="45" /><line x1="22" y1="24" x2="43" y2="10" /><line x1="75" y1="24" x2="96" y2="10" /><line x1="75" y1="69" x2="96" y2="55" /></svg>
  if (kind === 'cylinder') return <svg viewBox="0 0 120 80" aria-hidden="true"><ellipse cx="60" cy="17" rx="31" ry="10" /><path d="M29 17v45c0 6 14 10 31 10s31-4 31-10V17" /><ellipse cx="60" cy="62" rx="31" ry="10" /><line x1="60" y1="17" x2="60" y2="62" strokeDasharray="4 4" /><text x="64" y="43">h</text></svg>
  return <svg viewBox="0 0 120 80" aria-hidden="true"><rect x="18" y="16" width="84" height="52" /><text x="57" y="76">a</text><text x="5" y="45">b</text></svg>
}

function GeometryFigures({ language }: { language: Language }) {
  const figures: { kind: FigureKind; title: typeof sheetCategories.math; formula: string; detail: typeof sheetCategories.math }[] = [
    { kind: 'rectangle', title: { uk: 'Прямокутник', ru: 'Прямоугольник', en: 'Rectangle' }, formula: 'S=ab,\\quad P=2(a+b)', detail: { uk: 'a і b — сторони.', ru: 'a и b — стороны.', en: 'a and b are the sides.' } },
    { kind: 'triangle', title: { uk: 'Трикутник', ru: 'Треугольник', en: 'Triangle' }, formula: 'S=\\frac{ah}{2}', detail: { uk: 'h — висота до основи a.', ru: 'h — высота к основанию a.', en: 'h is the height to base a.' } },
    { kind: 'parallelogram', title: { uk: 'Паралелограм', ru: 'Параллелограмм', en: 'Parallelogram' }, formula: 'S=ah', detail: { uk: 'Висота перпендикулярна до основи.', ru: 'Высота перпендикулярна основанию.', en: 'The height is perpendicular to the base.' } },
    { kind: 'trapezoid', title: { uk: 'Трапеція', ru: 'Трапеция', en: 'Trapezoid' }, formula: 'S=\\frac{(a+b)h}{2}', detail: { uk: 'a і b — паралельні основи.', ru: 'a и b — параллельные основания.', en: 'a and b are the parallel bases.' } },
    { kind: 'circle', title: { uk: 'Круг', ru: 'Круг', en: 'Circle' }, formula: 'S=\\pi r^2,\\quad L=2\\pi r', detail: { uk: 'r — радіус.', ru: 'r — радиус.', en: 'r is the radius.' } },
    { kind: 'cube', title: { uk: 'Куб', ru: 'Куб', en: 'Cube' }, formula: 'V=a^3,\\quad S_{surface}=6a^2', detail: { uk: 'a — ребро куба.', ru: 'a — ребро куба.', en: 'a is the cube edge.' } },
    { kind: 'cylinder', title: { uk: 'Циліндр', ru: 'Цилиндр', en: 'Cylinder' }, formula: 'V=\\pi r^2h,\\quad S_{surface}=2\\pi r(r+h)', detail: { uk: 'h — висота, r — радіус основи.', ru: 'h — высота, r — радиус основания.', en: 'h is height and r the base radius.' } },
    { kind: 'sphere', title: { uk: 'Куля', ru: 'Шар', en: 'Sphere' }, formula: 'V=\\frac43\\pi r^3,\\quad S=4\\pi r^2', detail: { uk: 'r — радіус кулі.', ru: 'r — радиус шара.', en: 'r is the sphere radius.' } },
  ]
  return <div className="geometry-figure-grid">{figures.map((figure) => <article key={figure.kind}>
    <span className="cheat-reference-type">{sheetText(language, referenceCardTypes.formula)}</span>
    <FigureDiagram kind={figure.kind} /><h3>{sheetText(language, figure.title)}</h3>
    <div className="cheat-formula"><MathText>{'$' + figure.formula + '$'}</MathText></div><p>{sheetText(language, figure.detail)}</p>
  </article>)}</div>
}

const atlasWords = {
  uk: { search: 'Країна або столиця', all: 'Увесь світ', country: 'Країна', capital: 'Столиця', continent: 'Частина світу', found: 'Країн', map: 'Карта', terrain: 'Ландшафт', satellite: 'Супутник', globe: '3D Земля', choose: 'Натисни на країну, щоб побачити столицю', online: 'Цей шар завантажується з інтернету', loading: 'Завантаження карти…', unavailable: 'Онлайн-карта недоступна. Перевір з’єднання або повернися до офлайн-карти.', hint: 'Навчальна карта для пошуку країн і столиць. Контури не призначені для визначення точних державних кордонів.' },
  ru: { search: 'Страна или столица', all: 'Весь мир', country: 'Страна', capital: 'Столица', continent: 'Часть света', found: 'Стран', map: 'Карта', terrain: 'Ландшафт', satellite: 'Спутник', globe: '3D Земля', choose: 'Нажми на страну, чтобы увидеть столицу', online: 'Этот слой загружается из интернета', loading: 'Загрузка карты…', unavailable: 'Онлайн-карта недоступна. Проверь соединение или вернись к офлайн-карте.', hint: 'Учебная карта для поиска стран и столиц. Контуры не предназначены для определения точных государственных границ.' },
  en: { search: 'Country or capital', all: 'Whole world', country: 'Country', capital: 'Capital', continent: 'World region', found: 'Countries', map: 'Map', terrain: 'Terrain', satellite: 'Satellite', globe: '3D Earth', choose: 'Select a country to see its capital', online: 'This layer loads from the internet', loading: 'Loading map…', unavailable: 'The online map is unavailable. Check the connection or return to the offline map.', hint: 'A learning map for finding countries and capitals. Outlines are not intended to define precise state borders.' },
}

type AtlasView = 'map' | 'terrain' | 'satellite' | 'globe'

const atlasCardWords = {
  uk: { details: 'Картка країни', onMap: 'На карту', toList: 'До списку', outside: 'Обрана країна поза поточним фільтром. Пошук і фільтри збережено.' },
  ru: { details: 'Карточка страны', onMap: 'На карту', toList: 'К списку', outside: 'Выбранная страна вне текущего фильтра. Поиск и фильтры сохранены.' },
  en: { details: 'Country details', onMap: 'To map', toList: 'To list', outside: 'The selected country is outside the current filter. Search and filters are preserved.' },
}

type AtlasFeatureProperties = { code: string; name: string; supported: number; visible: number; selected: number }
type AtlasFeatureCollection = FeatureCollection<Polygon | MultiPolygon, AtlasFeatureProperties>
type LocalizedAtlasCountry = (typeof atlasCountries)[number] & { name: string }

const atlasMajorCountryCodes = new Set(['UA', 'US', 'CA', 'BR', 'AR', 'GB', 'FR', 'DE', 'ES', 'IT', 'TR', 'CN', 'IN', 'JP', 'AU', 'EG'])

function unwrapAtlasGeometry(geometry: Polygon | MultiPolygon): Polygon | MultiPolygon {
  const unwrapRing = (ring: number[][]) => {
    let offset = 0
    let previous = ring[0]?.[0] ?? 0
    return ring.map((coordinate, index) => {
      let longitude = coordinate[0] + offset
      if (index && longitude - previous > 180) { offset -= 360; longitude -= 360 }
      else if (index && longitude - previous < -180) { offset += 360; longitude += 360 }
      previous = longitude
      return [longitude, ...coordinate.slice(1)]
    })
  }
  if (geometry.type === 'Polygon') return { ...geometry, coordinates: geometry.coordinates.map(unwrapRing) }
  return { ...geometry, coordinates: geometry.coordinates.map((polygon) => polygon.map(unwrapRing)) }
}

function polygonLabelPoint(geometry: Polygon | MultiPolygon): [number, number] {
  const rings = geometry.type === 'Polygon' ? [geometry.coordinates[0]] : geometry.coordinates.map((polygon) => polygon[0])
  let best: { area: number; point: [number, number] } | undefined
  for (const ring of rings) {
    let twiceArea = 0
    let x = 0
    let y = 0
    for (let index = 0; index < ring.length - 1; index += 1) {
      const current = ring[index]
      const next = ring[index + 1]
      const cross = current[0] * next[1] - next[0] * current[1]
      twiceArea += cross
      x += (current[0] + next[0]) * cross
      y += (current[1] + next[1]) * cross
    }
    const area = Math.abs(twiceArea)
    const point: [number, number] = area > .0001
      ? [x / (3 * twiceArea), y / (3 * twiceArea)]
      : [ring.reduce((sum, coordinate) => sum + coordinate[0], 0) / ring.length, ring.reduce((sum, coordinate) => sum + coordinate[1], 0) / ring.length]
    if (!best || area > best.area) best = { area, point }
  }
  return best?.point ?? [0, 0]
}

function UnifiedWorldMap({ mode, locale, countries, visibleCodes, selectedCode, focusRequest, onSelect, labels, daylight, speed, lang }: {
  lang: keyof typeof atlasWords
  daylight: boolean
  speed: RotationSpeed
  mode: AtlasView
  locale: string
  countries: LocalizedAtlasCountry[]
  visibleCodes: Set<string>
  selectedCode: string
  focusRequest: number
  onSelect: (code: string) => void
  labels: typeof atlasWords.en
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<import('maplibre-gl').Map | null>(null)
  const maplibreRef = useRef<typeof import('maplibre-gl') | null>(null)
  const featuresRef = useRef<AtlasFeatureCollection | null>(null)
  const labelPointsRef = useRef(new Map<string, [number, number]>())
  const markerRefs = useRef<Array<{ code: string; element: HTMLElement; marker: import('maplibre-gl').Marker }>>([])
  const onSelectRef = useRef(onSelect)
  const visibleCodesRef = useRef(visibleCodes)
  const selectedCodeRef = useRef(selectedCode)
  const handledFocusRef = useRef(0)
  const [ready, setReady] = useState(0)
  const [failed, setFailed] = useState(false)
  onSelectRef.current = onSelect
  visibleCodesRef.current = visibleCodes
  selectedCodeRef.current = selectedCode

  useEffect(() => {
    let active = true
    let createdInstance: import('maplibre-gl').Map | null = null
    const ownedMarkers = markerRefs.current
    const ownedLabelPoints = labelPointsRef.current
    setFailed(false)
    Promise.all([import('maplibre-gl'), import('world-atlas/countries-110m.json'), import('topojson-client'), import('i18n-iso-countries')]).then(([maplibre, worldModule, topojson, iso]) => {
      if (!active || !containerRef.current) return
      try {
        const topology = worldModule.default as unknown as { objects: { countries: unknown } }
        const converted = topojson.feature(topology as never, topology.objects.countries as never) as unknown as FeatureCollection<Polygon | MultiPolygon, { name?: string }>
        const recognizedFeatures = withRecognizedUkraineBorders(converted.features)
        const displayNames = new Intl.DisplayNames([locale], { type: 'region' })
        const supportedCodes = new Set(atlasCountries.map((country) => country.code))
        const features: AtlasFeatureCollection = {
          type: 'FeatureCollection',
          features: recognizedFeatures.map((feature) => {
            const code = iso.numericToAlpha2(feature.id ?? '') ?? ''
            const name = code ? displayNames.of(code) ?? feature.properties.name ?? code : feature.properties.name ?? ''
            const geometry = unwrapAtlasGeometry(feature.geometry)
            if (code) {
              const [longitude, latitude] = polygonLabelPoint(geometry)
              ownedLabelPoints.set(code, [((longitude + 180) % 360 + 360) % 360 - 180, latitude])
            }
            return { ...feature, geometry, properties: { code, name, supported: supportedCodes.has(code) ? 1 : 0, visible: visibleCodesRef.current.has(code) ? 1 : 0, selected: code === selectedCodeRef.current ? 1 : 0 } }
          }),
        }
        featuresRef.current = features
        maplibreRef.current = maplibre
        // Vite must bundle the worker and its imports for the offline desktop build.
        maplibre.setWorkerUrl(atlasWorkerUrl)
        const instance = new maplibre.Map({
          container: containerRef.current,
          style: {
            version: 8,
            sources: {
              terrain: { type: 'raster', tiles: ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png', 'https://b.tile.opentopomap.org/{z}/{x}/{y}.png', 'https://c.tile.opentopomap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 17, attribution: '© OpenTopoMap · © OpenStreetMap contributors' },
              satellite: { type: 'raster', tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default//GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 8, attribution: 'NASA GIBS · Blue Marble' },
              countries: { type: 'geojson', data: features },
              daylight: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, tolerance: 0.1 },
            },
            layers: [
              { id: 'ocean', type: 'background', paint: { 'background-color': '#071827' } },
              { id: 'daylight-land', type: 'fill', source: 'countries', layout: { visibility: 'none' }, paint: { 'fill-color': '#527769' } },
              { id: 'terrain', type: 'raster', source: 'terrain', layout: { visibility: 'none' } },
              { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } },
              { id: 'countries-fill', type: 'fill', source: 'countries', paint: { 'fill-color': ['case', ['==', ['get', 'selected'], 1], '#279de8', ['all', ['==', ['get', 'supported'], 1], ['==', ['get', 'visible'], 1]], '#315f54', ['==', ['get', 'visible'], 1], '#3d4c60', '#263244'], 'fill-opacity': .96 } },
              { id: 'countries-lines', type: 'line', source: 'countries', paint: { 'line-color': '#071827', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .45, 5, 1.1], 'line-opacity': .95 } },
              ...daylightLayers,
              { id: 'country-selected', type: 'line', source: 'countries', filter: ['==', ['get', 'selected'], 1], paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.4, 6, 3] } },
            ],
          } as never,
          center: [18, 22], zoom: 1.55, attributionControl: false, maxZoom: 17, minZoom: 1,
        })
        instance.scrollZoom.setWheelZoomRate(1 / 380)
        instance.scrollZoom.setZoomRate(1 / 85)
        instance.touchZoomRotate.setZoomRate(.45)
        instance.addControl(new maplibre.NavigationControl({ showCompass: true, showZoom: true, visualizePitch: true }), 'top-right')
        instance.addControl(new maplibre.AttributionControl({ compact: true }), 'bottom-right')
        const updateMarkerVisibility = () => {
          const zoom = instance.getZoom()
          for (const item of ownedMarkers) {
            const isSelected = item.code === selectedCodeRef.current
            const filteredIn = visibleCodesRef.current.has(item.code)
            item.element.hidden = !isSelected && (!filteredIn || (zoom < 2.35 && !atlasMajorCountryCodes.has(item.code)))
            item.element.classList.toggle('is-selected', isSelected)
          }
        }
        instance.on('zoom', updateMarkerVisibility)
        instance.on('mouseenter', 'countries-fill', () => { instance.getCanvas().style.cursor = 'pointer' })
        instance.on('mouseleave', 'countries-fill', () => { instance.getCanvas().style.cursor = '' })
        instance.on('click', 'countries-fill', (event) => {
          const code = String(event.features?.[0]?.properties?.code ?? '')
          if (supportedCodes.has(code)) onSelectRef.current(code)
        })
        instance.on('load', () => {
          if (!active) return
          instanceRef.current = instance
          setReady((value) => value + 1)
        })
        createdInstance = instance
      } catch { setFailed(true) }
    }).catch(() => setFailed(true))
    return () => {
      active = false
      ownedMarkers.forEach(({ marker }) => marker.remove())
      ownedMarkers.length = 0
      featuresRef.current = null
      ownedLabelPoints.clear()
      maplibreRef.current = null
      instanceRef.current = null
      createdInstance?.remove()
    }
  }, [locale])

  const visibleKey = Array.from(visibleCodes).sort().join(',')
  useEffect(() => {
    const instance = instanceRef.current
    const maplibre = maplibreRef.current
    const base = featuresRef.current
    if (!ready || !instance || !maplibre || !base) return
    const supportedByCode = new Map(countries.map((country) => [country.code, country]))
    const data: AtlasFeatureCollection = {
      ...base,
      features: base.features.map((feature) => ({ ...feature, properties: { ...feature.properties, supported: supportedByCode.has(feature.properties.code) ? 1 : 0, visible: visibleCodes.has(feature.properties.code) ? 1 : 0, selected: selectedCode === feature.properties.code ? 1 : 0 } })),
    }
    ;(instance.getSource('countries') as import('maplibre-gl').GeoJSONSource | undefined)?.setData(data)
    markerRefs.current.forEach(({ marker }) => marker.remove())
    markerRefs.current.length = 0
    const displayNames = new Intl.DisplayNames([locale], { type: 'region' })
    for (const feature of data.features) {
      const code = feature.properties.code
      const point = labelPointsRef.current.get(code)
      if (!code || !point) continue
      const isSupported = supportedByCode.has(code)
      const element = document.createElement(isSupported ? 'button' : 'span')
      element.className = 'atlas-country-label'
      element.textContent = displayNames.of(code) ?? feature.properties.name
      element.title = element.textContent
      element.dataset.code = code
      if (isSupported) {
        element.setAttribute('type', 'button')
        element.addEventListener('click', (event) => { event.stopPropagation(); onSelectRef.current(code) })
      }
      const marker = new maplibre.Marker({ element, anchor: 'center' }).setLngLat(point).addTo(instance)
      markerRefs.current.push({ code, element, marker })
    }
    const zoom = instance.getZoom()
    for (const item of markerRefs.current) {
      const isSelected = item.code === selectedCode
      item.element.hidden = !isSelected && (!visibleCodes.has(item.code) || (zoom < 2.35 && !atlasMajorCountryCodes.has(item.code)))
      item.element.classList.toggle('is-selected', isSelected)
      if (item.element.tagName === 'BUTTON') item.element.setAttribute('aria-pressed', String(isSelected))
    }
  }, [countries, locale, ready, selectedCode, visibleKey, visibleCodes])

  useEffect(() => {
    const instance = instanceRef.current
    if (!ready || !instance) return
    const rasterMode = mode !== 'map'
    instance.setLayoutProperty('terrain', 'visibility', mode === 'terrain' ? 'visible' : 'none')
    instance.setLayoutProperty('satellite', 'visibility', mode === 'satellite' || mode === 'globe' ? 'visible' : 'none')
    instance.setPaintProperty('countries-fill', 'fill-opacity', rasterMode ? .075 : .96)
    instance.setPaintProperty('countries-lines', 'line-color', rasterMode ? 'rgba(232, 242, 255, .86)' : '#071827')
    instance.setPaintProperty('countries-lines', 'line-opacity', rasterMode ? .88 : .95)
    instance.setProjection({ type: mode === 'globe' ? 'globe' : 'mercator' })
    instance.setMaxZoom(mode === 'terrain' ? 17 : 8)
  }, [mode, ready])

  useEffect(() => {
    const instance = instanceRef.current
    const center = labelPointsRef.current.get(selectedCode)
    if (!ready || !instance || !center || focusRequest <= handledFocusRef.current) return
    handledFocusRef.current = focusRequest
    instance.jumpTo({ center, zoom: Math.max(instance.getZoom(), 3) })
    instance.getCanvas().focus()
  }, [focusRequest, ready, selectedCode])

  const updated = useAtlasSky(instanceRef, ready, daylight, mode === 'globe' ? speed : 'off')
  return <div className={`atlas-map-shell mode-${mode}`} data-atlas-view={mode}>
    <div ref={containerRef} className="atlas-map" aria-label={mode === 'globe' ? labels.globe : mode === 'terrain' ? labels.terrain : mode === 'satellite' ? labels.satellite : labels.map} />
    {daylight && updated && <DaylightLegend lang={lang} updated={updated} />}
    {mode !== 'map' && <span className="online-earth-badge"><Wifi size={13} />{labels.online}</span>}
    {failed && <div className="online-earth-error"><Globe2 size={28} /><span>{labels.unavailable}</span></div>}
  </div>
}

function WorldAtlas({ language, copy }: { language: Language; copy: Copy }) {
  const lang = contentLanguage(language)
  const labels = atlasWords[lang]
  const cardLabels = atlasCardWords[lang]
  const locale = lang === 'uk' ? 'uk-UA' : lang === 'ru' ? 'ru-RU' : 'en-US'
  const [routeParams, setRouteParams] = useSearchParams()
  const navigationType = useNavigationType()
  const [params, setLocalParams] = useState(routeParams)
  const pendingParams = useRef<URLSearchParams | null>(null)
  useLayoutEffect(() => {
    // Router transitions can lag behind typing. Keep the latest local edit until
    // its URL commits, but always accept an explicit browser Back/Forward.
    if (!pendingParams.current || navigationType === 'POP' || pendingParams.current.toString() === routeParams.toString()) {
      pendingParams.current = null
      setLocalParams(routeParams)
    }
  }, [routeParams, navigationType])
  const query = (params.get('atlasQuery') ?? '').slice(0, 200)
  const regionParam = params.get('atlasRegion') ?? ''
  const continent: AtlasContinent | 'all' = Object.hasOwn(atlasContinents, regionParam) ? regionParam as AtlasContinent : 'all'
  const viewParam = params.get('atlasView')
  const daylight = params.get('atlasDaylight') === '1'
  const rotationParam = params.get('atlasRotation')
  const speed = rotationParam === 'off' || rotationParam === 'normal' ? rotationParam : 'slow'
  const reduced = useAtlasReducedMotion()
  const view: AtlasView = viewParam === 'terrain' || viewParam === 'satellite' || viewParam === 'globe' ? viewParam : 'map'
  const layerPickerRef = useRef<HTMLDetailsElement>(null)
  const countryHeadingRef = useRef<HTMLHeadingElement>(null)
  const tableRef = useRef<HTMLDivElement>(null)
  const mapStageRef = useRef<HTMLDivElement>(null)
  const [focusTarget, setFocusTarget] = useState<{ type: 'country' | 'map' | 'list'; code?: string } | null>(null)
  const [mapFocusRequest, setMapFocusRequest] = useState(0)
  const normalized = query.trim().toLocaleLowerCase(locale)
  const localizedCountries = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: 'region' })
    return atlasCountries.map((country) => ({ ...country, name: names.of(country.code) ?? country.code }))
  }, [locale])
  const countryByCode = useMemo(() => new Map(localizedCountries.map((country) => [country.code, country])), [localizedCountries])
  const selectedCode = countryByCode.has(params.get('atlasCountry') ?? '') ? params.get('atlasCountry')! : 'UA'
  const countries = useMemo(() => localizedCountries
    .filter((country) => continent === 'all' || country.continent === continent)
    .filter((country) => !normalized || (country.name + ' ' + sheetText(language, country.capital)).toLocaleLowerCase(locale).includes(normalized))
    .sort((a, b) => a.name.localeCompare(b.name, locale)), [localizedCountries, continent, normalized, language, locale])
  const visibleCodes = useMemo(() => new Set(countries.map((country) => country.code)), [countries])
  const selected = countryByCode.get(selectedCode)!
  const updateAtlas = (values: Record<string, string>, replace = false) => {
    const next = new URLSearchParams(pendingParams.current ?? params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    pendingParams.current = next
    setLocalParams(next)
    setRouteParams(next, { replace })
  }
  const setQuery = (value: string) => updateAtlas({ atlasQuery: value.slice(0, 200) }, true)
  const selectCountry = (code: string) => {
    if (!countryByCode.has(code)) return
    if (code !== selectedCode) updateAtlas({ atlasCountry: code })
    setFocusTarget({ type: 'country' })
  }
  const selectRegion = (region: AtlasContinent | 'all') => updateAtlas({ atlasRegion: region === 'all' ? '' : region })
  useEffect(() => {
    if (!focusTarget) return
    const target = focusTarget.type === 'country' ? countryHeadingRef.current
      : focusTarget.type === 'map' ? mapStageRef.current?.querySelector<HTMLCanvasElement>('.maplibregl-canvas') ?? mapStageRef.current
        : tableRef.current?.querySelector<HTMLButtonElement>(`button[data-country="${focusTarget.code}"]`) ?? tableRef.current
    target?.focus()
    // Only explicit navigation moves focus; typing and browser Back leave it alone.
  }, [focusTarget])
  const viewOptions = [
    ['map', labels.map, MapIcon], ['terrain', labels.terrain, Mountain], ['satellite', labels.satellite, Satellite], ['globe', labels.globe, Orbit],
  ] as const
  const [, activeViewLabel, ActiveViewIcon] = viewOptions.find(([value]) => value === view) ?? viewOptions[0]
  return <>
    <SearchField value={query} onChange={setQuery} label={labels.search} />
    <div className="atlas-view-toolbar">
      <details className="atlas-layer-picker" ref={layerPickerRef} onKeyDown={(event) => { if (event.key === 'Escape') layerPickerRef.current?.removeAttribute('open') }}>
        <summary aria-label={`${labels.map}: ${activeViewLabel}`}><ActiveViewIcon size={15} /><span>{activeViewLabel}</span><ChevronDown size={14} className="atlas-layer-chevron" /></summary>
        <div className="atlas-layer-menu" role="group" aria-label={labels.map}>
          {viewOptions.map(([value, label, Icon]) => <button type="button" aria-pressed={view === value} className={view === value ? 'active' : ''} key={value} onClick={() => { updateAtlas({ atlasView: value === 'map' ? '' : value }); layerPickerRef.current?.removeAttribute('open') }}><Icon size={15} /><span>{label}</span>{view === value && <Check size={14} />}</button>)}
        </div>
      </details>
      <AtlasSkyControls lang={lang} globe={view === 'globe'} daylight={daylight} speed={speed} reduced={reduced}
        toggle={() => updateAtlas({ atlasDaylight: daylight ? '' : '1' })}
        setSpeed={value => updateAtlas({ atlasRotation: value === 'slow' ? '' : value })} />
    </div>
    <div className="atlas-region-filter" role="group" aria-label={labels.continent}>
      <button type="button" aria-pressed={continent === 'all'} onClick={() => selectRegion('all')}><Globe2 size={15} />{labels.all}<small>{atlasCountries.length}</small></button>
      {(Object.keys(atlasContinents) as AtlasContinent[]).map((key) => <button type="button" key={key} aria-pressed={continent === key} onClick={() => selectRegion(key)}>{sheetText(language, atlasContinents[key])}<small>{atlasCountries.filter((country) => country.continent === key).length}</small></button>)}
    </div>
    <div className="atlas-map-stage" ref={mapStageRef} tabIndex={-1} role="region" aria-label={labels.map}>
      <UnifiedWorldMap mode={view} locale={locale} countries={localizedCountries} visibleCodes={visibleCodes} selectedCode={selectedCode} focusRequest={mapFocusRequest} onSelect={selectCountry} labels={labels} lang={lang} daylight={daylight} speed={reduced ? 'off' : speed} />
      <button type="button" className="atlas-selection" aria-label={`${cardLabels.details}: ${selected.name}`} aria-controls="atlas-country-details" onClick={() => setFocusTarget({ type: 'country' })}>
        <span className={'fi fi-' + selected.code.toLowerCase()} aria-hidden="true" /><strong>{selected.name}</strong><ChevronDown size={16} />
      </button>
    </div>
    <p className="cheat-hint">{labels.hint}</p>
    <section className="atlas-country-details" id="atlas-country-details" aria-labelledby="atlas-country-heading" data-country={selected.code}>
      <header><span className={'fi fi-' + selected.code.toLowerCase()} aria-hidden="true" /><div><small>{cardLabels.details}</small><h3 id="atlas-country-heading" ref={countryHeadingRef} tabIndex={-1}>{selected.name}</h3></div></header>
      <dl><div><dt>{labels.capital}</dt><dd>{sheetText(language, selected.capital)}</dd></div><div><dt>{labels.continent}</dt><dd>{sheetText(language, atlasContinents[selected.continent])}</dd></div></dl>
      <AtlasCapitalTime key={selected.code} code={selected.code} capital={selected.capital} language={language} />
      {!visibleCodes.has(selected.code) && <p className="cheat-hint">{cardLabels.outside}</p>}
      <div className="atlas-country-actions"><button type="button" className="secondary-button" onClick={() => { setFocusTarget({ type: 'map' }); setMapFocusRequest(value => value + 1) }}><MapIcon size={15} />{cardLabels.onMap}</button><button type="button" className="secondary-button" onClick={() => setFocusTarget({ type: 'list', code: selectedCode })}><Library size={15} />{cardLabels.toList}</button></div>
    </section>
    <div className="cheat-table-scroll atlas-table" ref={tableRef} tabIndex={0} role="region" aria-label={labels.found}>
      <table className="cheat-data-table"><caption>{labels.found}: {countries.length}</caption><thead><tr><th scope="col">#</th><th scope="col">{labels.country}</th><th scope="col">{labels.capital}</th><th scope="col">{labels.continent}</th></tr></thead>
        <tbody>{countries.map((country) => <tr key={country.code} className={selectedCode === country.code ? 'is-selected' : undefined} onClick={() => selectCountry(country.code)}><td className="atlas-flag"><span className={'fi fi-' + country.code.toLowerCase()} role="img" aria-label={country.name} /></td><th scope="row"><button type="button" className="atlas-country-button" data-country={country.code} aria-pressed={selectedCode === country.code} aria-controls="atlas-country-details" onClick={event => { event.stopPropagation(); selectCountry(country.code) }}>{country.name}</button></th><td>{sheetText(language, country.capital)}</td><td>{sheetText(language, atlasContinents[country.continent])}</td></tr>)}</tbody>
      </table>
    </div>
    {!countries.length && <div className="cheat-empty"><Search size={28} /><h3>{copy.empty}</h3><button type="button" className="secondary-button" onClick={() => updateAtlas({ atlasQuery: '', atlasRegion: '' })}><X size={15} />{copy.reset}</button></div>}
  </>
}

const AnatomyViewer = lazy(() => import('./AnatomyViewer'))

function SheetContent({ sheet, language, copy }: { sheet: CheatSheet; language: Language; copy: Copy }) {
  if (sheet.kind === 'anatomySkeleton') return <Suspense fallback={<p role="status">3D…</p>}><AnatomyViewer language={language} /></Suspense>
  if (sheet.kind === 'multiplication') return <MultiplicationTable copy={copy} />
  if (sheet.kind === 'periodic') return <PeriodicTable language={language} copy={copy} />
  if (sheet.kind === 'worldAtlas') return <WorldAtlas language={language} copy={copy} />
  if (sheet.kind === 'geometryFigures') return <GeometryFigures language={language} />
  if (sheet.kind === 'powers') return <div className="cheat-table-scroll"><table className="cheat-data-table powers-table"><caption>{sheetText(language, sheet.title)} · 1–30</caption><thead><tr><th scope="col">n</th><th scope="col">n²</th><th scope="col">n³</th></tr></thead><tbody>{Array.from({ length: 30 }, (_, index) => index + 1).map((n) => <tr key={n}><th scope="row">{n}</th><td>{n ** 2}</td><td>{n ** 3}</td></tr>)}</tbody></table></div>
  if (sheet.kind === 'trigonometry') {
    const angles = [
      ['0°', '0', '0', '1', '0'], ['30°', '\\pi/6', '1/2', '\\sqrt3/2', '\\sqrt3/3'],
      ['45°', '\\pi/4', '\\sqrt2/2', '\\sqrt2/2', '1'], ['60°', '\\pi/3', '\\sqrt3/2', '1/2', '\\sqrt3'],
      ['90°', '\\pi/2', '1', '0', null],
    ]
    return <><div className="cheat-table-scroll" tabIndex={0} role="region" aria-label={sheetText(language, sheet.title)}><table className="cheat-data-table trig-table"><caption>{sheetText(language, sheet.title)}</caption><thead><tr>{[copy.degrees, copy.radians, 'sin α', 'cos α', 'tg α'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{angles.map(([angle, ...values]) => <tr key={angle}><th scope="row">{angle}</th>{values.map((value, index) => <td key={index}>{value === null ? copy.undefined : <MathText>{'$' + value + '$'}</MathText>}</td>)}</tr>)}</tbody></table></div><div className="cheat-formula"><MathText>{'$\\sin^2\\alpha+\\cos^2\\alpha=1$'}</MathText></div><p className="cheat-hint">{copy.trigHint}</p></>
  }
  return <ReferenceCards sheet={sheet} language={language} />
}

export default function CheatSheets({ language }: { language: Language }) {
  const copy = words[contentLanguage(language)]
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<SheetCategory | 'all'>('all')
  const [mode,setMode]=useState<'reference'|'interactive'>('reference')
  const interactive=(sheet:CheatSheet)=>['anatomySkeleton','worldAtlas','periodic','geometryFigures'].includes(sheet.kind??'')
  const modeLabel=mode==='interactive'?(language==='ru'?'Интерактивные инструменты':language==='uk'?'Інтерактивні інструменти':'Interactive tools'):(language==='ru'?'Правила и справочники':language==='uk'?'Правила й довідники':'Rules and reference')
  const [params, setParams] = useSearchParams()
  const [expanded, setExpanded] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const selected = cheatSheets.find((sheet) => sheet.id === params.get('sheet'))
  const searching = Boolean(query.trim())
  const showingFolders = mode==='reference'&&category === 'all' && !searching
  const inMode=(sheet:CheatSheet)=>interactive(sheet)===(mode==='interactive')
  const sheets = searchCheatSheets(query, searching ? 'all' : category).filter(inMode)
  const categories = (Object.keys(sheetCategories) as SheetCategory[]).filter(category=>cheatSheets.some(sheet=>sheet.category===category&&inMode(sheet)))
  const close = () => setParams((current) => { const next = new URLSearchParams(current); next.delete('sheet'); return next }, { replace: true })
  useEffect(() => {
    if (!selected) return
    setExpanded(false)
    // Modal owns the focus trap, including summaries and the 3D canvas. A second
    // trap here skipped those controls and could wrap Tab twice on the same key.
  }, [selected])
  return <section className="cheat-sheets" aria-label={copy.title}>
    <div className="cheat-mode-switch" role="group" aria-label={language==='ru'?'Тип материалов':'Тип матеріалів'}>{(['reference','interactive'] as const).map(value=><button type="button" className="secondary-button" key={value} aria-pressed={mode===value} onClick={()=>{setMode(value);setCategory('all')}}>{value==='interactive'?(language==='ru'?'Интерактивные инструменты':language==='uk'?'Інтерактивні інструменти':'Interactive tools'):(language==='ru'?'Правила и справочники':language==='uk'?'Правила й довідники':'Rules and reference')}</button>)}</div>
    <header className="cheat-intro"><div><h2>{copy.title}</h2><p>{copy.intro}</p></div><span><WifiOff size={15} />{copy.offline}</span></header>
    {(language === 'de' || language === 'es') && <p className="cheat-hint">{language === 'de' ? 'Die Nachschlageinhalte sind derzeit auf Englisch, Ukrainisch und Russisch verfügbar.' : 'El contenido está disponible actualmente en inglés, ucraniano y ruso.'}</p>}
    <div className="cheat-toolbar"><SearchField value={query} onChange={setQuery} label={copy.search} /><span className="cheat-count" aria-live="polite">{showingFolders ? `${copy.folders}: ${categories.length}` : `${copy.count}: ${sheets.length}`}</span></div>
    {showingFolders ? <>
      <div className="cheat-browser-heading"><div><h3>{copy.folders}</h3><p>{copy.folderHint}</p></div></div>
      <div className="cheat-folders">{categories.map((key) => {
        const Icon = categoryIcons[key]
        const folderSheets = cheatSheets.filter((sheet) => sheet.category === key&&inMode(sheet))
        return <button type="button" className={'cheat-folder cheat-folder-' + key} key={key} onClick={() => setCategory(key)} aria-label={sheetText(language, sheetCategories[key])}>
          <span className="cheat-folder-icon"><FolderClosed size={34} /><Icon size={17} /></span>
          <span className="cheat-folder-copy"><strong>{sheetText(language, sheetCategories[key])}</strong><small>{folderSheets.length} {copy.topics}</small><span>{folderSheets.slice(0, 3).map((sheet) => sheetText(language, sheet.title)).join(' · ')}</span></span>
          <ChevronRight size={19} />
        </button>
      })}</div>
    </> : <>
      <div className="cheat-browser-heading">{(category!=='all'||searching)&&<button type="button" className="secondary-button" onClick={() => { setCategory('all'); setQuery('') }}><ArrowLeft size={15} />{copy.back}</button>}<div><h3>{searching ? copy.searchResults : category==='all'?modeLabel:sheetText(language, sheetCategories[category as SheetCategory])}</h3><p>{copy.count}: {sheets.length}</p></div></div>
      {sheets.length ? <div className="cheat-cards">{sheets.map((sheet) => {
      const Icon = categoryIcons[sheet.category]
      return <button type="button" className={'cheat-card cheat-' + sheet.category} key={sheet.id} onClick={() => setParams((current) => { const next = new URLSearchParams(current); next.set('sheet', sheet.id); return next })}>
        <span className="cheat-card-top"><span className="cheat-card-icon"><Icon size={21} /></span><small>{sheetText(language, sheetCategories[sheet.category])}</small><ChevronRight size={17} /></span>
        <span className="cheat-preview" aria-hidden="true">{sheet.preview}</span>
        <strong>{sheetText(language, sheet.title)}</strong><span className="cheat-card-description">{sheetText(language, sheet.description)}</span>
        <span className="cheat-card-types">{sheetCardTypes(sheet).slice(0, 3).map((type) => <small key={type}>{sheetText(language, referenceCardTypes[type])}</small>)}</span>
        <span className="cheat-card-open"><BookOpen size={14} />{copy.open}</span>
      </button>
    })}</div> : <div className="cheat-empty"><Search size={28} /><h3>{copy.empty}</h3><button type="button" className="secondary-button" onClick={() => { setQuery(''); setCategory('all') }}><X size={15} />{copy.reset}</button></div>}
    </>}
    <Modal open={Boolean(selected)} title={selected ? sheetText(language, selected.title) : copy.title} onClose={close} wide className={'cheat-sheet-modal' + (expanded ? ' cheat-sheet-expanded' : '') + (selected?.kind === 'anatomySkeleton' ? ' anatomy-viewer-modal' : '')}>
      {selected && <div ref={bodyRef} className="cheat-sheet-body" key={selected.id}>
        <div className="cheat-sheet-toolbar"><p>{sheetText(language, selected.description)}</p><button type="button" className="icon-button" aria-label={expanded ? copy.collapse : copy.expand} title={expanded ? copy.collapse : copy.expand} aria-pressed={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button></div>
        <SheetContent sheet={selected} language={language} copy={copy} />
        <footer className="cheat-sheet-footer"><p><Check size={15} />{copy.reference}</p>{selected.sources && <div>{copy.sources}: {selected.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>)}</div>}</footer>
      </div>}
    </Modal>
  </section>
}
