import { useLiveQuery } from 'dexie-react-hooks'
import { ArchiveRestore, Download, Globe2, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { recoveryStore } from '../services/recoveryStore'
import { purgeDownloadRecovery, restoreDownloadRecovery } from '../services/nativeDownloads'
import { listSocialTrash, purgeSocialTrash, restoreSocialTrash, type SocialTrashRow } from '../services/socialTrash'
import { RecoveryPoints } from './RecoveryPoints'
import { purgeRecoveryPoints } from '../services/recoveryPoints'

export function ExtendedTrash({ userId, ru }: { userId: string; ru: boolean }) {
  const downloads = useLiveQuery(() => recoveryStore.downloads.where('userId').equals(userId).toArray(), [userId])
  const [social, setSocial] = useState<SocialTrashRow[]>([]), [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  useEffect(() => { void Promise.all([purgeDownloadRecovery(), purgeRecoveryPoints()]).catch(e => setError(String(e))) }, [userId])
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  const refresh = async () => { setSocial(await listSocialTrash()); setLoaded(true) }
  const confirmPurge = () => confirm(ru ? 'Удалить навсегда? Отменить будет невозможно.' : 'Видалити назавжди? Скасувати буде неможливо.')
  return <div className="extended-trash">
    <section className="card"><h2><Download size={20} /> {ru ? 'Загрузки' : 'Завантаження'}</h2>
      <p>{ru ? 'Файл сохраняется в исходном хранилище до окончательной очистки. Удалённый вручную вне Studelyx файл вернуть невозможно. Срок закрепляется при удалении.' : 'Файл зберігається у початковому сховищі до остаточного очищення. Видалений вручну поза Studelyx файл повернути неможливо. Строк закріплюється під час видалення.'}</p>
      {!downloads?.length && <p>{ru ? 'Удалённых загрузок нет.' : 'Видалених завантажень немає.'}</p>}
      {downloads?.map(item => <article className="trash-item" key={item.id}><div className="trash-item-content"><strong>{item.download.title}</strong><p>{new Date(item.deletedAt).toLocaleString()} · {item.days ? `${item.days} ${ru ? 'дней' : 'днів'}` : (ru ? 'До ручной очистки' : 'До ручного очищення')}</p></div><div className="trash-item-actions"><button className="secondary-button" disabled={busy} onClick={() => void run(() => restoreDownloadRecovery(item.id, userId))}><ArchiveRestore size={16} />{ru ? 'Вернуть' : 'Повернути'}</button><button className="icon-button danger-soft" title={ru ? 'Удалить навсегда' : 'Видалити назавжди'} disabled={busy} onClick={() => { if (confirmPurge()) void run(() => purgeDownloadRecovery(item.id, userId)) }}><Trash2 size={16} /></button></div></article>)}
    </section>
    <RecoveryPoints userId={userId} ru={ru} />
    <section className="card"><h2><Globe2 size={20} /> {ru ? 'Сетевая корзина' : 'Мережевий кошик'}</h2>
      <p>{ru ? 'Публикации, комментарии, группы и выход из группы. Требуется интернет и подключённый аккаунт. Права проверяются повторно; возвращение в группу возможно по действующему приглашению, без прежней служебной роли. Срок: 7, 30 или 90 дней; «вручную» для сети означает 30 дней.' : 'Дописи, коментарі, групи й вихід з групи. Потрібен інтернет і підключений акаунт. Права перевіряються повторно; повернення до групи можливе за чинним запрошенням, без попередньої службової ролі. Строк: 7, 30 або 90 днів; «вручну» для мережі означає 30 днів.'}</p>
      <button className="secondary-button" disabled={busy} onClick={() => void run(refresh)}><RefreshCw size={16} />{ru ? 'Загрузить сетевую корзину' : 'Завантажити мережевий кошик'}</button>
      {loaded && !social.length && <p>{ru ? 'Сетевая корзина пуста.' : 'Мережевий кошик порожній.'}</p>}
      {social.map(item => <article className="trash-item" key={item.id}><div className="trash-item-content"><strong>{item.title}</strong><p>{ru ? 'Хранится до: ' : 'Зберігається до: '}{new Date(item.expiresAt).toLocaleString()}</p></div><div className="trash-item-actions"><button className="secondary-button" disabled={busy} onClick={() => void run(async () => { await restoreSocialTrash(item.id); await refresh() })}><ArchiveRestore size={16} />{ru ? 'Вернуть' : 'Повернути'}</button><button className="icon-button danger-soft" title={ru ? 'Удалить навсегда' : 'Видалити назавжди'} disabled={busy} onClick={() => { if (confirmPurge()) void run(async () => { await purgeSocialTrash(item.id); await refresh() }) }}><Trash2 size={16} /></button></div></article>)}
    </section>
    {error && <p role="alert">{error}</p>}
  </div>
}
