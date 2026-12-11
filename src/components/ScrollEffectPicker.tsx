import {useState} from 'react'
import {Check} from 'lucide-react'
import type {Language, ScrollEffect} from '../types'
import {scrollEffects} from '../services/dashboardCardAppearance'
import './ScrollEffectPicker.css'

const descriptions = {
  reveal: [['Появление', 'Поява', 'Reveal'], ['Карточки появляются при входе в кадр.', 'Картки з’являються в полі зору.', 'Cards appear as they enter the viewport.']],
  progress: [['Прогресс страницы', 'Прогрес сторінки', 'Page progress'], ['Полоса вверху показывает, сколько страницы пройдено.', 'Смужка вгорі показує, скільки сторінки пройдено.', 'A line at the top tracks your position on the page.']],
  parallax: [['Параллакс', 'Паралакс', 'Parallax'], ['Фон заголовка движется медленнее текста.', 'Тло заголовка рухається повільніше за текст.', 'The header background moves more slowly than its text.']],
  sticky: [['Закрепление', 'Закріплення', 'Sticky filters'], ['Фильтры остаются под рукой при прокрутке.', 'Фільтри залишаються під рукою під час гортання.', 'Filters stay in reach while you scroll.']],
  snap: [['По рядам', 'За рядами', 'Scroll snap'], ['После прокрутки ряд карточек встаёт у края.', 'Після гортання ряд карток стає біля краю.', 'Rows settle into place when scrolling stops.']],
  horizontal: [['Горизонтальная лента', 'Горизонтальна стрічка', 'Horizontal scroll'], ['Карточки можно листать влево и вправо.', 'Картки можна гортати ліворуч і праворуч.', 'Browse cards by scrolling left or right.']],
} satisfies Record<ScrollEffect, string[][]>

function MiniPage({effect}: {effect: ScrollEffect}) {
  return <span className="scroll-mini" aria-hidden="true">
    <span className="mini-chrome"><i/><i/><i/></span>
    <span className="mini-window">
      {effect === 'progress' && <span className="mini-progress"/>}
      {effect === 'sticky' && <span className="mini-filter"><i/><i/></span>}
      {effect === 'parallax' && <span className="mini-hills"/>}
      <span className="mini-track">{[0, 1, 2, 3].map(index =>
        <span className="mini-row" key={index}><i/><b/></span>
      )}</span>
    </span>
  </span>
}

interface Props {
  language: Language
  reduced: boolean
  value?: ScrollEffect
  onChange: (value?: ScrollEffect) => void
}

export function ScrollEffectPicker({language, reduced, value, onChange}: Props) {
  const i = language === 'ru' ? 0 : language === 'uk' ? 1 : 2
  const [replay, setReplay] = useState(0)
  const [touched, setTouched] = useState<ScrollEffect>()
  return <div className="scroll-picker" data-preview-reduced={reduced || undefined}>
    <div className="scroll-picker-heading">
      <strong>{['Прокрутка', 'Прокрутка', 'Scrolling'][i]}</strong>
      <button type="button" aria-pressed={!value} onClick={()=>onChange(undefined)}>{['Без эффекта', 'Без ефекту', 'No effect'][i]}</button>
    </div>
    <p>{['Наведи на пример или выбери его клавишей Tab. Попробуй эффекты в книгах и предметах.', 'Наведи на приклад або перейди до нього клавішею Tab. Спробуй ефекти у книжках і предметах.', 'Hover or focus a sample to preview it. Try these effects in Books and Subjects.'][i]}</p>
    <div className="scroll-options">{scrollEffects.map(effect =>
      <button type="button" className="scroll-option" key={effect} data-effect={effect}
        aria-pressed={value === effect} data-touch-preview={touched === effect || undefined}
        onBlur={()=>setTouched(current=>current === effect ? undefined : current)}
        onPointerDown={event=>{if(event.pointerType === 'touch'){setTouched(effect); setReplay(n=>n+1)}}}
        onClick={()=>onChange(effect)}>
        <MiniPage key={effect === touched ? replay : 0} effect={effect}/>
        <strong>{descriptions[effect][0][i]}{value === effect && <Check aria-hidden="true" size={15}/>}</strong>
        <small>{descriptions[effect][1][i]}</small>
      </button>
    )}</div>
  </div>
}
