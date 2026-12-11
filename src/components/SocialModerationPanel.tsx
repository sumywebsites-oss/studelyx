import { useState, type FormEvent } from 'react'
import { Ban, Clipboard, History, Search, ShieldCheck, TriangleAlert } from 'lucide-react'
import { socialCall, type ModerationCase } from '../services/socialBackend'
import { socialUserId } from '../services/ghostMode'
import { Modal } from './Modal'
import './SocialPrivacy.css'

export function SocialModerationPanel({ ru, request = socialCall }: { ru: boolean; request?: typeof socialCall }) {
  const [target, setTarget] = useState(''), [record, setRecord] = useState<ModerationCase | null>(null)
  const [kind, setKind] = useState('warning'), [days, setDays] = useState('7'), [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [confirm, setConfirm] = useState(false)
  const labels: Record<string, string> = ru
    ? { warning: 'Предупреждение', posting: 'Запрет публикаций и комментариев', social: 'Блокировка социальных действий', profile: 'Скрытие публичного профиля', revoke: 'Снять ограничения', 'social-published': 'Социальная публикация', 'social-removed': 'Социальная публикация удалена' }
    : { warning: 'Попередження', posting: 'Заборона публікацій та коментарів', social: 'Блокування соціальних дій', profile: 'Приховування публічного профілю', revoke: 'Зняти обмеження', 'social-published': 'Соціальна публікація', 'social-removed': 'Соціальну публікацію видалено' }
  async function load(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setRecord(null)
    try { setRecord(await request<ModerationCase>('adminCase', { target: target.trim() })) }
    catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    finally { setBusy(false) }
  }
  async function apply() {
    if (!record) return
    setBusy(true); setError('')
    try { setRecord(await request<ModerationCase>('moderate', { target: record.uid, kind, days: Number(days), reason })); setConfirm(false); setReason('') }
    catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    finally { setBusy(false) }
  }
  return <section className="card social-moderation">
    <header><ShieldCheck size={24} /><div><h2>{ru ? 'Модерация сообщества' : 'Модерація спільноти'}</h2><p>{ru ? 'Только социальные публикации. Нет доступа к учебным файлам, заметкам, оценкам или облачным резервным копиям.' : 'Лише соціальні публікації. Немає доступу до навчальних файлів, нотаток, оцінок чи хмарних резервних копій.'}</p></div></header>
    <form className="moderation-search" onSubmit={load}><input aria-label="ID / @username" value={target} onChange={e => setTarget(e.target.value)} placeholder="ST-ID / @username" required /><button className="secondary-button" disabled={busy}><Search size={16} />{ru ? 'Найти' : 'Знайти'}</button></form>
    {error && <p role="alert">{error}</p>}
    {record && <>
      <div className="moderation-identity"><strong>{record.displayName}{record.username ? ` · @${record.username}` : ` · ${ru ? 'без @имени' : 'без @імені'}`}</strong><button type="button" className="social-user-id" onClick={() => void navigator.clipboard.writeText(socialUserId(record.uid)).catch(() => setError(ru ? 'Не удалось скопировать' : 'Не вдалося скопіювати'))}><Clipboard size={14} />{socialUserId(record.uid)}</button></div>
      <div className="moderation-restrictions">{record.restrictions.length ? record.restrictions.map(item => <p key={item.kind}><Ban size={16} />{labels[item.kind]} · {new Date(item.until).toLocaleString()}<br />{item.reason}</p>) : <p>{ru ? 'Активных ограничений нет' : 'Активних обмежень немає'}</p>}</div>
      <form className="moderation-action" onSubmit={e => { e.preventDefault(); setConfirm(true) }}>
        <label>{ru ? 'Действие' : 'Дія'}<select value={kind} onChange={e => setKind(e.target.value)}>{['warning', 'posting', 'social', 'profile', 'revoke'].map(key => <option key={key} value={key}>{labels[key]}</option>)}</select></label>
        <label>{ru ? 'Срок' : 'Термін'}<select disabled={['warning', 'revoke'].includes(kind)} value={days} onChange={e => setDays(e.target.value)}>{[1, 7, 30, 3650].map(n => <option key={n} value={n}>{n === 3650 ? (ru ? '10 лет (длительная)' : '10 років (тривале)') : `${n} ${ru ? 'дн.' : 'дн.'}`}</option>)}</select></label>
        <label className="span-2">{ru ? 'Причина — видна пользователю' : 'Причина — видима користувачу'}<textarea required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} rows={3} /></label>
        <button className="secondary-button danger-soft" disabled={busy || reason.trim().length < 5}><TriangleAlert size={16} />{ru ? 'Проверить действие' : 'Перевірити дію'}</button>
      </form>
      <h3><History size={18} />{ru ? 'Последние социальные события и решения' : 'Останні соціальні події та рішення'}</h3>
      <p>{ru ? 'До 50 публикаций и 50 решений. История начинается после включения журнала. Личные чаты не записываются. Автор публикации — не обязательно тот, кто её удалил.' : 'До 50 публікацій і 50 рішень. Історія починається після ввімкнення журналу. Особисті чати не записуються. Автор публікації — не обов’язково той, хто її видалив.'}</p>
      <ol className="social-audit">{record.events.map(item => <li key={item.id}><header><strong>{labels[item.kind] ?? item.kind}</strong><time>{new Date(item.createdAt).toLocaleString()}</time></header><p>{item.reason || item.text || '—'}</p><small>{item.path || `${ru ? 'Модератор' : 'Модератор'}: ${socialUserId(item.actorUid)}`}</small></li>)}</ol>
      {!record.events.length && <p>{ru ? 'Событий пока нет' : 'Подій поки немає'}</p>}
    </>}
    {confirm && record && <Modal open title={ru ? 'Подтвердить решение' : 'Підтвердити рішення'} onClose={() => !busy && setConfirm(false)}><div className="moderation-confirm"><p><strong>{labels[kind]}</strong> · {record.username ? `@${record.username}` : socialUserId(record.uid)}</p><p>{reason}</p><p>{ru ? 'Учебные данные останутся доступны владельцу. Решение попадёт в журнал и будет видно пользователю.' : 'Навчальні дані залишаться доступні власнику. Рішення потрапить до журналу й буде видиме користувачу.'}</p><div className="form-actions"><button className="secondary-button" disabled={busy} onClick={() => setConfirm(false)}>{ru ? 'Отмена' : 'Скасувати'}</button><button className="secondary-button danger-soft" disabled={busy} onClick={() => void apply()}>{ru ? 'Подтвердить' : 'Підтвердити'}</button></div></div></Modal>}
  </section>
}
