import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Portals avoid clipping labels and the profile menu to the narrow, scrollable rail. */
export function CompactSidebarHint({enabled}:{enabled:boolean}) {
  const [hint,setHint]=useState<{text:string;style:CSSProperties}|null>(null)
  useEffect(()=>{
    if(!enabled)return
    const sidebar=document.getElementById('main-sidebar');if(!sidebar)return
    const hide=()=>setHint(null)
    const show=(event:Event)=>{
      const target=event.target instanceof Element?event.target.closest<HTMLElement>('a[aria-label],button[aria-label]'):null
      if(!target||!sidebar.contains(target)){hide();return}
      const rect=target.getBoundingClientRect(),side=sidebar.getBoundingClientRect()
      setHint({text:target.getAttribute('aria-label')!,style:{top:Math.max(8,Math.min(innerHeight-44,rect.top+rect.height/2-18)),...(side.left>innerWidth/2?{right:innerWidth-side.left+10}:{left:side.right+10})}})
    }
    sidebar.addEventListener('pointerover',show);sidebar.addEventListener('focusin',show)
    sidebar.addEventListener('pointerleave',hide);sidebar.addEventListener('focusout',hide);sidebar.addEventListener('scroll',hide,true)
    window.addEventListener('resize',hide);window.addEventListener('keydown',hide)
    return()=>{sidebar.removeEventListener('pointerover',show);sidebar.removeEventListener('focusin',show);sidebar.removeEventListener('pointerleave',hide);sidebar.removeEventListener('focusout',hide);sidebar.removeEventListener('scroll',hide,true);window.removeEventListener('resize',hide);window.removeEventListener('keydown',hide)}
  },[enabled])
  return enabled&&hint?createPortal(<div className="compact-sidebar-hint" role="tooltip" style={hint.style}>{hint.text}</div>,document.body):null
}

export function SidebarProfileLayer({children,onClose,fontFamily}:{children:ReactNode;onClose:()=>void;fontFamily:string|undefined}) {
  const [position,setPosition]=useState<CSSProperties|null>(null)
  const layer=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const anchor=document.getElementById('sidebar-profile-toggle')?.getBoundingClientRect();if(!anchor)return
    setPosition({...(anchor.left>innerWidth/2?{right:Math.max(12,innerWidth-anchor.right)}:{left:Math.max(12,anchor.left)}),...(anchor.top>innerHeight/2?{bottom:innerHeight-anchor.top+10}:{top:anchor.bottom+10})})
  },[])
  useLayoutEffect(()=>{if(position)layer.current?.querySelector<HTMLElement>('[role="dialog"] button')?.focus()},[position])
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.stopPropagation();onClose();document.getElementById('sidebar-profile-toggle')?.focus()}
      if(event.key==='Tab'){
        const buttons=Array.from(layer.current?.querySelectorAll<HTMLButtonElement>('[role="dialog"] button:not(:disabled)')??[])
        const first=buttons[0],last=buttons.at(-1)
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
      }
    }
    document.addEventListener('keydown',key);window.addEventListener('resize',onClose)
    return()=>{document.removeEventListener('keydown',key);window.removeEventListener('resize',onClose)}
  },[onClose])
  return position?createPortal(<div ref={layer} className="sidebar-profile-layer" style={{...position,fontFamily}}>{children}</div>,document.body):null
}
