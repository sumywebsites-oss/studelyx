import { useEffect, useState } from 'react'
import { ArrowRight, MoonStar, Sun, Sunrise, Sunset } from 'lucide-react'
import { useTranslation } from '../i18n'
import { InterfaceAudio } from '../services/interfaceAudio'
import { dashboardGreetingKey } from '../services/seasons'
import type { User, UserSettings } from '../types'
import './ProfileWelcome.css'

// A new window starts a new welcome. Page changes and unlocking the same profile do not.
const greeted = new Set<string>()
const symbols = {
  'home.goodMorning': Sunrise, 'home.goodDay': Sun,
  'home.goodEvening': Sunset, 'home.goodNight': MoonStar,
}
const skip = {ru:'Пропустить', uk:'Пропустити', en:'Skip', de:'Überspringen', es:'Omitir'}

export function ProfileWelcome({user, settings, background}: {
  user: User
  settings: UserSettings
  background: boolean
}) {
  const {t, language} = useTranslation()
  const [visible, setVisible] = useState(() => !greeted.has(user.id) && !background && !document.hidden)
  const [greeting] = useState(() => dashboardGreetingKey(new Date()))
  const Symbol = symbols[greeting]
  const {interfaceSounds, interfaceSoundVolume, interfaceSoundSet, reducedMotion} = settings

  useEffect(() => {
    greeted.add(user.id)
    if (!visible) return
    const dismiss = () => setVisible(false)
    if (background || document.hidden) { dismiss(); return }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = window.setTimeout(dismiss, reducedMotion || motion.matches ? 950 : 1700)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
      dismiss()
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('visibilitychange', dismiss)
    window.addEventListener('hashchange', dismiss)
    motion.addEventListener('change', dismiss)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('visibilitychange', dismiss)
      window.removeEventListener('hashchange', dismiss)
      motion.removeEventListener('change', dismiss)
    }
  }, [user.id, visible, background, reducedMotion])

  useEffect(() => {
    if (!visible || background || document.hidden || interfaceSounds === false || interfaceSoundVolume === 0) return
    const audio = new InterfaceAudio(user.id)
    const timer = window.setTimeout(() => {
      if (!document.hidden) void audio.play('welcome', interfaceSoundVolume ?? 28, interfaceSoundSet).catch(() => {})
    }, 110)
    return () => {
      window.clearTimeout(timer)
      audio.dispose()
    }
  }, [visible, background, user.id, interfaceSounds, interfaceSoundVolume, interfaceSoundSet])

  if (!visible || background) return null
  return <div className="profile-welcome" data-period={greeting.split('.')[1]} data-reduced={reducedMotion || undefined}
    data-sound-click="off" data-sound-hover="off" onClick={() => setVisible(false)}>
    <span className="welcome-disc" aria-hidden="true"/>
    <div className="welcome-message" role="status">
      <Symbol className="welcome-symbol" aria-hidden="true" size={34} strokeWidth={1.6}/>
      <p>{t(greeting)}{user.name.trim() && <>, <strong>{user.name}</strong></>}</p>
    </div>
    <button className="welcome-skip" type="button">{skip[language]} <ArrowRight size={14} aria-hidden="true"/></button>
  </div>
}
