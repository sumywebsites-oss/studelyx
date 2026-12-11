import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, Calculator, Database, Globe2, Info } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Modal } from '../components/Modal'
import { OnlineAnswers } from '../components/OnlineAnswers'
import { PageHeader } from '../components/PageHeader'
import { StudyCalculator } from '../components/StudyCalculator'
import { PersonalAnswers } from '../components/PersonalAnswers'
import { db } from '../database/db'
import { subjectAvailableForGrade } from '../data/seed'
import { useTranslation } from '../i18n'
import { useAppStore } from '../store/useAppStore'
import { isFeatureNew, markFeatureSeen } from '../services/featureDiscovery'

const CheatSheets = lazy(() => import('../components/CheatSheets'))
type AnswerMode = 'local' | 'cheatsheets' | 'online' | 'calculator'
const answerMode = (tab: string | null): AnswerMode => tab === 'cheatsheets' || tab === 'online' || tab === 'calculator' ? tab : 'local'

export function AnswersPage() {
  const { t, language } = useTranslation(), userId = useAppStore(state => state.userId)!
  const [params, setParams] = useSearchParams(), mode = answerMode(params.get('tab'))
  const setMode = (value: AnswerMode) => setParams(current => {
    const next = new URLSearchParams(current)
    if (value === 'local') next.delete('tab');else next.set('tab', value)
    if (value !== 'cheatsheets') next.delete('sheet')
    return next
  })
  const [onlineDevelopmentNotice, setOnlineDevelopmentNotice] = useState(false)
  const [newFeatures, setNewFeatures] = useState(() => ({online: isFeatureNew('answers-online'), calculator: isFeatureNew('answers-calculator')}))
  const data = useLiveQuery(async () => ({subjects: (await db.subjects.toArray()).filter(s => !s.userId || s.userId === userId), books: await db.books.where('userId').equals(userId).toArray(), user: await db.users.get(userId), settings: await db.settings.where('userId').equals(userId).first()}), [userId])
  const availableSubjects = useMemo(() => {
    const hidden = new Set(data?.settings?.hiddenSubjectIds ?? []), grade = data?.user?.grade ?? 8
    return data?.subjects.filter(subject => subjectAvailableForGrade(subject, grade) && !hidden.has(subject.id)) ?? []
  }, [data])
  return <div><PageHeader title={t('answers.title')} subtitle={t('answers.subtitle')}/>
    <div className="answer-mode-switch" role="group" aria-label={t('answers.title')}>
      <button type="button" aria-pressed={mode === 'local'} className={mode === 'local' ? 'active' : ''} onClick={() => setMode('local')}><Database size={16}/>{language === 'ru' ? 'Мои ответы' : 'Мої відповіді'}</button>
      <button type="button" aria-pressed={mode === 'cheatsheets'} className={mode === 'cheatsheets' ? 'active' : ''} onClick={() => setMode('cheatsheets')}><BookOpen size={16}/>{t('answers.cheatsheets')}</button>
      <button type="button" aria-pressed={mode === 'online'} className={mode === 'online' ? 'active' : ''} onClick={() => {setMode('online');if (newFeatures.online) setOnlineDevelopmentNotice(true);markFeatureSeen('answers-online');setNewFeatures(value => ({...value, online: false}))}}><Globe2 size={16}/>ГДЗ{newFeatures.online && <i className="feature-new-dot" aria-label={language === 'ru' ? 'Новая функция' : 'Нова функція'}/>}</button>
      <button type="button" aria-pressed={mode === 'calculator'} className={mode === 'calculator' ? 'active' : ''} onClick={() => {setMode('calculator');markFeatureSeen('answers-calculator');setNewFeatures(value => ({...value, calculator: false}))}}><Calculator size={16}/>Калькулятор{newFeatures.calculator && <i className="feature-new-dot" aria-label={language === 'ru' ? 'Новая функция' : 'Нова функція'}/>}</button>
      {mode === 'online' && <button type="button" className="answer-online-info" onClick={() => setOnlineDevelopmentNotice(true)} aria-label={language === 'ru' ? 'О работе онлайн-источников' : 'Про роботу онлайн-джерел'}><Info size={16}/></button>}
    </div>
    <AnimatePresence mode="wait" initial={false}><motion.div className="answer-mode-content" key={mode + userId} initial={{opacity: 0, y: 8}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: -5}} transition={{duration: .18}}>
      {mode === 'local' ? <PersonalAnswers key={userId} userId={userId} language={language}/> : mode === 'cheatsheets' ? <Suspense fallback={<p role="status">{t('common.loading')}</p>}><CheatSheets language={language}/></Suspense> : mode === 'online' ? <OnlineAnswers userId={userId} language={language} subjects={availableSubjects} books={data?.books.filter(b => b.userId === userId) ?? []}/> : <StudyCalculator language={language} userId={userId}/>}
    </motion.div></AnimatePresence>
    <Modal open={onlineDevelopmentNotice} onClose={() => setOnlineDevelopmentNotice(false)} title={language === 'ru' ? 'Онлайн-подключение' : 'Онлайн-підключення'}><div className="feature-development-dialog"><Globe2 size={28}/><p>{language === 'ru' ? 'Подключение к онлайн-источникам ещё находится в разработке. Некоторые сайты или ответы могут временно не открываться.' : 'Підключення до онлайн-джерел ще перебуває в розробці. Деякі сайти або відповіді можуть тимчасово не відкриватися.'}</p><button type="button" className="primary-button" onClick={() => setOnlineDevelopmentNotice(false)}>OK</button></div></Modal>
  </div>
}
