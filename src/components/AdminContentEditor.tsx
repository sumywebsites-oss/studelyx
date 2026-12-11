import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Save, Trash2 } from 'lucide-react'
import { Modal } from './Modal'
import { db } from '../database/db'
import { adminDraftId, persistAdminDraft, type AdminDraftFields } from '../services/adminDrafts'
import { prepareAttachedImage } from '../services/imageAttachments'
import type { AdminContentEntry } from '../services/contentAdmin'

export function AdminContentEditor({ entry, userId, ownerUid, ru, onClose, onSave }: {
  entry: AdminContentEntry | 'new'; userId: string; ownerUid: string; ru: boolean; onClose: () => void;
  onSave: (fields: AdminDraftFields) => Promise<void>;
}) {
  const existing = entry === 'new' ? undefined : entry, entryId = existing?.id ?? 'new'
  const id = adminDraftId(userId, ownerUid, entryId)
  const [fields, setFields] = useState<AdminDraftFields>({ type: existing?.type ?? 'news', status: existing?.status ?? 'draft', version: existing?.version ?? '', title: existing?.title ?? '', description: existing?.description ?? '', changes: existing?.changes.join('\n') ?? '', imageData: existing?.imageData ?? '' })
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState(''), [error, setError] = useState('')
  const dirty = useRef(false), pending = useRef(false), latest = useRef(fields), writes = useRef(Promise.resolve()), imageSequence = useRef(0), alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; imageSequence.current++ } }, [])
  useEffect(() => {
    let active = true
    void db.adminDrafts.get(id).then(draft => {
      if (!active) return
      if (draft) { setFields(draft.fields); latest.current = draft.fields; dirty.current = true; setStatus(ru ? 'Восстановлен локальный черновик' : 'Відновлено локальну чернетку') }
      setReady(true)
    }).catch(reason => { if (active) setError(String(reason)) })
    return () => { active = false }
  }, [id, ru])
  const persist = (next: AdminDraftFields) => {
    writes.current = writes.current.catch(() => {}).then(() => persistAdminDraft(userId, ownerUid, entryId, next))
    void writes.current.then(() => { if (alive.current) setStatus(ru ? 'Черновик сохранён на этом устройстве' : 'Чернетку збережено на цьому пристрої') }).catch(reason => { if (alive.current) setError(String(reason)) })
    return writes.current
  }
  const update = (patch: Partial<AdminDraftFields>) => {
    const next = { ...latest.current, ...patch }; latest.current = next; dirty.current = true; setFields(next); setStatus(ru ? 'Сохранение черновика…' : 'Збереження чернетки…'); void persist(next)
  }
  const ask = () => !dirty.current || confirm(ru ? 'Вы точно хотите выйти из редактора? Написанное останется в локальном черновике.' : 'Ви точно хочете вийти з редактора? Написане залишиться в локальній чернетці.')
  const close = async () => {
    if (pending.current || !ask()) return
    try { if (dirty.current) await persist(latest.current); onClose() } catch { /* Keep the form open on storage failure. */ }
  }
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty.current || pending.current) { event.preventDefault(); event.returnValue = '' } }
    const initialUrl = location.href
    const pop = (event: PopStateEvent) => {
      if (!dirty.current && !pending.current) return
      if (pending.current || !confirm(ru ? 'Выйти? Черновик останется на этом устройстве.' : 'Вийти? Чернетка залишиться на цьому пристрої.')) {
        event.stopImmediatePropagation(); history.replaceState(history.state, '', initialUrl)
      }
    }
    window.addEventListener('beforeunload', warn); window.addEventListener('popstate', pop, true)
    return () => { window.removeEventListener('beforeunload', warn); window.removeEventListener('popstate', pop, true) }
  }, [ru])
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (pending.current) return
    pending.current = true; setBusy(true); setError('')
    try {
      if (!fields.title.trim() || !fields.description.trim()) throw new Error(ru ? 'Укажите название и описание.' : 'Вкажіть назву й опис.')
      await persist(latest.current)
      await onSave(fields)
      await writes.current; await db.adminDrafts.delete(id); dirty.current = false; onClose()
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { pending.current = false; setBusy(false) }
  }
  return <Modal open wide title={existing ? (ru ? 'Редактирование' : 'Редагування') : (ru ? 'Новая запись' : 'Новий запис')} onClose={() => void close()}>
    <form className="form-grid admin-entry-form" onSubmit={event => void submit(event)}>
      <p className="span-2" role="status">{ready ? status || (ru ? 'Черновик сохраняется автоматически только на этом устройстве.' : 'Чернетка зберігається автоматично лише на цьому пристрої.') : (ru ? 'Загрузка черновика…' : 'Завантаження чернетки…')}</p>
      <fieldset className="form-grid span-2" disabled={!ready || busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
        <label><span>Тип</span><select name="type" value={fields.type} onChange={e => update({type:e.target.value as AdminDraftFields['type']})}><option value="update">{ru?'Обновление':'Оновлення'}</option><option value="news">{ru?'Новость приложения':'Новина застосунку'}</option><option value="announcement">{ru?'Важное объявление':'Важливе оголошення'}</option></select></label>
        <label><span>Статус</span><select name="status" value={fields.status} onChange={e => update({status:e.target.value as AdminDraftFields['status']})}><option value="draft">{ru?'Черновик':'Чернетка'}</option><option value="published">{ru?'Опубликовать':'Опублікувати'}</option><option value="hidden">{ru?'Скрыть':'Приховати'}</option></select></label>
        <label><span>{ru?'Версия':'Версія'}</span><input name="version" value={fields.version} maxLength={100} onChange={e => update({version:e.target.value})}/></label>
        <label className="span-2"><span>{ru?'Название':'Назва'}</span><input name="title" required maxLength={300} value={fields.title} onChange={e => update({title:e.target.value})}/></label>
        <label className="span-2"><span>{ru?'Описание':'Опис'}</span><textarea name="description" aria-label={ru?'Описание':'Опис'} required rows={5} maxLength={30000} value={fields.description} onChange={e => update({description:e.target.value})}/></label>
        <label className="span-2"><span>{ru?'Изменения — по одному в строке':'Зміни — по одній у рядку'}</span><textarea name="changes" aria-label={ru?'Изменения — по одному в строке':'Зміни — по одній у рядку'} rows={6} maxLength={30000} value={fields.changes} onChange={e => update({changes:e.target.value})}/></label>
        <label className="span-2 admin-image-input"><span>{ru?'Фото к новости':'Фото до новини'}</span>{fields.imageData && <img src={fields.imageData} alt=""/>}<input type="file" accept="image/*" onChange={event => { const file=event.target.files?.[0]; const request=++imageSequence.current; if(file) { pending.current=true;setBusy(true);void prepareAttachedImage(file).then(imageData => {if(alive.current&&request===imageSequence.current)update({imageData})}).catch(reason=>setError(String(reason))).finally(()=>{pending.current=false;if(alive.current)setBusy(false)})} }}/><button type="button" className="secondary-button" disabled={!fields.imageData} onClick={()=>update({imageData:''})}><Trash2 size={15}/>{ru?'Убрать фото':'Прибрати фото'}</button></label>
      </fieldset>
      {error && <p className="span-2 form-error" role="alert">{error}</p>}
      <div className="form-actions span-2"><button type="button" className="secondary-button" disabled={busy} onClick={()=>void close()}>{ru?'Закрыть · оставить черновик':'Закрити · залишити чернетку'}</button><button className="primary-button" disabled={busy||!ready}><Save size={15}/>{ru?'Сохранить запись':'Зберегти запис'}</button></div>
    </form>
  </Modal>
}
