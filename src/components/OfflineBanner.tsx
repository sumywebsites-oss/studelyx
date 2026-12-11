import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from '../i18n'

export function OfflineBanner() {
  const { t } = useTranslation()
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])
  if (online) return null
  return <div className="offline-banner"><WifiOff size={15} /><strong>{t('offline.label')}</strong><span>{t('offline.ready')}</span></div>
}
