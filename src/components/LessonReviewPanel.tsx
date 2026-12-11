import { useLiveQuery } from 'dexie-react-hooks'
import { Award, MessageSquareText, Save, Sparkles, Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { db } from '../database/db'
import { canReviewLesson, reviewTarget, type LessonReview, type LessonReviewTarget, type LessonReviewDraft } from '../services/lessonReviewModel'
import { deleteLessonReview, saveLessonReview } from '../services/lessonReviews'
import { useNow } from '../hooks/useNow'
import type { Language, ResolvedLesson } from '../types'
import './LessonReviews.css'

export function reviewLabel(language: Language, ru: string, uk: string, en: string) { return language === 'ru' ? ru : language === 'uk' ? uk : en }

/** Capture revision on opening. Live-query changes must not overwrite a user's draft. */
export function LessonReviewEditor({ target, record, language, onClose, onSave, onDelete }: { target: LessonReviewTarget; record?: LessonReview; language: Language; onClose: () => void; onSave?: (draft:LessonReviewDraft) => Promise<void>; onDelete?: () => Promise<void> }) {
  const t = (ru:string,uk:string,en:string) => reviewLabel(language,ru,uk,en)
  const fieldId = useId()
  const [snapshot] = useState(() => record ? structuredClone(record) : undefined)
  const value = snapshot?.deletedAt ? undefined : snapshot
  const [answers,setAnswers] = useState(value?.answers === undefined ? '' : String(value.answers))
  const [praise,setPraise] = useState(value?.praise === undefined ? '' : String(value.praise))
  const [note,setNote] = useState(value?.note ?? '')
  const [busy,setBusy] = useState(false), [error,setError] = useState('')
  const pending = useRef(false)
  const changed = answers !== (value?.answers === undefined ? '' : String(value.answers)) || praise !== (value?.praise === undefined ? '' : String(value.praise)) || note !== (value?.note ?? '')
  const cancel = () => { if (!pending.current && (!changed || confirm(t('Отменить несохранённые изменения?','Скасувати незбережені зміни?','Discard unsaved changes?')))) onClose() }
  const commit = async (remove = false) => {
    if (pending.current) return
    if (remove && !confirm(t('Убрать этот итог из статистики? Его можно восстановить.','Прибрати цей підсумок зі статистики? Його можна відновити.','Remove this review from statistics? It can be restored.'))) return
    pending.current = true; setBusy(true); setError('')
    try {
      if (remove && snapshot) { if(onDelete) await onDelete(); else await deleteLessonReview(target.userId,snapshot.id,snapshot.revision) }
      else if(onSave) await onSave({answers,praise,note})
      else await saveLessonReview(target,{answers,praise,note},snapshot?.revision ?? 0)
      onClose()
    } catch(reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { pending.current = false; setBusy(false) }
  }
  return <div className="lesson-review-editor">
    <p className="lesson-review-hint">{t('Пустое поле — не указано; 0 — не было. Итог не является оценкой учителя.','Порожнє поле — не вказано; 0 — не було. Підсумок не є оцінкою вчителя.','Blank means unrecorded; 0 means none. This is not a teacher grade.')}</p>
    <fieldset className="lesson-review-form" disabled={busy}>
      <div className="lesson-review-field"><label htmlFor={fieldId+'-answers'}>{t('Сколько раз отвечал','Скільки разів відповідав','Answers given')}</label><input id={fieldId+'-answers'} type="number" min="0" max="1000" step="1" value={answers} onChange={e=>setAnswers(e.target.value)} placeholder="—"/></div>
      <div className="lesson-review-field"><label htmlFor={fieldId+'-praise'}>{t('Похвала от учителя','Похвала від учителя','Teacher praise')}</label><input id={fieldId+'-praise'} type="number" min="0" max="1000" step="1" value={praise} onChange={e=>setPraise(e.target.value)} placeholder="—"/></div>
      <div className="lesson-review-field lesson-review-note"><label htmlFor={fieldId+'-note'}>{t('Заметка','Нотатка','Note')}</label><textarea id={fieldId+'-note'} maxLength={2000} rows={3} value={note} onChange={e=>setNote(e.target.value)}/></div>
      <div className="lesson-review-actions"><button type="button" className="primary-button" onClick={()=>void commit()}><Save size={15}/>{busy?t('Сохраняем…','Зберігаємо…','Saving…'):t('Сохранить итог','Зберегти підсумок','Save review')}</button><button type="button" className="secondary-button" onClick={cancel}>{t('Отмена','Скасувати','Cancel')}</button>{value&&<button type="button" className="secondary-button danger-soft" onClick={()=>void commit(true)}><Trash2 size={15}/>{t('Убрать итог','Прибрати підсумок','Remove review')}</button>}</div>
    </fieldset>
    {error&&<p className="schedule-error" role="alert">{error}</p>}
  </div>
}

export function LessonReviewPanel({ lesson, language }: { lesson: ResolvedLesson; language: Language }) {
  const target = reviewTarget(lesson)
  return target ? <ReviewOccurrence key={JSON.stringify([target.userId,target.date,target.lessonId])} target={target} language={language}/> : null
}
function ReviewOccurrence({target,language}:{target:LessonReviewTarget;language:Language}) {
  const t=(ru:string,uk:string,en:string)=>reviewLabel(language,ru,uk,en)
  const result = useLiveQuery(async()=>({row:await db.lessonReviews.where('[userId+date+lessonId]').equals([target.userId,target.date,target.lessonId]).first()}),[target.userId,target.date,target.lessonId])
  const [editing,setEditing]=useState<{target:LessonReviewTarget;record?:LessonReview}>()
  const now=useNow(), row=result?.row, active=row&&!row.deletedAt?row:undefined
  const allowed=canReviewLesson(active??target,now)
  return <section className="lesson-review-panel" aria-label={t('Итог урока','Підсумок уроку','Lesson review')}>
    <div className="lesson-review-heading"><span><Sparkles size={16}/>{t('Итог урока','Підсумок уроку','Lesson review')}</span>{active&&<small>{t('Сохранён','Збережено','Saved')}</small>}</div>
    <p>{t('Личная запись участия на уроке. Доступна в статистике; включается в твою резервную копию и приватную синхронизацию.','Особистий запис участі на уроці. Доступний у статистиці; входить до твоєї резервної копії та приватної синхронізації.','A personal record, available in statistics and included in your private backup and sync.')}</p>
    {active&&<><div className="lesson-review-summary"><span><MessageSquareText size={14}/>{t('Ответов','Відповідей','Answers')}: <b>{active.answers??'—'}</b></span><span><Award size={14}/>{t('Похвал','Похвали','Praise')}: <b>{active.praise??'—'}</b></span></div>{active.subjectId!==target.subjectId&&<p>{t('Сохранённый предмет','Збережений предмет','Saved subject')}: {active.subjectName}</p>}{active.note&&<p className="lesson-review-saved-note">{active.note}</p>}</>}
    {!allowed&&<small>{t('Можно заполнить после начала урока.','Можна заповнити після початку уроку.','Available after the lesson starts.')}</small>}
    {editing?<LessonReviewEditor target={editing.target} record={editing.record} language={language} onClose={()=>setEditing(undefined)}/>:allowed&&<button type="button" className="secondary-button" disabled={!result} onClick={()=>setEditing({target:active??target,record:row})}>{active?t('Изменить итог','Змінити підсумок','Edit review'):t('Добавить итог','Додати підсумок','Add review')}</button>}
  </section>
}
