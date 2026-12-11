import { useEffect } from 'react'
import type { Language } from '../types'
import { useWeatherPreferences } from './weatherPreferences'
import { daypartTransition } from './daypartModel'
import { recordNotificationHistory } from './notificationHistory'
import { desktopNotificationsPaused } from './desktopBackground'
import { useAppStore } from '../store/useAppStore'

export function useDaypartNotifications(userId: string, language: Language) {
  const { daypartNotices } = useWeatherPreferences()
  useEffect(() => {
    if (!daypartNotices) return
    let previous = new Date(), pending = false, disposed = false
    const tick = async () => {
      const now = new Date(), transition = daypartTransition(previous, now)
      previous = now
      if (!transition || pending || disposed || desktopNotificationsPaused() || useAppStore.getState().userId !== userId) return
      const key = `studelyx-dayparts:${userId}`
      pending = true
      try {
        const record = async () => {
        if (disposed || useAppStore.getState().userId !== userId || desktopNotificationsPaused()) return
        const raw: unknown = JSON.parse(localStorage.getItem(key) || '[]')
        const seen = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string').slice(-16) : []
        if (seen.includes(transition.key)) return
        const labels = language === 'ru' ? { morning: 'Настало утро', day: 'Настал день', evening: 'Настал вечер', night: 'Настала ночь' } : language === 'uk' ? { morning: 'Настав ранок', day: 'Настав день', evening: 'Настав вечір', night: 'Настала ніч' } : { morning: 'Morning has begun', day: 'Daytime has begun', evening: 'Evening has begun', night: 'Night has begun' }
        await recordNotificationHistory({ userId, type: 'system', title: labels[transition.part], body: `${now.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })} · ${language === 'ru' ? 'По местному времени устройства' : language === 'uk' ? 'За місцевим часом пристрою' : 'Device local time'}`, sourceKey: `daypart:${transition.key}`, actionPath: '/' })
        localStorage.setItem(key, JSON.stringify([...seen, transition.key].slice(-16)))
        }
        // Serialize tabs on the same device as well as the duplicate timer sources.
        if (navigator.locks) await navigator.locks.request(key, record)
        else await record()
      } catch (error) { console.warn('Daypart notice could not be saved', error) }
      finally { pending = false }
    }
    const timer = window.setInterval(() => void tick(), 15_000)
    window.addEventListener('studelyx:background-tick', tick)
    document.addEventListener('visibilitychange', tick)
    return () => { disposed = true; window.clearInterval(timer); window.removeEventListener('studelyx:background-tick', tick); document.removeEventListener('visibilitychange', tick) }
  }, [userId, language, daypartNotices])
}
