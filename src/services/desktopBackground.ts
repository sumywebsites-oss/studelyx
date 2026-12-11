import { useEffect, useRef, useState } from 'react'
import type { DesktopBackgroundState } from '../types/desktopBackground'
import type { Language } from '../types'
import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import { defaultGhostMode } from './ghostMode'

export const desktopBackground = () => window.studyFlowDesktop?.background
let lastState: DesktopBackgroundState | null = null
export const desktopNotificationsPaused = () => Boolean(lastState && lastState.pausedUntil > Date.now())
export const isDesktopWindowHidden = () => Boolean(lastState?.hidden)
export function useDesktopBackgroundState() {
  const [state, setState] = useState<DesktopBackgroundState | null>(lastState)
  useEffect(() => {
    const api = desktopBackground()
    if (!api) return
    let stopped = false
    const receive = (value: DesktopBackgroundState) => {
      if (stopped) return
      const visibilityChanged = lastState?.hidden !== value.hidden
      lastState = value; setState(value)
      if (visibilityChanged) window.dispatchEvent(new Event('studelyx:desktop-visibility'))
    }
    const off = api.onState(receive)
    void api.getState().then(receive).catch(() => undefined)
    return () => { stopped = true; off() }
  }, [])
  return state
}

export function useDesktopCoordinator(language: Language, canSync: boolean, navigate: (path: string) => void, profileId: string, globalLensShortcut: string | null = null) {
  const navigateRef = useRef(navigate)
  useEffect(() => { navigateRef.current = navigate }, [navigate])
  useEffect(() => {
    const api = desktopBackground()
    if (!api) return
    const offAction = api.onAction((action) => {
      if (action.type === 'navigate' && action.path?.startsWith('/')) navigateRef.current(action.path)
      else if (action.type === 'sync') window.dispatchEvent(new Event('studelyx:sync-now'))
    })
    const offTick = api.onTick(() => window.dispatchEvent(new Event('studelyx:background-tick')))
    const offSound=api.onNoticeSound?.(value=>{
      if(value.profileId!==profileId||useAppStore.getState().userId!==profileId)return
      window.dispatchEvent(new CustomEvent('studelyx:sound',{detail:{tone:'notification',force:true,userId:profileId}}))
    })
    return () => {
      offAction(); offTick();offSound?.()
      void api.setContext({ ready: false, canSync: false }).catch(() => undefined)
    }
  }, [profileId])
  useEffect(() => {
    void desktopBackground()?.setContext({ ready: true, canSync, profileId, globalLensShortcut }).catch(() => undefined)
  }, [canSync, profileId, globalLensShortcut])
  useEffect(() => {
    void desktopBackground()?.update({ language }).catch(() => undefined)
  }, [language])
  useEffect(() => {
    const api = desktopBackground()
    if (!api) return
    const update = () => {
      const style = getComputedStyle(document.documentElement)
      const names = { bg: '--bg-elevated', surface: '--surface-2', text: '--text', muted: '--text-2', accent: '--accent', line: '--line-strong' }
      const probe=document.createElement('span');probe.style.display='none';document.body.append(probe)
      const colors=Object.fromEntries(Object.entries(names).map(([key,name])=>{probe.style.color=style.getPropertyValue(name).trim();return [key,getComputedStyle(probe).color]}));probe.remove()
      void api.setTrayTheme({ ...colors, colorScheme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', reducedMotion: String(document.documentElement.dataset.reduceMotion === 'true') }).catch(() => undefined)
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-reduce-motion'] })
    observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] })
    return () => observer.disconnect()
  }, [profileId])
}

export async function sendDesktopNotification(input: { title: string; body: string; key: string; path: string; sound?: boolean }) {
  const api = desktopBackground()
  if (api) {
    const userId = useAppStore.getState().userId
    const [user,settings] = userId ? await Promise.all([db.users.get(userId),db.settings.where('userId').equals(userId).first()]) : [undefined,undefined]
    if (userId !== useAppStore.getState().userId) return { shown: false, reason: 'profile-changed' }
    const ghost = { ...defaultGhostMode, ...user?.ghostMode }
    const hidden = ghost.enabled && ghost.hideNotificationText
    const ru = document.documentElement.lang === 'ru'
    const payload = hidden ? { ...input, title: 'Studelyx', body: ru ? 'Новое уведомление. Открой приложение для просмотра.' : 'Нове сповіщення. Відкрий застосунок для перегляду.' } : input
    return api.notify({ ...payload, sound:input.sound!==false&&settings?.notificationSound!==false, iconData: notificationIcon(hidden ? '/' : input.path) })
  }
  return { shown: false, reason: 'browser' }
}

export function notificationIcon(path: string) {
  const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 64
  const ctx = canvas.getContext('2d'); if (!ctx) return undefined
  const style = getComputedStyle(document.documentElement)
  ctx.fillStyle = style.getPropertyValue('--bg-elevated').trim() || '#172131'
  ctx.beginPath(); ctx.roundRect(0, 0, 64, 64, 15); ctx.fill()
  ctx.strokeStyle = style.getPropertyValue('--accent').trim() || '#729fe1'
  ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.translate(10, 10); ctx.scale(1.83, 1.83)
  const drawing = path.startsWith('/schedule') ? 'M4 5h16v16H4z M8 2v6 M16 2v6 M4 11h16 M8 15h2 M14 15h2' : path.startsWith('/homework') ? 'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z M12 6v16' : path.startsWith('/achievements') ? 'M7 3h10v6a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4 M17 5h4v3a4 4 0 0 1-4 4 M12 14v6 M7 21h10' : path.startsWith('/news') ? 'M3 4h18v16H3z M7 8h4v4H7z M14 8h3 M14 12h3 M7 16h10' : 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4'
  ctx.stroke(new Path2D(drawing)); return canvas.toDataURL('image/png')
}

export async function sendBrowserNotification(input: { userId: string; title: string; body: string; path: string; key: string;silent?:boolean }) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const user = await db.users.get(input.userId)
  if (useAppStore.getState().userId !== input.userId) return
  const ghost = { ...defaultGhostMode, ...user?.ghostMode }
  const hidden = ghost.enabled && ghost.hideNotificationText
  const notice = new Notification(hidden ? 'Studelyx' : input.title, {
    body: hidden ? 'Нове сповіщення / Новое уведомление' : input.body,
    icon: notificationIcon(hidden ? '/' : input.path), tag: input.key,
    silent:input.silent,
  })
  notice.onclick = () => { window.focus(); window.location.hash = '#' + input.path; notice.close() }
  return notice
}
