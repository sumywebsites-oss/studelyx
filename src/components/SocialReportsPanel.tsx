import { useCallback, useEffect, useState } from 'react'
import { Check, Clock3, Flag, Inbox, RefreshCw, X } from 'lucide-react'
import { loadAdminSocialReports, resolveSocialReport, type SocialReport } from '../services/socialBackend'
import { socialUserId } from '../services/ghostMode'

type Status = SocialReport['status']

export function SocialReportsPanel({ ru }: { ru: boolean }) {
  const [status, setStatus] = useState<Status>('open')
  const [reports, setReports] = useState<SocialReport[]>([])
  const [selected, setSelected] = useState<SocialReport | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    setBusy(true); setError('')
    try {
      const rows = await loadAdminSocialReports(status)
      setReports(rows)
      setSelected(current => current ? rows.find(row => row.id === current.id) || null : rows[0] || null)
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }, [status])
  useEffect(() => { void refresh() }, [refresh])
  const decide = async (next: 'reviewing' | 'resolved' | 'dismissed') => {
    if (!selected) return
    setBusy(true); setError('')
    try {
      await resolveSocialReport(selected.id, next)
      await refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); setBusy(false) }
  }
  const tabs: Array<[Status, string]> = [['open', ru ? 'Новые' : 'Нові'], ['reviewing', ru ? 'В работе' : 'У роботі'], ['resolved', ru ? 'Решённые' : 'Вирішені'], ['dismissed', ru ? 'Отклонённые' : 'Відхилені']]
  const kinds: Record<string, string> = { user: ru ? 'Пользователь' : 'Користувач', post: ru ? 'Публикация' : 'Допис', profileComment: ru ? 'Комментарий' : 'Коментар', contentComment: ru ? 'Комментарий новости' : 'Коментар новини', group: ru ? 'Группа' : 'Група', news: ru ? 'Новость группы' : 'Новина групи' }
  return <section className="card moderation-inbox">
    <header><span><Inbox size={21} /></span><div><h2>{ru ? 'Входящие модерации' : 'Вхідні модерації'}</h2><p>{ru ? 'Жалобы на пользователей и социальные материалы. Локальные учебные данные сюда не попадают.' : 'Скарги на користувачів і соціальні матеріали. Локальні навчальні дані сюди не потрапляють.'}</p></div><button type="button" className="icon-button" disabled={busy} onClick={() => void refresh()} title={ru ? 'Обновить' : 'Оновити'}><RefreshCw size={17} /></button></header>
    <div className="moderation-inbox-tabs">{tabs.map(([value, label]) => <button type="button" className={status === value ? 'active' : ''} onClick={() => { setStatus(value); setSelected(null) }} key={value}>{label}</button>)}</div>
    {error && <p className="form-error">{error}</p>}
    <div className="moderation-inbox-layout">
      <div className="moderation-inbox-list">{reports.length ? reports.map(report => <button type="button" className={selected?.id === report.id ? 'active' : ''} onClick={() => setSelected(report)} key={report.id}><Flag size={16} /><span><strong>{kinds[report.targetKind] || report.targetKind}</strong><small>{report.category} · {new Date(report.createdAt).toLocaleString()}</small></span></button>) : <p>{busy ? (ru ? 'Загрузка…' : 'Завантаження…') : (ru ? 'Здесь пока пусто' : 'Тут поки порожньо')}</p>}</div>
      {selected ? <article className="moderation-inbox-message"><header><div><small>{kinds[selected.targetKind] || selected.targetKind}</small><h3>{selected.snapshot?.title || selected.snapshot?.text?.slice(0, 90) || (ru ? 'Жалоба на материал' : 'Скарга на матеріал')}</h3></div><time>{new Date(selected.createdAt).toLocaleString()}</time></header><dl><div><dt>{ru ? 'Отправитель' : 'Відправник'}</dt><dd>{socialUserId(selected.reporterUid)}</dd></div><div><dt>{ru ? 'Цель' : 'Ціль'}</dt><dd>{selected.targetUid ? socialUserId(selected.targetUid) : selected.targetId}</dd></div><div><dt>{ru ? 'Категория' : 'Категорія'}</dt><dd>{selected.category}</dd></div></dl><p className="moderation-report-reason">{selected.reason}</p>{selected.snapshot?.text && <blockquote>{selected.snapshot.text}</blockquote>}<div className="developer-tool-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => void decide('reviewing')}><Clock3 size={15} />{ru ? 'В работу' : 'У роботу'}</button><button type="button" className="primary-button" disabled={busy} onClick={() => void decide('resolved')}><Check size={15} />{ru ? 'Решено' : 'Вирішено'}</button><button type="button" className="secondary-button danger-soft" disabled={busy} onClick={() => void decide('dismissed')}><X size={15} />{ru ? 'Отклонить' : 'Відхилити'}</button></div></article> : <div className="moderation-inbox-empty"><Flag size={28} /><p>{ru ? 'Выберите жалобу слева' : 'Оберіть скаргу ліворуч'}</p></div>}
    </div>
  </section>
}
