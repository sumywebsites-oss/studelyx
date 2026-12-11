import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import type { Language } from '../types'

export class PageErrorBoundary extends Component<{ children: ReactNode; language: Language }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Studelyx page render failed', error, info)
  }

  render() {
    if (!this.state.failed) return this.props.children
    const ru = this.props.language === 'ru'
    return <section className="page-error card"><AlertTriangle size={32} /><h1>{ru ? 'Не удалось открыть раздел' : 'Не вдалося відкрити розділ'}</h1><p>{ru ? 'Данные не потеряны. Перезапустите экран и попробуйте снова.' : 'Дані не втрачено. Перезапустіть екран і спробуйте знову.'}</p><button className="primary-button" onClick={() => window.location.reload()}><RotateCcw size={16} />{ru ? 'Перезапустить' : 'Перезапустити'}</button></section>
  }
}
