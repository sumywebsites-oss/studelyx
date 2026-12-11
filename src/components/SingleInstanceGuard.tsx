import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ShieldAlert, ExternalLink, XCircle } from 'lucide-react'
import { useTranslation } from '../i18n'

const CHANNEL_NAME = 'studyflow-single-instance-lock'

interface SingleInstanceGuardProps {
  children: ReactNode
}

export function SingleInstanceGuard({ children }: SingleInstanceGuardProps) {
  const { language } = useTranslation()
  const ru = language === 'ru'
  const [isDuplicate, setIsDuplicate] = useState(false)
  const [isClaimedByOther, setIsClaimedByOther] = useState(false)
  const instanceId = useRef(Math.random().toString(36).slice(2))

  useEffect(() => {
    // Windows/Electron already owns a real OS-level single-instance lock.
    // A BroadcastChannel guard inside the PDF iframe treated it as a second app.
    if (window.studyFlowDesktop?.isDesktop) return
    if (typeof BroadcastChannel === 'undefined') return

    const channel = new BroadcastChannel(CHANNEL_NAME)

    channel.onmessage = (event) => {
      const data = event.data
      if (!data || typeof data !== 'object') return

      if (data.type === 'PING_INSTANCE' && data.senderId !== instanceId.current) {
        channel.postMessage({ type: 'PONG_INSTANCE', senderId: instanceId.current })
      } else if (data.type === 'CLAIM_INSTANCE' && data.senderId !== instanceId.current) {
        setIsClaimedByOther(true)
      }
    }

    const pongListener = (event: MessageEvent) => {
      if (event.data?.type === 'PONG_INSTANCE' && event.data.senderId !== instanceId.current) {
        setIsDuplicate(true)
      }
    }

    channel.addEventListener('message', pongListener)
    channel.postMessage({ type: 'PING_INSTANCE', senderId: instanceId.current })

    return () => {
      channel.removeEventListener('message', pongListener)
      channel.close()
    }
  }, [])

  const claimSession = () => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL_NAME)
      // The temporary channel also delivers to this window's listening channel.
      // Keep our identity, otherwise we block ourselves as "claimed by another window".
      channel.postMessage({ type: 'CLAIM_INSTANCE', senderId: instanceId.current })
      channel.close()
    }
    setIsDuplicate(false)
    setIsClaimedByOther(false)
  }

  const closeDuplicateTab = () => {
    window.close()
    window.setTimeout(() => {
      if (window.history.length > 1) window.history.back()
      else window.location.assign(`${window.location.origin}${window.location.pathname}`)
    }, 80)
  }

  if (isClaimedByOther) {
    return (
      <div className="single-instance-overlay">
        <div className="single-instance-card">
          <div className="instance-icon warning"><ShieldAlert size={36} /></div>
          <h2>{ru ? 'Сеанс перенесён в другое окно' : 'Сеанс перенесено в інше вікно'}</h2>
          <p>{ru ? 'Вы открыли Studelyx в другой вкладке или окне.' : 'Ви відкрили Studelyx в іншій вкладці або вікні.'}</p>
          <div className="instance-actions">
            <button className="primary-button" onClick={claimSession}>
              <ExternalLink size={16} />
              {ru ? 'Вернуть сеанс сюда' : 'Повернути сеанс сюди'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (isDuplicate) {
    return (
      <div className="single-instance-overlay">
        <div className="single-instance-card">
          <div className="instance-icon"><ShieldAlert size={36} /></div>
          <h2>{ru ? 'Studelyx уже открыт' : 'Studelyx вже відкрито'}</h2>
          <p>
            {ru
              ? 'Приложение уже запущено в другой вкладке или окне. Запустите его там или перенесите сеанс сюда.'
              : 'Додаток вже запущено в іншій вкладці або вікні. Запустіть його там або перенесіть сеанс сюди.'}
          </p>
          <div className="instance-actions">
            <button className="primary-button" onClick={claimSession}>
              <ExternalLink size={16} />
              {ru ? 'Использовать в этом окне' : 'Використовувати в цьому вікні'}
            </button>
            <button className="secondary-button" onClick={closeDuplicateTab}>
              <XCircle size={16} />
              {ru ? 'Закрыть эту вкладку' : 'Закрити цю вкладку'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
