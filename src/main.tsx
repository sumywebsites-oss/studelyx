import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/roboto'
import '@fontsource-variable/montserrat'
import './index.css'
import './components/IconMotion.css'
import './components/ThemedProgress.css'
import App from './App.tsx'
import {restoreStartupAppearance} from './services/startupAppearance'
import { HOSTED_WEB } from './services/hostedWeb'
import { useAppStore } from './store/useAppStore'

// The website locale seeds new web profiles; existing profile choices stay intact.
if (HOSTED_WEB && !localStorage.getItem('study8-app')) {
  const language = new URLSearchParams(window.location.search).get('lang')
  if (language === 'uk' || language === 'ru' || language === 'en') void useAppStore.getState().setLanguage(language)
}

restoreStartupAppearance()

// Development builds must never be controlled by a stale production PWA cache.
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((registrations) =>
    Promise.all(registrations.map((registration) => registration.unregister())),
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
