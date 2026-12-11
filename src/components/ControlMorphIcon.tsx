import { MorphIcon } from 'morphicons/react'

const panel = 'M4 4h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1V5q0-1 1-1Z M9 4v16'
const grid = 'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1Z'
const lock = 'M5 11h14v9q0 1-1 1H6q-1 0-1-1Z M12 15v2'

const glyphs = {
  layers: ['M3 8l9-5 9 5-9 5Z M3 12l9 5 9-5 M3 16l9 5 9-5', 'M4 4h16v16H4Z M4 9h16'],
  fullscreen: ['M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6', 'M9 3v6H3 M15 3v6h6 M21 15h-6v6 M3 15h6v6'],
  properties: ['M4 7h4m4 0h8 M4 17h9m4 0h3 M8 4v6 M16 14v6', 'M6 6l12 12 M6 18L18 6'],
  sidebar: [panel + ' M16 9l-3 3 3 3', panel + ' M13 9l3 3-3 3'],
  more: ['M4 12h1 M11.5 12h1 M19 12h1', 'M6 6l12 12 M6 18l12-12'],
  grid: ['M8 3H4q-1 0-1 1v4 M16 3h4q1 0 1 1v4 M21 16v4q0 1-1 1h-4 M8 21H4q-1 0-1-1v-4', grid + ' M9 3v18 M15 3v18 M3 9h18 M3 15h18'],
  lock: [lock + ' M8 11V7a4 4 0 0 1 7.8-1.3', lock + ' M8 11V7a4 4 0 0 1 8 0v4'],
} as const

type Props = { kind: keyof typeof glyphs; active: boolean; size: number; reduced?: boolean }

export function ControlMorphIcon({ kind, active, size, reduced }: Props) {
  const reduceMotion = reduced || document.documentElement.dataset.reduceMotion === 'true'
  return <MorphIcon data-morph-control={kind} icon={glyphs[kind][active ? 1 : 0]} size={size}
    spring="smooth" reducedMotion={reduceMotion ? 'always' : 'user'} />
}
