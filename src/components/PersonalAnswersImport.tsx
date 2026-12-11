import { useRef, useState } from 'react'
import { Modal } from './Modal'
import type { Book, Language, Subject } from '../types'
import { subjectName } from '../i18n'
import type { ParsedAnswers } from '../services/personalAnswersModel'
import { importPersonalAnswers } from '../services/personalAnswers'

export function PersonalAnswersImport({userId, parsed, subjects, books, language, onClose, onImported}: {userId: string; parsed: ParsedAnswers; subjects: Subject[]; books: Book[]; language: Language; onClose: () => void; onImported: (result: Awaited<ReturnType<typeof importPersonalAnswers>>) => void}) {
  const ru = language === 'ru', text = (a: string, b: string) => ru ? a : b
  const [subjectMap, setSubjectMap] = useState<Record<string, string>>(() => Object.fromEntries(parsed.subjects.map(source => {
    const matches = subjects.filter(s => parsed.legacy ? s.id === source.id : s.nameUk === source.nameUk && s.nameRu === source.nameRu)
    return [source.id, matches.length === 1 ? matches[0].id : '']
  })))
  const [bookMap, setBookMap] = useState<Record<string, string>>(() => Object.fromEntries(parsed.books.map(source => {
    // A legacy ID alone does not prove which edition was meant in another profile.
    const matches = parsed.legacy ? [] : books.filter(b => b.subjectId === subjectMap[source.subjectId] && b.titleUk === source.titleUk && b.titleRu === source.titleRu && b.author === source.author && b.year === source.year && b.grade === source.grade)
    return [source.id, matches.length === 1 ? matches[0].id : '']
  })))
  const [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), pending = useRef(false)
  const unbound = parsed.answers.filter(a => a.bookId && !bookMap[a.bookId]).length
  const ready = parsed.subjects.every(s => subjectMap[s.id])
  const submit = async () => {if (pending.current || !confirmed || !ready) return;pending.current = true;setBusy(true);setError('');try {onImported(await importPersonalAnswers(userId, parsed, subjectMap, bookMap))} catch (reason) {setError(reason instanceof Error ? reason.message : String(reason))} finally {pending.current = false;setBusy(false)}}
  return <Modal open wide title={text('Импорт моих ответов', 'Імпорт моїх відповідей')} onClose={() => !pending.current && onClose()} className="personal-answer-import">
    <p>{text('В файле', 'У файлі')}: <strong>{parsed.answers.length}</strong>. {text('Ответы добавятся в текущий профиль. Существующие записи не заменяются; точные дубли пропускаются.', 'Відповіді додадуться до поточного профілю. Наявні записи не замінюються; точні дублікати пропускаються.')}</p>
    {parsed.legacy && <p className="personal-answer-hint">{text('Это старый экспорт. Проверьте предметы и вручную выберите учебники, если они нужны.', 'Це старий експорт. Перевірте предмети й вручну оберіть підручники, якщо вони потрібні.')}</p>}
    <fieldset disabled={busy}><h3>{text('Соответствие предметов', 'Відповідність предметів')}</h3><div className="personal-answer-fields">{parsed.subjects.map(source => <label key={source.id}>{ru ? source.nameRu : source.nameUk}<select aria-label={`${text('Предмет для', 'Предмет для')} ${ru ? source.nameRu : source.nameUk}`} value={subjectMap[source.id] || ''} onChange={e => {setSubjectMap({...subjectMap, [source.id]: e.target.value});setBookMap(current => Object.fromEntries(Object.entries(current).filter(([key]) => parsed.books.find(b => b.id === key)?.subjectId !== source.id)));setConfirmed(false)}}><option value="">{text('Выберите предмет', 'Оберіть предмет')}</option>{subjects.map(s => <option value={s.id} key={s.id}>{subjectName(s, language)}</option>)}</select></label>)}</div>
    {parsed.books.length > 0 && <><h3>{text('Связи с учебниками', 'Зв’язки з підручниками')}</h3>{parsed.books.map(source => <label key={source.id}>{ru ? source.titleRu : source.titleUk}{source.year ? ` · ${source.year}` : ''}<select aria-label={`${text('Учебник для', 'Підручник для')} ${ru ? source.titleRu : source.titleUk}`} value={bookMap[source.id] || ''} onChange={e => {setBookMap({...bookMap, [source.id]: e.target.value});setConfirmed(false)}}><option value="">{text('Импортировать без привязки к учебнику', 'Імпортувати без прив’язки до підручника')}</option>{books.filter(b => b.subjectId === subjectMap[source.subjectId]).map(b => <option key={b.id} value={b.id}>{ru ? b.titleRu : b.titleUk} · {b.author} · {b.year || '—'}</option>)}</select></label>)}</>}
    {unbound > 0 && <p role="status" className="personal-answer-hint">{text('Без связи с учебником будут добавлены', 'Без зв’язку з підручником буде додано')}: {unbound}. {text('Текст и страницы сохранятся.', 'Текст і сторінки збережуться.')}</p>}
    <label className="personal-answer-confirm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>{text('Я проверил предметы и связи с учебниками', 'Я перевірив предмети та зв’язки з підручниками')}</label>
    </fieldset>{error && <p role="alert" className="form-error">{error}</p>}<footer><button className="secondary-button" type="button" disabled={busy} onClick={onClose}>{text('Отмена', 'Скасувати')}</button><button className="primary-button" type="button" disabled={!ready || !confirmed || busy} onClick={() => void submit()}>{busy ? text('Импорт…', 'Імпорт…') : text('Добавить ответы', 'Додати відповіді')}</button></footer>
  </Modal>
}
