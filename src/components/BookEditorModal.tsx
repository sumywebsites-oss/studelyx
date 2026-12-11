import { BookOpen, FileText, Globe2, Info, Save, Trash2, Upload, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from "../database/db";
import { subjectName } from "../i18n";
import type { Book, Language, Subject } from "../types";
import { FormColorPicker } from "./FormColorPicker";
import { Modal } from "./Modal";
import { bookCoverSource, createPdfCoverImage } from '../services/bookCovers';
import { useAppStore } from '../store/useAppStore';
import { BookCover } from './BookCover';
import './BookEditorModal.css';

type BookEditorProps = {
  book: Book | null;
  subjects: Subject[];
  language: Language;
  onClose: () => void;
  onDelete: (book: Book) => Promise<void> | void;
};
type EditorSection = 'main' | 'source' | 'details';

export function BookEditorModal(props: BookEditorProps) {
  // A fresh form per opening/book: cancelled drafts and selected files cannot leak.
  return props.book ? <BookEditorDialog {...props} book={props.book} key={props.book.id}/> : null;
}

function BookEditorDialog({
  book,
  subjects,
  language,
  onClose,
  onDelete,
}: Omit<BookEditorProps, 'book'> & {book: Book}) {
  const ru = language === "ru";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [section, setSection] = useState<EditorSection>('main');
  const [selectedFile, setSelectedFile] = useState<File>();
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const file = useLiveQuery(async () => {
    const stored = book.fileId ? await db.files.get(book.fileId) : undefined;
    return stored?.userId === book.userId ? {name: stored.name, size: stored.size} : null;
  }, [book.fileId, book.userId]);
  const bundled = book.sourceType === 'bundled' || book.sourceUrl?.startsWith('/textbooks/');
  const sections = [
    {key: 'main', label: ru ? 'Основное' : 'Основне', icon: BookOpen},
    {key: 'source', label: ru ? 'PDF и ссылка' : 'PDF і джерело', icon: FileText},
    {key: 'details', label: ru ? 'Подробнее' : 'Подробиці', icon: Info},
  ] as const;
  const selectSection = (next: EditorSection) => { setSection(next); scroller.current?.scrollTo({top: 0}); };
  const fileSize = (size: number) => new Intl.NumberFormat(ru ? 'ru' : 'uk', {maximumFractionDigits: 1}).format(size / (size < 1048576 ? 1024 : 1048576)) + (size < 1048576 ? ' КБ' : ' МБ');
  const inFlight = useRef(false);
  const close = () => { if (!inFlight.current) onClose(); };
  const run = async (operation: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError('');
    try { await operation(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { inFlight.current = false; setBusy(false); }
  };
  return (
    <Modal open onClose={close} title={ru ? "Редактировать учебник" : "Редагувати підручник"} wide className="book-editor-dialog">
        <form className="book-editor-form" aria-busy={busy} noValidate onSubmit={(event) => {
          event.preventDefault();
          if (inFlight.current) return;
          // Inactive panels stay mounted to preserve drafts. Reveal the first
          // invalid field before asking the browser to focus/validate it.
          const invalid = [...event.currentTarget.elements].find((element): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
            (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) && element.willValidate && !element.validity.valid);
          if (invalid) {
            const next = invalid.closest<HTMLElement>('[data-editor-section]')?.dataset.editorSection as EditorSection;
            selectSection(next || 'main');
            const label = invalid.labels?.[0]?.querySelector('span')?.textContent || invalid.name;
            setError(ru ? `Проверьте поле «${label}».` : `Перевірте поле «${label}».`);
            requestAnimationFrame(() => { invalid.focus(); invalid.reportValidity(); });
            return;
          }
          const form = new FormData(event.currentTarget);
          const title = String(form.get("title")).trim();
          void run(async () => {
          if (!title) { selectSection('main'); throw new Error(ru ? 'Укажите название книги.' : 'Вкажіть назву книжки.'); }
          const replacement = form.get('pdfFile');
          let pdfData: Partial<Book> = {};
          const localFile = replacement instanceof File && replacement.name ? replacement : undefined;
          if (localFile) {
            selectSection('source');
            if (localFile.size > 128 * 1024 * 1024 || await localFile.slice(0,5).text() !== '%PDF-') throw new Error(ru ? 'Нужен PDF до 128 МБ.' : 'Потрібен PDF до 128 МБ.');
            const [pdfjs, {default:worker}] = await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
            pdfjs.GlobalWorkerOptions.workerSrc = worker;
            const loading = pdfjs.getDocument({data:new Uint8Array(await localFile.arrayBuffer())});
            try { const document = await loading.promise; const page = Math.min(book.currentPage||1,document.numPages); pdfData = {fileId:crypto.randomUUID(),sourceType:'local',pageCount:document.numPages,currentPage:page,progress:Math.round(page/document.numPages*100)}; }
            finally { await loading.destroy(); }
            pdfData.coverImage = await createPdfCoverImage(localFile);
            pdfData.coverCropVersion = 2;
          }
          const sourceUrl = String(form.get('sourceUrl') ?? '').trim();
          // Bundled books store an app-relative path, not an external URL.
          if (sourceUrl && !(sourceUrl === book.sourceUrl && sourceUrl.startsWith('/textbooks/'))) {
            let safe = false;
            try { const url = new URL(sourceUrl); safe = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password; } catch { /* Show an actionable form error below. */ }
            if (!safe) { selectSection('source'); throw new Error(ru ? 'Укажите ссылку http:// или https:// без логина и пароля.' : 'Вкажіть посилання http:// або https:// без логіна та пароля.'); }
          }
          const patch: Partial<Book> = {
            titleUk: title,
            titleRu: title,
            author: String(form.get("author")).trim(),
            color: String(form.get("color")),
            sourceUrl: sourceUrl || undefined,
            subjectId: String(form.get("subjectId")) || book.subjectId,
            category: String(form.get("category") ?? "").trim() || undefined,
            grade: Number(form.get("grade")) || book.grade,
            year: Number(form.get('year')) || 0,
            publisher: String(form.get('publisher') ?? '').trim() || undefined,
            bookLanguage: String(form.get('bookLanguage') ?? '').trim() || undefined,
            ...pdfData,
            ...(ru ? {descriptionRu: String(form.get('description') ?? '').trim()} : {descriptionUk: String(form.get('description') ?? '').trim()}),
          };
          const updated = await db.transaction('rw',db.books,db.files,async()=>{
            const current = await db.books.get(book.id);
            if (!current || current.userId!==book.userId || useAppStore.getState().userId!==book.userId) throw new Error(ru?'Книга или профиль изменились.':'Книжка або профіль змінилися.');
            if (localFile && pdfData.fileId) await db.files.add({id:pdfData.fileId,userId:book.userId,name:localFile.name,type:'application/pdf',size:localFile.size,data:localFile,createdAt:new Date().toISOString()});
            return db.books.update(book.id,patch);
          });
          if (!updated) throw new Error(ru ? 'Учебник уже удалён. Изменения не сохранены.' : 'Підручник уже видалено. Зміни не збережено.');
          onClose();
          });
        }}>
          <div className="book-editor-tabs" ref={tabs} role="tablist" aria-label={ru ? 'Разделы редактора книги' : 'Розділи редактора книжки'} onKeyDown={event => {
            const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
            if (!direction && !['Home','End'].includes(event.key)) return;
            event.preventDefault();
            const current = sections.findIndex(item => item.key === section);
            const index = event.key === 'Home' ? 0 : event.key === 'End' ? sections.length - 1 : (current + direction + sections.length) % sections.length;
            selectSection(sections[index].key); tabs.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[index]?.focus();
          }}>{sections.map(({key,label,icon:Icon}) => <button key={key} type="button" role="tab" id={`${id}-tab-${key}`} aria-controls={`${id}-panel-${key}`} aria-selected={section===key} tabIndex={section===key?0:-1} onClick={() => selectSection(key)}><Icon size={17}/><span>{label}</span></button>)}</div>
          <div className="book-editor-content" ref={scroller}>
            <div role="tabpanel" id={`${id}-panel-main`} aria-labelledby={`${id}-tab-main`} data-editor-section="main" hidden={section!=='main'}>
              <fieldset disabled={busy} className="book-editor-basics">
                <legend className="sr-only">{ru ? 'Основные данные' : 'Основні дані'}</legend>
                <aside className="book-editor-cover"><BookCover size="detail" src={bookCoverSource(book)} title={ru?book.titleRu:book.titleUk} author={book.author} color={book.color} grade={book.grade} subject={subjectName(subjects.find(subject=>subject.id===book.subjectId),language)} language={language}/><small>{ru?'Текущая обложка':'Поточна обкладинка'}</small><button type="button" className="text-button" onClick={()=>selectSection('source')}>{ru?'Изменить PDF':'Змінити PDF'}</button></aside>
                <div className="book-editor-fields">
                  <label className="span-2"><span>{ru?'Название':'Назва'}</span><input name="title" required defaultValue={ru?book.titleRu:book.titleUk}/></label>
                  <label className="span-2"><span>{ru?'Автор':'Автор'}</span><input name="author" defaultValue={book.author} maxLength={300}/></label>
                  <label><span>{ru?'Предмет':'Предмет'}</span><select name="subjectId" defaultValue={book.subjectId}>{subjects.map(subject=><option value={subject.id} key={subject.id}>{subjectName(subject,language)}</option>)}</select></label>
                  <label><span>{ru?'Класс':'Клас'}</span><input name="grade" type="number" min={1} max={12} defaultValue={book.grade}/></label>
                  <label><span>{ru?'Категория внутри предмета':'Категорія всередині предмета'}</span><input name="category" defaultValue={book.category??''} placeholder={ru?'Без категории':'Без категорії'}/></label>
                  <div className="book-editor-field"><span>{ru?'Цвет карточки':'Колір картки'}</span><FormColorPicker name="color" defaultValue={book.color||'#7669f3'} label={ru?'Цвет учебника':'Колір підручника'}/></div>
                </div>
              </fieldset>
            </div>
            <div role="tabpanel" id={`${id}-panel-source`} aria-labelledby={`${id}-tab-source`} data-editor-section="source" hidden={section!=='source'}>
              <fieldset disabled={busy} className="book-editor-source">
                <legend className="sr-only">{ru?'PDF и источник':'PDF і джерело'}</legend>
                <div className={`book-editor-file-card${selectedFile?' has-selection':''}`}>
                  <div className="book-editor-file-info" role="status"><FileText size={28}/><div><small>{selectedFile?(ru?'Выбран новый PDF':'Вибрано новий PDF'):(ru?'Текущий PDF':'Поточний PDF')}</small><strong>{selectedFile?.name || (book.fileId ? file===undefined?(ru?'Проверяем файл…':'Перевіряємо файл…'):file?.name||(ru?'Файл недоступен на устройстве':'Файл недоступний на пристрої') : bundled?(ru?'Встроенный PDF':'Вбудований PDF'):(ru?'PDF ещё не добавлен':'PDF ще не додано'))}</strong><span>{selectedFile ? `${fileSize(selectedFile.size)} · ${ru?'заменится после сохранения':'заміниться після збереження'}` : [file?.size ? fileSize(file.size) : '',book.pageCount>0 ? `${book.pageCount} ${ru?'стр.':'стор.'}` : ''].filter(Boolean).join(' · ')}</span></div></div>
                  <div className="book-editor-file-buttons"><button type="button" className="secondary-button" aria-describedby={`${id}-pdf-help`} onClick={()=>fileInput.current?.click()}><Upload size={17}/>{ru?'Выбрать PDF':'Вибрати PDF'}</button>{selectedFile&&<button type="button" className="text-button" onClick={()=>{if(fileInput.current)fileInput.current.value='';setSelectedFile(undefined)}}><X size={15}/>{ru?'Отменить выбор':'Скасувати вибір'}</button>}</div>
                  <input ref={fileInput} name="pdfFile" type="file" accept="application/pdf,.pdf" hidden aria-label={ru?'Добавить / заменить PDF':'Додати / замінити PDF'} onChange={event=>{setSelectedFile(event.target.files?.[0]);setError('')}}/>
                </div>
                <p className="book-editor-help" id={`${id}-pdf-help`}>{ru?'До 128 МБ. Название, заметки и закладки сохранятся. Число страниц и обложка обновятся из нового PDF.':'До 128 МБ. Назва, нотатки й закладки збережуться. Кількість сторінок і обкладинка оновляться з нового PDF.'}</p>
                <label className="book-editor-source-link"><span>{ru?'Ссылка':'Покликання'}</span><div className="url-input"><Globe2 size={17}/><input name="sourceUrl" type={book.sourceUrl?.startsWith('/textbooks/')?'text':'url'} inputMode="url" defaultValue={book.sourceUrl||''} placeholder="https://"/></div><small>{ru?'Необязательно: страница источника или ссылка на PDF.':'Необов’язково: сторінка джерела або покликання на PDF.'}</small></label>
              </fieldset>
            </div>
            <div role="tabpanel" id={`${id}-panel-details`} aria-labelledby={`${id}-tab-details`} data-editor-section="details" hidden={section!=='details'}>
              <fieldset disabled={busy} className="book-editor-fields">
                <legend className="sr-only">{ru?'Дополнительные сведения':'Додаткові відомості'}</legend>
                <p className="book-editor-help span-2">{ru?'Необязательные поля. Эти сведения отображаются в карточке учебника.':'Необов’язкові поля. Ці відомості відображаються в картці підручника.'}</p>
                <label><span>{ru?'Год издания':'Рік видання'}</span><input name="year" type="number" min={1450} max={new Date().getFullYear()+1} defaultValue={book.year||''} placeholder={ru?'Не указан':'Не вказано'}/></label>
                <label><span>{ru?'Издательство':'Видавництво'}</span><input name="publisher" defaultValue={book.publisher??''} maxLength={200}/></label>
                <label className="span-2"><span>{ru?'Язык книги':'Мова книжки'}</span><input name="bookLanguage" defaultValue={book.bookLanguage??''} maxLength={80}/></label>
                <label className="span-2"><span>{ru?'Описание':'Опис'}</span><textarea name="description" rows={4} defaultValue={(ru?book.descriptionRu:book.descriptionUk)||''} maxLength={5000}/></label>
              </fieldset>
              <details className="book-editor-danger"><summary>{ru?'Удаление учебника':'Видалення підручника'}</summary><p>{ru?'Учебник, PDF, заметки и закладки можно восстановить из корзины.':'Підручник, PDF, нотатки й закладки можна відновити з кошика.'}</p><button type="button" className="book-delete-button" disabled={busy} onClick={()=>void run(async()=>{await onDelete(book)})}><Trash2 size={16}/>{ru?'Удалить учебник':'Видалити підручник'}</button></details>
            </div>
          </div>
          <footer className="book-editor-footer">
            {error&&<p className="form-error" role="alert">{error}</p>}
            <div className="book-editor-actions"><small>{ru?'Изменения — только после сохранения':'Зміни — лише після збереження'}</small>
            <button type="button" className="secondary-button" disabled={busy} onClick={close}>{ru ? "Отмена" : "Скасувати"}</button>
            <button className="primary-button" disabled={busy}><Save size={16} />{busy ? (ru ? 'Сохранение…' : 'Збереження…') : (ru ? "Сохранить" : "Зберегти")}</button>
            </div>
          </footer>
        </form>
    </Modal>
  );
}
