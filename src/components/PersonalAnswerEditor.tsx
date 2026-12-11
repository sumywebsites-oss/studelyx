import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Paperclip, Plus, Save, Trash2 } from 'lucide-react'
import { Modal } from './Modal'
import { FormSections, FormStepActions, useFormSections } from './FormSections'
import { MathText } from './MathText'
import { subjectName } from '../i18n'
import type { Answer, Book, Language, Subject } from '../types'
import { localAnswerText } from '../services/personalAnswersModel'
import { savePersonalAnswer } from '../services/personalAnswers'
import {answerDraftSession,type AnswerDraftFields,type AnswerDraftRecord} from '../services/answerDrafts'
import {addAnswerAttachments} from '../services/answerAttachments'
import {AnswerAttachments} from './AnswerAttachments'

export function PersonalAnswerEditor({userId, original, subjects, books, language, defaultSubject, defaultBook, resume, onClose, onSaved}: {
  userId: string; original?: Answer; subjects: Subject[]; books: Book[]; language: Language; defaultSubject?: string; defaultBook?: string; resume?:AnswerDraftRecord; onClose: () => void; onSaved: (answer: Answer) => void
}) {
  const ru = language === 'ru', text = (a: string, b: string) => ru ? a : b
  const [initial] = useState<AnswerDraftFields>(() => resume?.fields??({subjectId: original?.subjectId || defaultSubject || books.find(b => b.id === defaultBook)?.subjectId || subjects[0]?.id || '', bookId: original?.bookId || defaultBook || '', exercise: original?.exercise || '', page: String(original?.page || ''), condition: original ? localAnswerText(original, ru).condition : '', answer: original?.answer || '', steps: original ? localAnswerText(original, ru).steps : [], explanation: original ? localAnswerText(original, ru).explanation : '', note: original?.note || '',attachmentIds:original?.attachmentIds??[]}))
  const [draft, setDraft] = useState(initial), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const pending = useRef(false), {section, setSection, revealInvalid} = useFormSections()
  const [session]=useState(()=>answerDraftSession(userId,language,original,resume)),latest=useRef(draft),fileInput=useRef<HTMLInputElement>(null),alive=useRef(true)
  const [draftStatus,setDraftStatus]=useState(resume?text('Восстановлен локальный черновик','Відновлено локальну чернетку'):''),[attaching,setAttaching]=useState(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  const dirty = !!resume || JSON.stringify(draft) !== JSON.stringify(initial)
  useEffect(() => { if (!dirty&&!attaching) return; const warn = (event: BeforeUnloadEvent) => {event.preventDefault();event.returnValue = ''}; window.addEventListener('beforeunload', warn);return () => window.removeEventListener('beforeunload', warn) }, [dirty,attaching])
  const close = async () => {
    if(pending.current||attaching||(dirty&&!confirm(text('Закрыть редактор? Незавершённое решение останется в черновиках.','Закрити редактор? Незавершене розв’язання залишиться в чернетках.'))))return
    try{await session.flush();onClose()}catch(reason){setError(String(reason))}
  }
  const change = (patch:Partial<AnswerDraftFields>) => {
    const next={...latest.current,...patch};latest.current=next;setDraft(next);setDraftStatus(text('Сохранение черновика…','Збереження чернетки…'))
    try{void session.write(next).then(()=>{if(alive.current&&latest.current===next)setDraftStatus(text('Черновик сохранён на этом устройстве','Чернетку збережено на цьому пристрої'))}).catch(reason=>{if(alive.current){setError(String(reason));setDraftStatus(text('Черновик не сохранён — не закрывай редактор','Чернетку не збережено — не закривай редактор'))}})}catch(reason){setError(String(reason));setDraftStatus(text('Недостаточно места для черновика','Недостатньо місця для чернетки'))}
  }
  const update = <K extends keyof typeof draft>(key: K, value: typeof draft[K]) => change({[key]:value})
  const attach = async(files:File[])=>{
    if(pending.current||attaching||!files.length)return;pending.current=true;setAttaching(true);setError('')
    try{
      const ids=await addAnswerAttachments(userId,latest.current.attachmentIds,files),attachmentIds=[...latest.current.attachmentIds,...ids]
      if(alive.current)update('attachmentIds',attachmentIds)
      else await session.write({...latest.current,attachmentIds})
    }catch(reason){if(alive.current)setError(String(reason))}finally{pending.current=false;if(alive.current)setAttaching(false)}
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault();if (pending.current) return
    pending.current = true;setBusy(true);setError('')
    try {
      const draftToken=await session.flush()
      const answer = await savePersonalAnswer(userId, {
        subjectId: draft.subjectId, bookId: draft.bookId || undefined, exercise: draft.exercise, page: draft.page ? Number(draft.page) : undefined,
        conditionUk: !original || !ru ? draft.condition : original.conditionUk, conditionRu: !original || ru ? draft.condition : original.conditionRu,
        answer: draft.answer, stepsUk: !original || !ru ? draft.steps : original.stepsUk, stepsRu: !original || ru ? draft.steps : original.stepsRu,
        explanationUk: !original || !ru ? draft.explanation : original.explanationUk, explanationRu: !original || ru ? draft.explanation : original.explanationRu, note: draft.note,attachmentIds:draft.attachmentIds,
      }, original,draftToken)
      await session.finish().catch(()=>{})
      onSaved(answer)
    } catch (reason) {setError(reason instanceof Error ? reason.message : String(reason))}
    finally {pending.current = false;setBusy(false)}
  }
  return <Modal open onClose={()=>void close()} title={original ? text('Редактировать ответ', 'Редагувати відповідь') : text('Добавить свой ответ', 'Додати свою відповідь')} wide className="personal-answer-editor">
    <form onSubmit={submit} onInvalid={revealInvalid}>
      <FormSections value={section} onChange={setSection} disabled={busy||attaching} labels={[text('Задание', 'Завдання'), text('Решение', 'Розв’язання'), text('Заметка', 'Нотатка')]}/>
      {draftStatus&&<p className="personal-answer-draft-status" role="status">{draftStatus}</p>}
      <fieldset disabled={busy||attaching}>
        <div hidden={section !== 0} data-form-section={0} className="personal-answer-fields">
          <label>{text('Предмет', 'Предмет')}<select name="subjectId" required value={draft.subjectId} onChange={e => change({subjectId:e.target.value,bookId:''})}>{subjects.map(s => <option value={s.id} key={s.id}>{subjectName(s, language)}</option>)}</select></label>
          <label>{text('Упражнение / тема', 'Вправа / тема')}<input name="exercise" required maxLength={160} placeholder={text('Например: 25 (1–4)', 'Наприклад: 25 (1–4)')} value={draft.exercise} onChange={e => update('exercise', e.target.value)}/></label>
          <label>{text('Учебник · необязательно', 'Підручник · необов’язково')}<select name="bookId" value={draft.bookId} onChange={e => update('bookId', e.target.value)}><option value="">{text('Без привязки к учебнику', 'Без прив’язки до підручника')}</option>{draft.bookId && !books.some(b => b.id === draft.bookId && b.subjectId === draft.subjectId) && <option value={draft.bookId}>{text('Учебник недоступен — выберите другой', 'Підручник недоступний — оберіть інший')}</option>}{books.filter(b => b.subjectId === draft.subjectId).map(b => <option value={b.id} key={b.id}>{ru ? b.titleRu : b.titleUk} · {b.author}{b.year ? ` · ${b.year}` : ''}</option>)}</select></label>
          <label>{text('Страница · необязательно', 'Сторінка · необов’язково')}<input name="page" type="number" min={1} max={100000} value={draft.page} onChange={e => update('page', e.target.value)}/></label>
          <label className="personal-answer-wide">{text('Условие · необязательно', 'Умова · необов’язково')}<textarea name="condition" rows={4} maxLength={30000} value={draft.condition} onChange={e => update('condition', e.target.value)}/></label>
        </div>
        <div hidden={section !== 1} data-form-section={1} className="personal-answer-solution">
          <label>{text('Ответ', 'Відповідь')}<textarea name="answer" required rows={3} maxLength={30000} value={draft.answer} onChange={e => update('answer', e.target.value)}/></label>
          <small>{text('Формулы можно записывать между знаками $, например $x^2 + 2x$.', 'Формули можна записувати між знаками $, наприклад $x^2 + 2x$.')}</small>
          <div className="personal-answer-files"><input ref={fileInput} type="file" hidden multiple accept=".pdf,.jpg,.jpeg,.png,.webp" aria-label={text('Файлы решения','Файли розв’язання')} onChange={e=>{void attach([...e.target.files??[]]);e.target.value=''}}/><button type="button" className="secondary-button" disabled={draft.attachmentIds.length>=10} onClick={()=>fileInput.current?.click()}><Paperclip size={16}/>{attaching?text('Добавляем файлы…','Додаємо файли…'):text('Добавить фото или PDF','Додати фото або PDF')}</button><small>{text('До 10 файлов, по 20 МБ; всего до 50 МБ. Вложения сохраняются и в черновике.','До 10 файлів, по 20 МБ; разом до 50 МБ. Вкладення зберігаються і в чернетці.')}</small><AnswerAttachments userId={userId} ids={draft.attachmentIds} language={language} onRemove={id=>update('attachmentIds',draft.attachmentIds.filter(v=>v!==id))}/></div>
          <h3>{text('Шаги решения · необязательно', 'Кроки розв’язання · необов’язково')}</h3>
          {draft.steps.map((step, index) => <div className="personal-answer-step" key={index}><label>{text('Шаг', 'Крок')} {index + 1}<textarea aria-label={`${text('Шаг', 'Крок')} ${index + 1}`} rows={2} maxLength={10000} value={step} onChange={e => update('steps', draft.steps.map((old, i) => i === index ? e.target.value : old))}/></label><button type="button" className="icon-button danger-soft" aria-label={`${text('Удалить шаг', 'Видалити крок')} ${index + 1}`} onClick={() => update('steps', draft.steps.filter((_, i) => i !== index))}><Trash2 size={16}/></button></div>)}
          <button type="button" className="secondary-button" disabled={draft.steps.length >= 100} onClick={() => update('steps', [...draft.steps, ''])}><Plus size={16}/>{text('Добавить шаг', 'Додати крок')}</button>
          <label>{text('Пояснение · необязательно', 'Пояснення · необов’язково')}<textarea name="explanation" rows={3} maxLength={30000} value={draft.explanation} onChange={e => update('explanation', e.target.value)}/></label>
          <details className="personal-answer-preview"><summary>{text('Предпросмотр решения', 'Попередній перегляд розв’язання')}</summary><p><MathText>{draft.answer}</MathText></p><ol>{draft.steps.filter(Boolean).map((step, i) => <li key={i}><MathText>{step}</MathText></li>)}</ol>{draft.explanation && <p><MathText>{draft.explanation}</MathText></p>}</details>
        </div>
        <div hidden={section !== 2} data-form-section={2}><label>{text('Личная заметка', 'Особиста нотатка')}<textarea name="note" rows={5} maxLength={10000} value={draft.note} onChange={e => update('note', e.target.value)}/></label><p className="personal-answer-hint">{text('Ответ не публикуется в сообществе. Заметка входит в экспорт ответов и резервную копию.', 'Відповідь не публікується у спільноті. Нотатка входить до експорту відповідей і резервної копії.')}</p></div>
      </fieldset>
      {error && <p role="alert" className="form-error">{error}</p>}
      <footer><span>{text('Обязательны предмет, упражнение и ответ.', 'Обов’язкові предмет, вправа та відповідь.')}</span><button type="button" className="secondary-button" disabled={busy||attaching} onClick={close}>{text('Отмена', 'Скасувати')}</button><FormStepActions section={section} count={3} onChange={setSection} disabled={busy||attaching} ru={language === 'ru'}/><button className={section<2?'secondary-button':'primary-button'} disabled={busy||attaching}><Save size={16}/>{busy ? text('Сохранение…', 'Збереження…') : text('Сохранить', 'Зберегти')}</button></footer>
    </form>
  </Modal>
}
