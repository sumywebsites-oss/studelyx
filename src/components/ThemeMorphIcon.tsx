import {MorphIcon, type IconNode} from 'morphicons/react'

const sun: IconNode = [
  ['circle',{cx:12,cy:12,r:4}],
  ['path',{d:'M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.93 4.93l1.42 1.42 M17.65 17.65l1.42 1.42 M4.93 19.07l1.42-1.42 M17.65 6.35l1.42-1.42'}],
]
const moon: IconNode = [
  ['path',{d:'M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z'}],
]

export function ThemeMorphIcon({dark,reduced}: {dark:boolean; reduced:boolean}) {
  return <MorphIcon className="theme-morph-icon" icon={dark ? sun : moon} size={18}
    spring="smooth" reducedMotion={reduced ? 'always' : 'user'}/>
}
