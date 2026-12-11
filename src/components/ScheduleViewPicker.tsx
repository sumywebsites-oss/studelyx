import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import './ScheduleControls.css'

export function ScheduleViewPicker<T extends string>({ value, options, onChange, label, disabled = false }: { value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (value: T) => void; label: string; disabled?: boolean }) {
  const [open,setOpen]=useState(false),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[open])
  const selected=options.find(o=>o.value===value)
  return <div className="schedule-picker" ref={root} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setOpen(false);trigger.current?.focus()}if(open&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const buttons=[...root.current!.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];const i=buttons.indexOf(document.activeElement as HTMLButtonElement),next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;buttons[next]?.focus()}}}>
    <button ref={trigger} className="schedule-picker-trigger" type="button" aria-label={`${label}: ${selected?.label}`} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setOpen(true);setTimeout(()=>root.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')?.focus(),0)}}}>{selected?.icon}<span>{selected?.label}</span><ChevronDown size={15}/></button>
    {open&&<div className="schedule-picker-menu" role="menu" aria-label={label}>{options.map(o=><button type="button" key={o.value} role="menuitemradio" aria-checked={o.value===value} onClick={()=>{onChange(o.value);setOpen(false);trigger.current?.focus()}}>{o.icon}<span>{o.label}</span>{o.value===value&&<Check size={15}/>}</button>)}</div>}
  </div>
}
