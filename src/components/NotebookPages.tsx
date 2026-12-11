import { useState } from 'react'
import { ArrowDown, ArrowUp, Bookmark, Copy, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { changeNotebookPages, normalizePaper, pageMetadata, type NotebookPages, type PageAction } from '../services/notebookPagesModel'
import { paperClass, paperStyle, PaperControls } from './NotebookAppearance'

export function NotebookPageNavigator({ value, selected, onSelect, ru, bookmarks = false }: { value: NotebookPages; selected: number; onSelect: (index: number) => void; ru: boolean; bookmarks?: boolean }) {
  const meta = pageMetadata(value)
  return <nav className="notebook-page-nav" aria-label={ru ? 'Страницы тетради' : 'Сторінки зошита'}>
    {meta.filter(p => !bookmarks || p.bookmarked).map(p => {
      const i = meta.findIndex(m => m.id === p.id)
      return <button type="button" key={p.id} aria-current={i === selected ? 'page' : undefined} onClick={() => onSelect(i)} aria-label={`${ru ? 'Открыть страницу' : 'Відкрити сторінку'} ${i + 1}${p.title ? ' · ' + p.title : ''}`}>
        <span className={`notebook-miniature ${paperClass(p.paper ?? value.paper)}`} style={paperStyle(p.paper ?? value.paper)} aria-hidden="true"><span>{value.pages[i].slice(0, 100)}</span></span>
        <span className="notebook-page-nav-caption"><strong>{p.title || `${ru ? 'Страница' : 'Сторінка'} ${i + 1}`}</strong><small>{i + 1}{p.bookmarked && <Bookmark size={12} fill="currentColor"/>}</small></span>
      </button>
    })}
    {bookmarks && !meta.some(p => p.bookmarked) && <p>{ru ? 'Пока нет закладок.' : 'Поки немає закладок.'}</p>}
  </nav>
}

export function NotebookPageActions({ value, index, onAction, ru, disabled = false }: { value: NotebookPages; index: number; onAction: (action: PageAction) => void; ru: boolean; disabled?: boolean }) {
  const meta = pageMetadata(value), page = meta[index]
  return <div className="notebook-page-actions">
    <button type="button" className="secondary-button" disabled={disabled || value.pages.length >= 500} onClick={() => onAction({ type: 'add', after: Math.min(index, value.pages.length - 1) })}><Plus size={15}/>{ru ? 'Страница' : 'Сторінка'}</button>
    {page && <><button type="button" className="icon-button" disabled={disabled} aria-pressed={page.bookmarked === true} aria-label={ru ? 'Закладка страницы' : 'Закладка сторінки'} onClick={() => onAction({ type: 'edit', id: page.id, meta: { bookmarked: !page.bookmarked } })}><Bookmark size={16} fill={page.bookmarked ? 'currentColor' : 'none'}/></button>
      <details className="notebook-page-more"><summary>{ru ? 'Действия' : 'Дії'}</summary><div>
        <button type="button" disabled={disabled || value.pages.length >= 500} onClick={() => onAction({ type: 'duplicate', id: page.id })}><Copy size={15}/>{ru ? 'Дублировать страницу' : 'Дублювати сторінку'}</button>
        <button type="button" disabled={disabled || index === 0} onClick={() => onAction({ type: 'move', id: page.id, direction: -1 })}><ArrowUp size={15}/>{ru ? 'Переместить выше' : 'Перемістити вище'}</button>
        <button type="button" disabled={disabled || index === meta.length - 1} onClick={() => onAction({ type: 'move', id: page.id, direction: 1 })}><ArrowDown size={15}/>{ru ? 'Переместить ниже' : 'Перемістити нижче'}</button>
        <button type="button" disabled={disabled} onClick={() => onAction({ type: 'delete', id: page.id })}><Trash2 size={15}/>{ru ? 'Удалить страницу' : 'Видалити сторінку'}</button>
      </div></details></>}
    {!!value.deletedPages?.length && <details className="notebook-page-more notebook-restore"><summary><RotateCcw size={14}/>{ru ? 'Удалённые' : 'Видалені'} · {value.deletedPages.length}</summary><div>{value.deletedPages.map(p => <button key={p.meta.id} disabled={disabled || value.pages.length >= 500} type="button" onClick={() => onAction({ type: 'restore', id: p.meta.id })}><RotateCcw size={14}/>{ru ? 'Восстановить' : 'Відновити'} · {p.meta.title || (ru ? 'Страница ' : 'Сторінка ') + (p.index + 1)}</button>)}</div></details>}
  </div>
}

export function NotebookTextEditor({ value, onChange, ru }: { value: NotebookPages; onChange: (patch: NotebookPages) => void; ru: boolean }) {
  const [selected, setSelected] = useState(0), [error, setError] = useState('')
  const meta = pageMetadata(value), index = Math.min(selected, Math.max(0, value.pages.length - 1)), page = meta[index]
  const act = (action: PageAction) => {
    try {
      const next = changeNotebookPages(value, action); onChange(next); setError('')
      if (action.type === 'add' || action.type === 'duplicate') setSelected(Math.min(index + 1, next.pages.length - 1))
      if (action.type === 'move') setSelected(index + action.direction)
      if (action.type === 'restore') setSelected(pageMetadata(next).findIndex(p => p.id === action.id))
    } catch (e) { setError(String(e)) }
  }
  return <section className="notebook-pages-editor"><header><div><strong>{ru ? 'Электронные страницы' : 'Електронні сторінки'}</strong><small>{ru ? 'Текст остаётся на месте при смене бумаги. Удалённые страницы можно восстановить.' : 'Текст залишається на місці після зміни паперу. Видалені сторінки можна відновити.'}</small></div></header>
    <NotebookPageActions value={value} index={index} onAction={act} ru={ru}/>
    {error && <p role="alert">{error}</p>}
    <div className="notebook-editor-pages-layout"><NotebookPageNavigator value={value} selected={index} onSelect={setSelected} ru={ru}/><div className="notebook-page-edit-fields">
      {page ? <><label><span>{ru ? 'Название страницы · необязательно' : 'Назва сторінки · необов’язково'}</span><input maxLength={100} value={page.title} onChange={e => act({ type: 'edit', id: page.id, meta: { title: e.target.value } })}/></label>
        <label><span>{ru ? 'Страница' : 'Сторінка'} {index + 1}</span><textarea className={paperClass(page.paper ?? value.paper)} style={paperStyle(page.paper ?? value.paper)} value={value.pages[index]} rows={10} maxLength={100000} onChange={e => act({ type: 'edit', id: page.id, text: e.target.value })}/></label>
        <details className="notebook-appearance-details"><summary>{ru ? 'Бумага этой страницы' : 'Папір цієї сторінки'}</summary><label className="notebook-inherit"><select aria-label={ru ? 'Оформление страницы' : 'Оформлення сторінки'} value={page.paper ? 'own' : 'default'} onChange={e => act({ type: 'edit', id: page.id, meta: { paper: e.target.value === 'own' ? normalizePaper(value.paper) : undefined } })}><option value="default">{ru ? 'Как у тетради' : 'Як у зошита'}</option><option value="own">{ru ? 'Своя разлиновка' : 'Власне лініювання'}</option></select></label>{page.paper && <PaperControls value={page.paper} ru={ru} onChange={paper => act({ type: 'edit', id: page.id, meta: { paper } })}/>}</details>
      </> : <p>{ru ? 'Добавь первую страницу.' : 'Додай першу сторінку.'}</p>}
    </div></div>
  </section>
}
