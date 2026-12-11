import { useLiveQuery } from 'dexie-react-hooks'
import { Download, NotebookPen, Pencil, Plus, Trash2, X, BookOpen } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { db } from '../database/db'
import type { Language, Notebook } from '../types'
import { saveNotebook, exportNotebook, type NotebookDraft } from '../services/notebooks'
import { moveToTrash } from '../services/trash'
import { NotebookViewer } from './NotebookViewer'
import { NotebookCoverEditor, NotebookCoverPreview, PaperControls } from './NotebookAppearance'
import { NotebookTextEditor } from './NotebookPages'
import { Modal } from './Modal'
import './NotebookSection.css'

function NotebookEditor({ notebook, defaultKind, userId, subjectId, language, onClose, onSaved }: {
  notebook?: Notebook; defaultKind: Notebook['kind']; userId: string; subjectId: string; language: Language;
  onClose: () => void; onSaved: (notebook: Notebook) => void;
}) {
  const ru = language === 'ru'
  const [draft, setDraft] = useState<NotebookDraft>(() => notebook ? { title: notebook.title, kind: notebook.kind, description: notebook.description ?? '', pages: [...notebook.pages], pageMeta: notebook.pageMeta, paper: notebook.paper, cover: notebook.cover, deletedPages: notebook.deletedPages } : { title: '', kind: defaultKind, description: '', pages: defaultKind === 'digital' ? [''] : [] })
  const [files, setFiles] = useState<File[]>([])
  const [retained, setRetained] = useState(notebook?.fileIds ?? [])
  const storedFiles = useLiveQuery(() => db.files.bulkGet(notebook?.fileIds ?? []), [notebook?.id])
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [dirty, setDirty] = useState(false)
  const inFlight = useRef(false)
  const close = () => { if (!inFlight.current && (!dirty || confirm(ru ? 'Закрыть без сохранения изменений?' : 'Закрити без збереження змін?'))) onClose() }
  const change = (patch: Partial<NotebookDraft>) => { setDraft(current => ({ ...current, ...patch })); setDirty(true) }
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    try { const saved = await saveNotebook(userId, subjectId, draft, files, notebook, retained); setDirty(false); onSaved(saved) }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { inFlight.current = false; setBusy(false) }
  }
  return <Modal open wide className="notebook-editor-modal" title={notebook ? (ru ? 'Редактировать тетрадь' : 'Редагувати зошит') : (ru ? 'Новая тетрадь' : 'Новий зошит')} onClose={close}>
    <form className="notebook-editor" onSubmit={event => void submit(event)} aria-busy={busy}>
      <fieldset disabled={busy}>
        <label><span>{ru ? 'Название' : 'Назва'}</span><input value={draft.title} required maxLength={120} onChange={e => change({ title: e.target.value })}/></label>
        <label><span>{ru ? 'Тип тетради' : 'Тип зошита'}</span><select value={draft.kind} onChange={e => change({ kind: e.target.value as Notebook['kind'] })}><option value="digital">{ru ? 'Обычная · электронные страницы' : 'Звичайний · електронні сторінки'}</option><option value="photo">{ru ? 'Обычная · фото страниц' : 'Звичайний · фото сторінок'}</option><option value="printed">{ru ? 'Печатная · PDF или сканы' : 'Друкований · PDF або скани'}</option></select></label>
        <label><span>{ru ? 'Описание' : 'Опис'}</span><textarea rows={2} maxLength={1000} value={draft.description ?? ''} onChange={e => change({ description: e.target.value })}/></label>
        <details className="notebook-appearance-details"><summary>{ru ? 'Обложка и подпись' : 'Обкладинка та підпис'}</summary><NotebookCoverEditor value={draft.cover} title={draft.title} ru={ru} onChange={cover => change({ cover })}/></details>
        <details className="notebook-appearance-details"><summary>{ru ? 'Бумага по умолчанию' : 'Папір за замовчуванням'}</summary><p>{ru ? 'Для электронных страниц без своей разлиновки. Фото и PDF не меняются.' : 'Для електронних сторінок без власного лініювання. Фото та PDF не змінюються.'}</p><PaperControls value={draft.paper} ru={ru} onChange={paper => change({ paper })}/></details>
        <NotebookTextEditor value={draft} onChange={change} ru={ru}/>
        <label className="notebook-file-drop"><span>{draft.kind === 'printed' ? (ru ? 'PDF или фотографии · до 100 МБ на файл' : 'PDF або фотографії · до 100 МБ на файл') : (ru ? 'Фото страниц · PNG, JPEG, WebP, GIF' : 'Фото сторінок · PNG, JPEG, WebP, GIF')}</span><input type="file" multiple accept={draft.kind === 'printed' ? 'application/pdf,image/png,image/jpeg,image/webp,image/gif' : 'image/png,image/jpeg,image/webp,image/gif'} onChange={e => { const selected = Array.from(e.target.files ?? []); setFiles(current => [...current, ...selected]); setDirty(true); e.target.value = '' }}/></label>
        <ul className="notebook-attachments">{retained.map(id => <li key={id}><span>{storedFiles?.find(f => f?.id === id)?.name ?? (ru ? 'Файл недоступен' : 'Файл недоступний')}</span><button type="button" className="icon-button" aria-label={ru ? 'Убрать вложение' : 'Прибрати вкладення'} onClick={() => { setRetained(current => current.filter(value => value !== id)); setDirty(true) }}><X size={15}/></button></li>)}{files.map((file, i) => <li key={i}><span>{file.name}</span><button type="button" className="icon-button" aria-label={ru ? 'Убрать новый файл' : 'Прибрати новий файл'} onClick={() => setFiles(current => current.filter((_, index) => index !== i))}><X size={15}/></button></li>)}</ul>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer><button type="button" className="secondary-button" disabled={busy} onClick={close}>{ru ? 'Отмена' : 'Скасувати'}</button><button className="primary-button" disabled={busy}>{busy ? (ru ? 'Сохранение…' : 'Збереження…') : (ru ? 'Сохранить тетрадь' : 'Зберегти зошит')}</button></footer>
    </form>
  </Modal>
}


export function NotebookSection({ subjectId, userId, language, group, autoOpen = false }: { subjectId: string; userId: string; language: Language; group?: 'regular' | 'printed'; autoOpen?: boolean }) {
  const ru = language === 'ru'
  const [editor, setEditor] = useState<{ notebook?: Notebook }>(), [selectedId, setSelectedId] = useState<string>(), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const operation = useRef(false)
  const notebooks = useLiveQuery(() => db.notebooks.where('[userId+subjectId]').equals([userId, subjectId]).toArray(), [userId, subjectId]) ?? []
  const sorted = notebooks.filter(item => !group || (group === 'printed' ? item.kind === 'printed' : item.kind !== 'printed')).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const selected = sorted.find(item => item.id === selectedId) ?? (autoOpen ? sorted[0] : undefined)
  const run = async (action: () => Promise<unknown>) => {
    if (operation.current) return
    operation.current = true; setBusy(true); setError('')
    try { await action() } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } finally { operation.current = false; setBusy(false) }
  }
  return <section className="card notebook-section"><header><div><h2><NotebookPen size={18}/>{group === 'printed' ? (ru ? 'Печатные тетради' : 'Друковані зошити') : (ru ? 'Тетради' : 'Зошити')}</h2><p>{ru ? 'Текст, фото и PDF открываются здесь. Копия со всеми файлами — в одном ZIP.' : 'Текст, фото й PDF відкриваються тут. Копія з усіма файлами — в одному ZIP.'}</p></div><button className="primary-button" onClick={() => setEditor({})}><Plus size={16}/>{ru ? 'Добавить тетрадь' : 'Додати зошит'}</button></header>
    {error && <p role="alert" className="form-error">{error}</p>}
    {sorted.length ? <div className="notebook-grid">{sorted.map(notebook => <article key={notebook.id} className={selected?.id === notebook.id ? 'is-selected' : ''}><NotebookCoverPreview cover={notebook.cover} title={notebook.title} small/><div className="notebook-card-main"><h3>{notebook.title}</h3><p>{notebook.description || notebook.pages.length + (ru ? ' текстовых стр. · ' : ' текстових стор. · ') + notebook.fileIds.length + (ru ? ' файлов' : ' файлів')}</p><small>{notebook.kind === 'printed' ? (ru ? 'Печатная' : 'Друкований') : (ru ? 'Обычная' : 'Звичайний')}</small></div><div className="notebook-card-actions"><button className="secondary-button" onClick={() => setSelectedId(notebook.id)}><BookOpen size={15}/>{ru ? 'Открыть' : 'Відкрити'}</button><button className="icon-button" disabled={busy} onClick={() => void run(() => exportNotebook(notebook))} aria-label={ru ? 'Скачать копию тетради' : 'Завантажити копію зошита'}><Download size={15}/></button><button className="icon-button" onClick={() => setEditor({ notebook })} aria-label={ru ? 'Редактировать тетрадь' : 'Редагувати зошит'}><Pencil size={15}/></button><button className="icon-button danger-soft" disabled={busy} onClick={() => { if (confirm(ru ? 'Переместить тетрадь в корзину?' : 'Перемістити зошит до кошика?')) void run(() => moveToTrash(userId, 'notebooks', [notebook.id], notebook.title, language)) }} aria-label={ru ? 'Удалить тетрадь' : 'Видалити зошит'}><Trash2 size={15}/></button></div></article>)}</div> : <div className="notebook-empty"><NotebookPen size={27}/><p>{ru ? 'Добавь первую тетрадь. Она также появится рядом с учебниками этого предмета.' : 'Додай перший зошит. Він також з’явиться поруч із підручниками цього предмета.'}</p></div>}
    {selected && <NotebookViewer key={selected.id} notebook={selected} language={language}/>}
    {editor && <NotebookEditor notebook={editor.notebook} defaultKind={group === 'printed' ? 'printed' : 'digital'} userId={userId} subjectId={subjectId} language={language} onClose={() => setEditor(undefined)} onSaved={saved => { setSelectedId(saved.id); setEditor(undefined) }}/>}
  </section>
}
