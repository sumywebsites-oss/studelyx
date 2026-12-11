import {useState} from 'react'
import {AnimatePresence, motion} from 'framer-motion'
import {Check} from 'lucide-react'
import {pageTransitions} from '../services/dashboardCardAppearance'
import type {Language, PageTransition} from '../types'
import {pageVariants, useSystemReducedMotion} from './PageTransition'
import './PageTransitionPicker.css'

const labels = {
  ru:['Переход между страницами','Растворение','Сдвиг вбок','Подъём','Масштаб','Мгновенно'],
  uk:['Перехід між сторінками','Розчинення','Зсув убік','Підйом','Масштаб','Миттєво'],
  en:['Page transition','Fade','Slide','Lift','Zoom','Instant'],
  de:['Seitenübergang','Überblenden','Seitlich','Anheben','Zoom','Sofort'],
  es:['Transición de página','Fundido','Deslizar','Elevar','Zoom','Instantánea'],
}

interface Props {
  value?: PageTransition
  language: Language
  reduced: boolean
  onChange: (value: PageTransition) => void
}
export function PageTransitionPicker({value='fade',language,reduced,onChange}: Props) {
  const [sample,setSample] = useState<PageTransition>()
  const systemReduced = useSystemReducedMotion()
  const titles = labels[language]
  return <div className="page-transition-picker" role="group" aria-label={titles[0]}>
    <strong>{titles[0]}</strong>
    <div className="transition-options">
      {pageTransitions.map((effect,index)=>{
        const active = sample === effect
        const endPreview = () => setSample(current=>current === effect ? undefined : current)
        return <button key={effect} type="button" className="transition-option" data-transition-option={effect}
          aria-pressed={value === effect} onPointerEnter={event=>{if(event.pointerType!=='touch') setSample(effect)}}
          onPointerLeave={endPreview} onFocus={()=>setSample(effect)} onBlur={endPreview}
          onClick={()=>{setSample(effect); onChange(effect)}}>
          <span className="transition-sample" aria-hidden="true">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span className="transition-sheet" key={active ? 'second' : 'first'} data-second={active || undefined}
                variants={pageVariants(reduced || systemReduced ? 'none' : effect)}
                initial="entering" animate="visible" exit="leaving">
                <i/><b/><b/>
              </motion.span>
            </AnimatePresence>
          </span>
          <span>{titles[index+1]}{value === effect && <Check size={13} aria-hidden="true"/>}</span>
        </button>
      })}
    </div>
  </div>
}
