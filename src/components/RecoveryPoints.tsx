import { useLiveQuery } from 'dexie-react-hooks'
import { ArchiveRestore, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { recoveryStore } from '../services/recoveryStore'
import { restoreRecoveryPoint } from '../services/recoveryPoints'

export function RecoveryPoints({ userId, ru }: { userId: string; ru: boolean }) {
  const rows = useLiveQuery(() => recoveryStore.points.where('userId').equals(userId).reverse().toArray(), [userId])
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  async function restore(id: string) {
    setBusy(true); setError('')
    try { await restoreRecoveryPoint(id, userId) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <section className="card"><h2><Save size={20} /> {ru ? 'Точки восстановления' : 'Точки відновлення'}</h2><p>{ru ? 'Учебные данные перед заменой из облака или резервной копии. Восстановление не перезаписывает новые записи и не возвращает пароли, ключи, права или аккаунты. После полного сброса сначала нужен резервный файл профиля.' : 'Навчальні дані перед заміною з хмари або резервної копії. Відновлення не перезаписує нові записи й не повертає паролі, ключі, права чи акаунти. Після повного скидання спочатку потрібен резервний файл профілю.'}</p>
    {!rows?.length && <p>{ru ? 'Точек пока нет.' : 'Точок поки немає.'}</p>}
    {rows?.map(row => <article className="trash-item" key={row.id}><div className="trash-item-content"><strong>{row.title}</strong><p>{new Date(row.createdAt).toLocaleString()} · {row.days ? `${row.days} ${ru ? 'дней' : 'днів'}` : (ru ? 'До ручной очистки' : 'До ручного очищення')}</p></div><div className="trash-item-actions"><button className="secondary-button" disabled={busy} onClick={() => void restore(row.id)}><ArchiveRestore size={16} />{ru ? 'Восстановить' : 'Відновити'}</button><button className="icon-button danger-soft" title={ru ? 'Удалить навсегда' : 'Видалити назавжди'} disabled={busy} onClick={() => { if (confirm(ru ? 'Удалить точку навсегда?' : 'Видалити точку назавжди?')) void recoveryStore.points.delete(row.id) }}><Trash2 size={16} /></button></div></article>)}
    {error && <p role="alert">{error}</p>}
  </section>
}
