import { useState } from 'react'
import { FolderPlus, Pencil, Trash2 } from 'lucide-react'
import { Modal } from './Modal'
import type { AnswerFolder } from '../services/libraryOrganizationModel'
import { changeAnswerFolders } from '../services/libraryOrganization'
import './AnswerFolders.css'

export function AnswerFolders({ userId, ru, folders, answerIds, value, onSelect }: { userId: string; ru: boolean; folders: AnswerFolder[]; answerIds: string[]; value: string; onSelect: (id: string) => void }) {
  const t = (r: string, u: string) => ru ? r : u
  const [editing, setEditing] = useState<AnswerFolder | 'new' | null>(null), [name, setName] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const selected = folders.find(f => f.id === value), unfiled = answerIds.filter(id => !folders.some(f => f.answerIds.includes(id))).length
  const run = async (fn: () => Promise<void>) => { if (busy) return; setBusy(true); setError(''); try { await fn() } catch (e) { setError(String(e instanceof Error ? e.message : e)) } finally { setBusy(false) } }
  return <section className="answer-folders" aria-label={t('Папки ответов', 'Теки відповідей')}>
    <div className="answer-folder-controls"><label>{t('Папка', 'Тека')}<select aria-label={t('Папка ответов', 'Тека відповідей')} value={value} onChange={e => onSelect(e.target.value)}><option value="all">{t('Все ответы', 'Усі відповіді')} · {answerIds.length}</option><option value="none">{t('Без папки', 'Без теки')} · {unfiled}</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name} · {f.answerIds.filter(id => answerIds.includes(id)).length}</option>)}</select></label>
      <button className="secondary-button" disabled={busy || folders.length >= 50} onClick={() => { setName(''); setError(''); setEditing('new') }}><FolderPlus size={16}/>{t('Создать папку', 'Створити теку')}</button>
      {selected && <><button className="icon-button" disabled={busy} aria-label={t('Переименовать папку', 'Перейменувати теку')} onClick={() => { setEditing(selected); setName(selected.name); setError('') }}><Pencil size={16}/></button><button className="icon-button" disabled={busy} aria-label={t('Удалить папку', 'Видалити теку')} onClick={() => { if (confirm(t('Удалить только папку? Ответы останутся в «Без папки».', 'Видалити лише теку? Відповіді залишаться в «Без теки».'))) void run(async () => { await changeAnswerFolders(userId, items => items.filter(f => f.id !== selected.id)); onSelect('all') }) }}><Trash2 size={16}/></button></>}
    </div><small>{t('Свои папки для любых предметов. Переместить ответ можно в его карточке. Папки входят в полную резервную копию, но не в JSON ответов.', 'Власні теки для будь-яких предметів. Перемістити відповідь можна в її картці. Теки входять до повної резервної копії, але не до JSON відповідей.')}</small>
    {error && !editing && <p role="alert">{error}</p>}
    <Modal open={!!editing} title={editing === 'new' ? t('Создать папку', 'Створити теку') : t('Переименовать папку', 'Перейменувати теку')} onClose={() => !busy && setEditing(null)}><form className="answer-folder-form" onSubmit={e => { e.preventDefault(); void run(async () => { const id = editing === 'new' ? crypto.randomUUID() : editing!.id; await changeAnswerFolders(userId, items => editing === 'new' ? [...items, { id, name, answerIds: [] }] : items.map(f => f.id === id ? { ...f, name } : f)); setEditing(null); onSelect(id) }) }}><label>{t('Название папки', 'Назва теки')}<input autoFocus required maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label>{error && <p role="alert">{error}</p>}<button className="primary-button" disabled={busy || !name.trim()}>{t('Сохранить', 'Зберегти')}</button></form></Modal>
  </section>
}
