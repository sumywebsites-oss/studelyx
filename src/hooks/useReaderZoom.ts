import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

const bounded = (value: number) => Math.min(3, Math.max(.75, Number.isFinite(value) ? value : 1))
type Point = { x: number; y: number }

/** CSS preview at frame rate; PDF raster quality follows only after the gesture ends. */
export function useReaderZoom(viewportRef: RefObject<HTMLDivElement | null>, initial: number, identity: string, enabled: boolean, reducedMotion: boolean) {
  const [zoom, setZoom] = useState(bounded(initial))
  const [qualityZoom, setQualityZoom] = useState(zoom)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const current = useRef(zoom), target = useRef(zoom), frame = useRef(0), settle = useRef(0)
  const updateRef = useRef<(next: number, point?: Point) => void>(()=>{})
  const finish = useCallback(()=>{
    clearTimeout(settle.current)
    settle.current = window.setTimeout(()=>{
      setQualityZoom(current.current)
      try { localStorage.setItem('study8-reader-zoom', String(current.current)) } catch { /* Private storage may be unavailable. */ }
    }, 160)
  }, [])

  useLayoutEffect(()=>{
    const viewport=viewportRef.current, surface=surfaceRef.current, layer=layerRef.current
    if (!enabled || !viewport || !surface || !layer) return
    const layout = (value: number) => {
      const width=layer.offsetWidth, height=layer.offsetHeight
      surface.style.width=`${Math.max(viewport.clientWidth,width*value)}px`
      surface.style.height=`${Math.max(viewport.clientHeight,height*value)}px`
      layer.style.left=`${Math.max(0,(viewport.clientWidth-width*value)/2)}px`
      layer.style.top=`${Math.max(0,(viewport.clientHeight-height*value)/2)}px`
      layer.style.transform=`scale(${value})`
    }
    updateRef.current=(next, point)=>{
      const value=bounded(next), rect=viewport.getBoundingClientRect(), page=layer.getBoundingClientRect()
      // Convert client coordinates to layout pixels, including app-wide UI scale.
      const unit=rect.width/viewport.offsetWidth || 1
      const localX=point ? (point.x-rect.left)/unit : viewport.clientWidth/2
      const localY=point ? (point.y-rect.top)/unit : viewport.clientHeight/2
      const pageX=(localX-(page.left-rect.left)/unit)/current.current
      const pageY=(localY-(page.top-rect.top)/unit)/current.current
      layout(value)
      viewport.scrollLeft=layer.offsetLeft+pageX*value-localX
      viewport.scrollTop=layer.offsetTop+pageY*value-localY
      current.current=value; setZoom(value); finish()
    }
    const resize=()=>{
      // Switching textbook/notebook tabs keeps readers mounted but hidden.
      // Do not collapse their scroll surface to zero while off screen.
      if (!viewport.clientWidth || !viewport.clientHeight) return
      // The base layout never grows with zoom. Only the explicit scroll surface does.
      surface.style.setProperty('--reader-base-width',`${viewport.clientWidth}px`)
      layout(current.current)
    }
    let resizeFrame=0
    const observer=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resize)}); observer.observe(viewport); observer.observe(layer)
    resize(); viewport.scrollTop=0; viewport.scrollLeft=0
    return()=>{ observer.disconnect(); cancelAnimationFrame(resizeFrame); updateRef.current=()=>{}; cancelAnimationFrame(frame.current); frame.current=0; target.current=current.current }
  }, [enabled, identity, viewportRef, finish])

  const setReaderZoom=useCallback((next: number, point?: Point, animate=false)=>{
    target.current=bounded(Math.round(next*10000)/10000); cancelAnimationFrame(frame.current)
    if (animate && !reducedMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start=current.current, end=target.current, at=performance.now()
      const tick=(now: number)=>{
        const t=Math.min(1,(now-at)/140)
        updateRef.current(t===1?end:start+(end-start)*(1-Math.pow(1-t,3)),point)
        frame.current=t<1?requestAnimationFrame(tick):0
      }
      frame.current=requestAnimationFrame(tick)
    } else {
      frame.current=requestAnimationFrame(()=>{ frame.current=0;updateRef.current(target.current,point) })
    }
  }, [reducedMotion])
  const changeZoom=useCallback((delta: number)=>setReaderZoom(target.current+delta,undefined,true),[setReaderZoom])

  useEffect(()=>{
    const viewport=viewportRef.current
    if (!viewport || !enabled) return
    const wheel=(event: WheelEvent)=>{
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1)
      setReaderZoom(target.current*Math.exp(-Math.max(-160,Math.min(160,pixels))*.002),{x:event.clientX,y:event.clientY})
    }
    viewport.addEventListener('wheel',wheel,{passive:false})
    return()=>viewport.removeEventListener('wheel',wheel)
  },[enabled,viewportRef,setReaderZoom])
  useEffect(()=>()=>{cancelAnimationFrame(frame.current);clearTimeout(settle.current)},[])
  return {zoom,qualityZoom,surfaceRef,layerRef,setReaderZoom,changeZoom}
}
