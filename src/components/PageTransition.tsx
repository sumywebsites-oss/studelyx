import {useLayoutEffect, useSyncExternalStore, type ReactNode} from 'react'
import {motion, useIsPresent, type Variants} from 'framer-motion'
import type {PageTransition} from '../types'

const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
function subscribe(onChange: () => void) {
  preference.addEventListener('change', onChange)
  return () => preference.removeEventListener('change', onChange)
}
export function useSystemReducedMotion() {
  return useSyncExternalStore(subscribe, () => preference.matches)
}

const offsets = {
  fade: {x:0, y:0, scale:1},
  slide: {x:34, y:0, scale:1},
  lift: {x:0, y:22, scale:1},
  zoom: {x:0, y:0, scale:.966},
  none: {x:0, y:0, scale:1},
}
export function pageVariants(effect: PageTransition): Variants {
  const {x, y, scale} = offsets[effect]
  const instant = effect === 'none'
  return {
    entering: {opacity:instant ? 1 : 0, x, y, scale},
    visible: {opacity:1, x:0, y:0, scale:1, transition:{duration:instant ? 0 : .28, ease:[.2,.72,.25,1]}},
    leaving: {opacity:instant ? 1 : 0, x:-x*.45, y:-y*.45, scale:2-scale,
      transition:{duration:instant ? 0 : .12, ease:[.4,0,.8,.5]}},
  }
}

export function PageFrame({effect,children,settings,onEnter}: {effect:PageTransition; children:ReactNode; settings:boolean; onEnter:(settings:boolean)=>void}) {
  const present = useIsPresent()
  // Switch the surrounding layout when the entering page mounts, after the outgoing frame fades.
  useLayoutEffect(() => { if (present) onEnter(settings) }, [present, settings, onEnter])
  return <motion.main className="page-content route-transition" data-page-transition={effect}
    inert={!present} variants={pageVariants(effect)} initial="entering" animate="visible" exit="leaving">
    {children}
  </motion.main>
}
