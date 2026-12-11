import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BookOpenCheck, Check, CheckCircle2, Download, Globe2, LoaderCircle, LogIn, Mail, Plus, ShieldCheck, Sparkles, Tags, UserPlus, UserRound, XCircle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { AuthProviderLogo, type AuthProvider } from '../components/AuthProviderLogo'
import { Logo } from '../components/Logo'
import { ProfileAgeFields } from '../components/ProfileAgeFields'
import { validateAgeDetails } from '../services/profile'
import { Modal } from '../components/Modal'
import { BUNDLED_BOOK_COUNT, BUNDLED_BOOK_SIZE_MB, BUNDLED_BOOKS_AVAILABLE } from '../data/bundledBooks'
import { subjects as catalogSubjects } from '../data/seed'
import { db } from '../database/db'
import { DEFAULT_GDZ_SOURCE_TEMPLATES } from '../services/externalSources'
import { createUserProfile } from '../services/setup'
import { signInWithGoogle } from '../services/googleAuth'
import { linkReadyAccountToProfile, loginToAccount, registerAccount, restoreProfileFromAccount, type ReadyAccountLogin } from '../services/sync'
import { signInWithAccountProvider } from '../services/accountAuth'
import { availableAccountProviders } from '../services/accountProviders'
import { PasswordResetDialog } from '../components/PasswordResetDialog'
import { SocialPolicyDraft } from '../components/SocialPolicyDraft'
import { assertUsernameAvailable, publishLocalProfile, validateUsername } from '../services/userDirectory'
import { socialUsernameCall } from '../services/socialBackend'
import { changeThemeWithCircle } from '../services/themeTransition'
import { useAppStore } from '../store/useAppStore'
import { HOSTED_WEB } from '../services/hostedWeb'
import './OnboardingRefinements.css'

import type { EducationAgeCategory, Language, UserGender } from '../types'

function subjectAvailableForGrade(subject: { minGrade: number; maxGrade: number }, grade: number) {
  return grade >= subject.minGrade && grade <= subject.maxGrade
}

const CLASS_LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е']
const LANGUAGE_OPTIONS: Array<{ value: Language; label: string }> = [
  { value: 'uk', label: '🇺🇦 Українська' },
  { value: 'ru', label: '🇷🇺 Русский' },
  { value: 'en', label: '🇬🇧 English' },
  { value: 'de', label: '🇩🇪 Deutsch' },
  { value: 'es', label: '🇪🇸 Español' },
]

export function OnboardingPage() {
  const language = useAppStore((state) => state.language)
  const theme = useAppStore((state) => state.theme)
  const setLanguage = useAppStore((state) => state.setLanguage)
  const setTheme = useAppStore((state) => state.setTheme)
  const selectUser = useAppStore((state) => state.selectUser)
  const [step, setStep] = useState(0)
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register')
  const [authEmail, setAuthEmail] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const [authPassword, setAuthPassword] = useState('')
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [policyOpen, setPolicyOpen] = useState(false)
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'invalid' | 'taken'>('idle')
  const [usernameMessage, setUsernameMessage] = useState('')
  const [grade, setGrade] = useState(8)
  const [classLetter, setClassLetter] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [ageCategory, setAgeCategory] = useState<EducationAgeCategory>()
  const [gender, setGender] = useState<UserGender | ''>('')
  const [hiddenSubjectIds, setHiddenSubjectIds] = useState<string[]>([])
  const [includeSources, setIncludeSources] = useState(true)
  const [includeBooks, setIncludeBooks] = useState(BUNDLED_BOOKS_AVAILABLE)
  const [saving, setSaving] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [googleError, setGoogleError] = useState('')
  const [googleLogin, setGoogleLogin] = useState<ReadyAccountLogin | null>(null)
  const [cloudProfilesOpen, setCloudProfilesOpen] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const unfinishedProfile = useRef<{ id: string; uid?: string } | null>(null)
  const finishing = useRef(false)
  const ru = language === 'ru'

  useEffect(() => {
    if (step !== 1) return
    const focusName = () => {
      nameInputRef.current?.focus({ preventScroll: true })
      const end = nameInputRef.current?.value.length ?? 0
      nameInputRef.current?.setSelectionRange(end, end)
    }
    const frame = window.requestAnimationFrame(focusName)
    const retry = window.setTimeout(focusName, 280)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(retry)
    }
  }, [step])

  useEffect(() => {
    if (!googleLogin || step !== 1) {
      setUsernameStatus('idle')
      setUsernameMessage('')
      return
    }
    if (!username.trim()) {
      setUsernameStatus('available')
      setUsernameMessage(ru ? 'Необязательно — вас можно будет найти по постоянному ID' : 'Необов’язково — вас можна буде знайти за постійним ID')
      return
    }
    try {
      validateUsername(username)
    } catch (reason) {
      setUsernameStatus(username ? 'invalid' : 'idle')
      setUsernameMessage(username && reason instanceof Error ? reason.message : '')
      return
    }
    let cancelled = false
    setUsernameStatus('checking')
    setUsernameMessage(ru ? 'Проверяем имя…' : 'Перевіряємо ім’я…')
    const timer = window.setTimeout(async () => {
      try {
        await assertUsernameAvailable(username, googleLogin.account.id)
        if (cancelled) return
        setUsernameStatus('available')
        setUsernameMessage(ru ? 'Имя свободно' : 'Ім’я вільне')
      } catch (reason) {
        if (cancelled) return
        const message = reason instanceof Error ? reason.message : ''
        setUsernameStatus((reason as { code?: string }).code?.endsWith('already-exists') ? 'taken' : 'invalid')
        setUsernameMessage(message)
      }
    }, 520)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [googleLogin, step, username, ru])

  const availableSubjects = useMemo(
    () => catalogSubjects.filter((subject) => subjectAvailableForGrade(subject, grade)),
    [grade],
  )

  const toggleSubject = (id: string) => {
    setHiddenSubjectIds((previous) => previous.includes(id)
      ? previous.filter((subjectId) => subjectId !== id)
      : [...previous, id])
  }

  const copy = ru ? {
    eyebrow: 'Добро пожаловать',
    title: 'Твоя учёба — в одном спокойном месте.',
    lead: 'Studelyx хранит расписание, учебники, задания и заметки прямо на устройстве. Начнём с короткой настройки.',
    private: 'Локально и приватно', offline: 'Учебники всегда рядом', flexible: 'Можно изменить позже', start: 'Создать локальный профиль',
    googleStart: 'Продолжить с Google', googleHint: 'Google нужен только для входа и синхронизации между устройствами.', googleNew: 'Создать новый профиль в этом аккаунте', googleProfiles: 'В этом аккаунте уже есть профили Studelyx',
    profile: 'Настроим твой профиль', profileLead: 'Имя, класс и дата рождения помогут Studelyx подготовить личное учебное пространство.',
    name: 'Твоё имя', placeholder: 'Например, Даня', username: 'Имя пользователя · необязательно', usernameHint: 'Можно оставить пустым. Изменение доступно раз в 30 дней.', grade: 'В каком ты классе?', classLetter: 'Буква', classPlaceholder: 'Своя',
    gradeHint: 'Можно выбрать готовую букву или вписать свою.', birthDate: 'Дата рождения', birthHint: 'Используется для возраста и поздравления. Хранится только в твоём профиле.',
    gender: 'Пол', boy: 'Мальчик', girl: 'Девочка', skipGender: 'Не указывать', language: 'Язык', theme: 'Оформление', light: 'Светлое', dark: 'Тёмное',
    subjectsTitle: 'Выбери свои предметы', subjectsLead: 'Отметь предметы, которые тебе нужны. Остальные будут скрыты, но их всегда можно вернуть в настройках.', selectAll: 'Выбрать все', deselectAll: 'Убрать все',
    extras: 'Что добавить сразу?', extrasLead: 'Это не демонстрационные данные — только выбранные тобой полезные материалы.', sources: 'Источники ГДЗ', sourcesDetail: '4 проверенных каталога',
    books: 'Библиотека 8 класса', booksDetail: `${BUNDLED_BOOK_COUNT} PDF из готового архива · ${BUNDLED_BOOK_SIZE_MB} МБ`,
    finish: 'Создать мой Studelyx', back: 'Назад', next: 'Продолжить', saving: 'Готовим пространство…', optional: 'Можно отключить',
    bundledOnly: 'Учебники можно скачать по одному из мастерской или добавить с компьютера. Они не занимают место в установщике.',
    register: 'Регистрация', login: 'Вход', registerLead: 'Создай аккаунт для синхронизации или продолжи локально.', loginLead: 'Войди и восстанови профиль с другого устройства.', emailContinue: 'Продолжить с email', localContinue: 'Продолжить без аккаунта',
  } : {
    eyebrow: 'Ласкаво просимо',
    title: 'Твоє навчання — в одному спокійному місці.',
    lead: 'Studelyx зберігає розклад, підручники, завдання й нотатки прямо на пристрої. Почнімо з короткого налаштування.',
    private: 'Локально й приватно', offline: 'Підручники завжди поруч', flexible: 'Можна змінити пізніше', start: 'Створити локальний профіль',
    googleStart: 'Продовжити з Google', googleHint: 'Google потрібен лише для входу й синхронізації між пристроями.', googleNew: 'Створити новий профіль у цьому акаунті', googleProfiles: 'У цьому акаунті вже є профілі Studelyx',
    profile: 'Налаштуймо твій профіль', profileLead: 'Ім’я, клас і дата народження допоможуть Studelyx підготувати особистий навчальний простір.',
    name: 'Твоє ім’я', placeholder: 'Наприклад, Даня', username: 'Ім’я користувача · необов’язково', usernameHint: 'Можна залишити порожнім. Зміна доступна раз на 30 днів.', grade: 'У якому ти класі?', classLetter: 'Літера', classPlaceholder: 'Своя',
    gradeHint: 'Можна обрати готову літеру або вписати власну.', birthDate: 'Дата народження', birthHint: 'Використовується для віку й привітання. Зберігається лише у твоєму профілі.',
    gender: 'Стать', boy: 'Хлопець', girl: 'Дівчина', skipGender: 'Не вказувати', language: 'Мова', theme: 'Оформлення', light: 'Світле', dark: 'Темне',
    subjectsTitle: 'Обери свої предмети', subjectsLead: 'Відзнач предмети, які тобі потрібні. Інші будуть приховані, але їх завжди можна повернути у налаштуваннях.', selectAll: 'Обрати всі', deselectAll: 'Зняти всі',
    extras: 'Що додати одразу?', extrasLead: 'Це не демонстраційні дані — лише вибрані тобою корисні матеріали.', sources: 'Джерела ГДЗ', sourcesDetail: '4 перевірені каталоги',
    books: 'Бібліотека 8 класу', booksDetail: `${BUNDLED_BOOK_COUNT} PDF з готового архіву · ${BUNDLED_BOOK_SIZE_MB} МБ`,
    finish: 'Створити мій Studelyx', back: 'Назад', next: 'Продовжити', saving: 'Готуємо простір…', optional: 'Можна вимкнути',
    bundledOnly: 'Підручники можна завантажити по одному з майстерні або додати з комп’ютера. Вони не займають місце в інсталяторі.',
    register: 'Реєстрація', login: 'Вхід', registerLead: 'Створи акаунт для синхронізації або продовж локально.', loginLead: 'Увійди та віднови профіль з іншого пристрою.', emailContinue: 'Продовжити з email', localContinue: 'Продовжити без акаунта',
  }

  const finish = async () => {
    if (finishing.current) return
    finishing.current = true
    setSaving(true)
    setGoogleError('')
    try {
      if (unfinishedProfile.current && unfinishedProfile.current.uid !== googleLogin?.account.id) throw new Error(ru ? 'Аккаунт изменился. Завершите настройку в исходном аккаунте.' : 'Акаунт змінився. Завершіть налаштування в початковому акаунті.')
      // Reserve before creating local data: a name taken since step 1 must allow
      // returning to the name field without leaving a duplicate local profile.
      if (googleLogin && username && !unfinishedProfile.current) await socialUsernameCall('reserveUsername', username, googleLogin.account.id)
      const userId = unfinishedProfile.current?.id ?? await createUserProfile({
        name,
        username: username || undefined,
        grade,
        classLetter: classLetter.trim().toUpperCase() || undefined,
        birthDate: birthDate || undefined,
        ageCategory,
        gender: gender || undefined,
        language,
        theme,
        includeSources,
        includeBooks: grade === 8 && includeBooks,
        hiddenSubjectIds,
      })
      unfinishedProfile.current = { id: userId, uid: googleLogin?.account.id }
      if (googleLogin) {
        await linkReadyAccountToProfile(userId, googleLogin)
        const createdProfile = await db.users.get(userId)
        if (createdProfile) await publishLocalProfile(createdProfile)
      }
      await selectUser(userId)
      unfinishedProfile.current = null
    } catch (reason) {
      setGoogleError(reason instanceof Error ? reason.message : (ru ? 'Не удалось создать профиль' : 'Не вдалося створити профіль'))
    } finally {
      setSaving(false)
      finishing.current = false
    }
  }

  const acceptAccountLogin = (login: ReadyAccountLogin) => {
    setGoogleLogin(login)
    if (login.profiles.length) {
      setCloudProfilesOpen(true)
      return
    }
    if (authMode === 'login') {
      setGoogleError(ru ? 'В этом аккаунте пока нет профилей Studelyx. Переключись на «Регистрация», чтобы создать первый.' : 'У цьому акаунті ще немає профілів Studelyx. Перемкнися на «Реєстрація», щоб створити перший.')
      return
    }
    setName((current) => current || login.account.name || login.account.email.split('@')[0] || '')
    // A public nickname is chosen explicitly; email prefixes are not identities.
    setUsername('')
    setStep(1)
  }

  const continueWithGoogle = async () => {
    if (authMode === 'register' && !policyAccepted) {
      setGoogleError(ru ? 'Ознакомьтесь с приватностью и правилами сообщества.' : 'Ознайомтеся з приватністю та правилами спільноти.')
      return
    }
    setGoogleBusy(true)
    setGoogleError('')
    try {
      acceptAccountLogin(await signInWithGoogle() as ReadyAccountLogin)
    } catch (reason) {
      setGoogleError(reason instanceof Error ? reason.message : (ru ? 'Не удалось войти через Google' : 'Не вдалося увійти через Google'))
    } finally {
      setGoogleBusy(false)
    }
  }

  const continueWithProvider = async (provider: Exclude<AuthProvider, 'google'>) => {
    if (authMode === 'register' && !policyAccepted) {
      setGoogleError(ru ? 'Ознакомьтесь с приватностью и правилами сообщества.' : 'Ознайомтеся з приватністю та правилами спільноти.')
      return
    }
    setGoogleBusy(true)
    setGoogleError('')
    try {
      const login = await signInWithAccountProvider(provider)
      acceptAccountLogin(login)
    } catch (reason) {
      setGoogleError(reason instanceof Error ? reason.message : (ru ? 'Не удалось войти' : 'Не вдалося увійти'))
    } finally {
      setGoogleBusy(false)
    }
  }

  const submitEmailAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (authMode === 'register' && !policyAccepted) {
      setGoogleError(ru ? 'Ознакомьтесь с приватностью и правилами сообщества.' : 'Ознайомтеся з приватністю та правилами спільноти.')
      return
    }
    setGoogleBusy(true)
    setGoogleError('')
    try {
      const login = authMode === 'register'
        ? await registerAccount({ email: authEmail, password: authPassword, name: name || authEmail.split('@')[0] })
        : await loginToAccount({ email: authEmail, password: authPassword }) as ReadyAccountLogin
      acceptAccountLogin(login)
    } catch (reason) {
      setGoogleError(reason instanceof Error ? reason.message : (ru ? 'Не удалось войти' : 'Не вдалося увійти'))
    } finally {
      setGoogleBusy(false)
    }
  }

  const restoreGoogleProfile = async (profileId: string) => {
    if (!googleLogin) return
    setGoogleBusy(true)
    setGoogleError('')
    try {
      const userId = await restoreProfileFromAccount(googleLogin, profileId)
      await selectUser(userId)
      setCloudProfilesOpen(false)
    } catch (reason) {
      setGoogleError(reason instanceof Error ? reason.message : (ru ? 'Не удалось восстановить профиль' : 'Не вдалося відновити профіль'))
    } finally {
      setGoogleBusy(false)
    }
  }

  const createAnotherGoogleProfile = () => {
    if (!googleLogin) return
    setName((current) => current || googleLogin.account.name || googleLogin.account.email.split('@')[0] || '')
    setUsername('')
    setCloudProfilesOpen(false)
    setStep(1)
  }

  const continueFromProfile = async () => {
    setGoogleError('')
    try { validateAgeDetails(birthDate, ageCategory, language) } catch (reason) {
      setGoogleError((reason as Error).message)
      return
    }
    if (googleLogin && username.trim()) {
      try {
        const available = await assertUsernameAvailable(username, googleLogin.account.id)
        setUsername(available)
      } catch (reason) {
        setGoogleError(reason instanceof Error ? reason.message : (ru ? 'Не удалось проверить имя пользователя' : 'Не вдалося перевірити ім’я користувача'))
        return
      }
    }
    setStep(2)
  }

  const totalSteps = 4
  return <main className="onboarding-page">
    <header><Logo /></header>
    <div className="onboarding-progress" aria-label={`${step + 1}/${totalSteps}`}>
      {Array.from({ length: totalSteps }, (_, index) => <i className={index <= step ? 'active' : ''} key={index} />)}
    </div>
    <AnimatePresence mode="wait" initial={false}>
      <motion.section className={`onboarding-card onboarding-step-${step}`} key={step} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: .2 }}>
        {step === 0 && <>
          <span className="onboarding-icon"><Sparkles /></span>
          <span className="eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title}</h1><p>{copy.lead}</p>
          <div className="welcome-features">
            <article><ShieldCheck /><span>{copy.private}</span></article>
            <article><BookOpenCheck /><span>{copy.offline}</span></article>
            <article><Check /><span>{copy.flexible}</span></article>
          </div>
          {HOSTED_WEB ? <div className="onboarding-account-panel">
            <p>{language==='ru'?'Web Beta: создай локальный профиль. Облачный вход и синхронизация на этом сайте пока не подключены.':language==='uk'?'Web Beta: створи локальний профіль. Хмарний вхід і синхронізацію на цьому сайті поки не підключено.':'Web Beta: create a local profile. Cloud sign-in and syncing are not configured on this site yet.'}</p>
            <button type="button" className="onboarding-primary" onClick={() => { setGoogleLogin(null); setStep(1) }}>{copy.localContinue}<ArrowRight size={17}/></button>
          </div> : <div className="onboarding-account-panel">
            <div className="onboarding-auth-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={authMode === 'register'} className={authMode === 'register' ? 'active' : ''} onClick={() => { setAuthMode('register'); setGoogleError('') }}><UserPlus size={16} />{copy.register}</button>
              <button type="button" role="tab" aria-selected={authMode === 'login'} className={authMode === 'login' ? 'active' : ''} onClick={() => { setAuthMode('login'); setGoogleError('') }}><LogIn size={16} />{copy.login}</button>
            </div>
            <p className="onboarding-auth-lead">{authMode === 'register' ? copy.registerLead : copy.loginLead}</p>
            {authMode === 'register' && <div className="onboarding-policy-row"><label className="onboarding-policy-acceptance"><input type="checkbox" checked={policyAccepted} onChange={(event) => { setPolicyAccepted(event.target.checked); setGoogleError('') }} /><span>{ru ? 'Я ознакомился с правилами и политикой приватности' : 'Я ознайомився з правилами та політикою приватності'}</span></label><button type="button" className="onboarding-policy-link" onClick={() => setPolicyOpen(true)}>{ru ? 'Условия и политика приватности' : 'Умови та політика приватності'}</button></div>}
            <div className="onboarding-provider-row">
              <button type="button" className="auth-provider-button google" aria-label="Google" title="Google" disabled={googleBusy || (authMode === 'register' && !policyAccepted)} onClick={() => void continueWithGoogle()}><AuthProviderLogo provider="google" size={22} /></button>
              {availableAccountProviders().map(provider => <button key={provider.id} type="button" className={`auth-provider-button ${provider.id}`} aria-label={provider.name} title={provider.name} disabled={googleBusy || (authMode === 'register' && !policyAccepted)} onClick={() => void continueWithProvider(provider.id)}><AuthProviderLogo provider={provider.id} size={22} /></button>)}
            </div>
            <span className="auth-divider">Email</span>
            <form className="onboarding-email-auth" onSubmit={submitEmailAccount}>
              <label><Mail size={15} /><input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="name@example.com" autoComplete="email" required /></label>
              <input type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder={ru ? 'Пароль · минимум 8 символов' : 'Пароль · щонайменше 8 символів'} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} minLength={8} required />
              <button className="onboarding-primary" disabled={googleBusy || (authMode === 'register' && !policyAccepted)}>{googleBusy ? (ru ? 'Подождите…' : 'Зачекайте…') : copy.emailContinue}<ArrowRight size={17} /></button>
            </form>
            {authMode === 'login' && <button className="cloud-password-reset" type="button" disabled={googleBusy} onClick={() => setResetOpen(true)}>{ru ? 'Забыли пароль?' : 'Забули пароль?'}</button>}
            {authMode === 'register' && <button className="onboarding-local-button" type="button" disabled={googleBusy} onClick={() => { setGoogleLogin(null); setStep(1) }}>{copy.localContinue}</button>}
            <small><ShieldCheck size={13} />{ru ? 'Для входа и синхронизации. Показаны только подключённые способы для этого устройства.' : 'Для входу й синхронізації. Показано лише підключені способи для цього пристрою.'}</small>
            {googleError && <p className="form-error">{googleError}</p>}
          </div>}
        </>}

        {step === 1 && <>
          <span className="onboarding-icon"><UserRound /></span>
          <span className="eyebrow">02 · {copy.profile}</span>
          <h1>{copy.profile}</h1><p>{copy.profileLead}</p>
          <div className="setup-fields">
            <label><span>{copy.name}</span><input ref={nameInputRef} name="profile-name" type="text" autoFocus autoComplete="name" value={name} onInput={(event) => setName(event.currentTarget.value)} placeholder={copy.placeholder} /></label>
            {googleLogin && <label><span>{copy.username}</span><div className={`onboarding-username-input status-${usernameStatus}`}><b>@</b><input name="profile-username" type="text" autoComplete="username" value={username} onInput={(event) => setUsername(event.currentTarget.value.toLocaleLowerCase().replace(/^@/, '').slice(0, 30))} placeholder="username" minLength={3} maxLength={30} />{usernameStatus === 'checking' && <LoaderCircle className="username-status-icon spinning" size={18} />}{usernameStatus === 'available' && <CheckCircle2 className="username-status-icon" size={18} />}{(usernameStatus === 'invalid' || usernameStatus === 'taken') && <XCircle className="username-status-icon" size={18} />}</div><small className={`username-status-message status-${usernameStatus}`} aria-live="polite">{usernameMessage || copy.usernameHint}</small></label>}
            <div className="onboarding-class-row">
              <label><span>{copy.grade}</span><select className="setup-select" aria-label={copy.grade} value={grade} onChange={e=>{const item=Number(e.currentTarget.value);setGrade(item);if(item!==8)setIncludeBooks(false);setHiddenSubjectIds([])}}>{Array.from({length:11},(_,i)=>i+1).map(item=><option key={item} value={item}>{item}</option>)}</select></label>
              <label><span>{copy.classLetter}</span><input name="class-letter" type="text" autoComplete="off" value={classLetter} onInput={(event) => setClassLetter(event.currentTarget.value)} placeholder={copy.classPlaceholder} maxLength={2} list="class-letter-options" /><datalist id="class-letter-options">{CLASS_LETTERS.map((letter) => <option value={letter} key={letter} />)}</datalist></label>
            </div>
            <small className="setup-hint">{copy.gradeHint}</small>
            <div className="onboarding-profile-details">
              <ProfileAgeFields birthDate={birthDate} ageCategory={ageCategory} language={language} onChange={(date, category) => { setBirthDate(date); setAgeCategory(category) }} />
            </div>
            <details className="onboarding-optional"><summary>{ru?'Дополнительно · можно настроить позже':'Додатково · можна налаштувати пізніше'}</summary><div className="onboarding-profile-details">
              <label><span>{copy.gender}</span><select className="setup-select" value={gender} onChange={(event) => setGender(event.target.value as UserGender | '')}>
                <option value="">{copy.skipGender}</option>
                <option value="boy">{copy.boy}</option>
                <option value="girl">{copy.girl}</option>
              </select></label>
            </div>
            <div className="onboarding-preferences-row">
              <label><span>{copy.language}</span><select className="setup-select" value={language} onChange={(event) => setLanguage(event.target.value as Language)}>{LANGUAGE_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label>
              <div><span>{copy.theme}</span><div className="setup-segment"><button type="button" className={theme === 'light' ? 'active' : ''} onClick={(event) => changeThemeWithCircle('light', setTheme, event)}>{copy.light}</button><button type="button" className={theme === 'dark' ? 'active' : ''} onClick={(event) => changeThemeWithCircle('dark', setTheme, event)}>{copy.dark}</button></div></div>
            </div>
            </details>
          </div>
          {googleError && <p className="form-error">{googleError}</p>}
          <div className="onboarding-actions"><button className="secondary-button" onClick={() => setStep(0)}><ArrowLeft size={17} />{copy.back}</button><button className="onboarding-primary" disabled={!name.trim() || Boolean(googleLogin && usernameStatus !== 'available')} onClick={() => void continueFromProfile()}>{copy.next}<ArrowRight size={18} /></button></div>
        </>}

        {step === 2 && <>
          <span className="onboarding-icon"><Tags /></span><span className="eyebrow">03 · {copy.subjectsTitle}</span><h1>{copy.subjectsTitle}</h1><p>{copy.subjectsLead}</p>
          <div className="subject-select-actions"><button className="secondary-button" onClick={() => setHiddenSubjectIds([])}>{copy.selectAll}</button><button className="secondary-button" onClick={() => setHiddenSubjectIds(availableSubjects.map((subject) => subject.id))}>{copy.deselectAll}</button></div>
          <div className="subject-select-grid">{availableSubjects.map((subject) => { const hidden = hiddenSubjectIds.includes(subject.id); return <button key={subject.id} className={`subject-select-chip ${hidden ? '' : 'selected'}`} onClick={() => toggleSubject(subject.id)} style={{ '--chip-color': subject.color } as CSSProperties}><span className="chip-dot" /><span>{ru ? subject.nameRu : subject.nameUk}</span>{!hidden && <Check size={14} />}</button> })}</div>
          <div className="onboarding-actions"><button className="secondary-button" onClick={() => setStep(1)}><ArrowLeft size={17} />{copy.back}</button><button className="onboarding-primary" onClick={() => setStep(3)}>{copy.next}<ArrowRight size={18} /></button></div>
        </>}

        {step === 3 && <>
          <span className="onboarding-icon"><Globe2 /></span><span className="eyebrow">04 · {copy.extras}</span><h1>{copy.extras}</h1><p>{copy.extrasLead}</p>
          <div className="setup-options">
            <label className={includeSources ? 'selected' : ''}><input type="checkbox" checked={includeSources} onChange={(event) => setIncludeSources(event.target.checked)} /><span className="option-check"><Check /></span><div><strong>{copy.sources}</strong><small>{copy.sourcesDetail} · {copy.optional}</small><div className="source-mini-list">{DEFAULT_GDZ_SOURCE_TEMPLATES.map((source) => <i style={{ '--source-color': source.brandColor } as CSSProperties} key={source.key}>{source.name}</i>)}</div></div></label>
            {BUNDLED_BOOKS_AVAILABLE && grade === 8
              ? <label className={includeBooks ? 'selected' : ''}><input type="checkbox" checked={includeBooks} onChange={(event) => setIncludeBooks(event.target.checked)} /><span className="option-check"><Check /></span><div><strong>{copy.books}</strong><small>{copy.booksDetail} · {copy.optional}</small></div></label>
              : <p className="setup-note">{copy.bundledOnly}</p>}
          </div>
          {googleError && <p className="form-error" role="alert">{googleError}</p>}
          <div className="onboarding-actions"><button className="secondary-button" disabled={saving || Boolean(unfinishedProfile.current)} onClick={() => setStep(2)}><ArrowLeft size={17} />{copy.back}</button><button className="onboarding-primary" disabled={saving} onClick={finish}>{saving ? copy.saving : copy.finish}<ArrowRight size={18} /></button></div>
        </>}
      </motion.section>
    </AnimatePresence>
    <Modal open={cloudProfilesOpen} onClose={() => !googleBusy && setCloudProfilesOpen(false)} title={copy.googleProfiles}>
      <div className="cloud-profile-picker onboarding-cloud-picker">
        <p>{ru ? 'Выберите существующий профиль или создайте отдельный новый профиль.' : 'Оберіть наявний профіль або створіть окремий новий профіль.'}</p>
        {googleLogin?.profiles.map((profile) => <button type="button" key={profile.id} disabled={googleBusy} onClick={() => void restoreGoogleProfile(profile.id)}><span><strong>{profile.name}</strong><small>{new Intl.DateTimeFormat(ru ? 'ru-RU' : 'uk-UA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(profile.updatedAt))}</small></span><Download size={17} /></button>)}
        <button type="button" className="onboarding-new-cloud-profile" disabled={googleBusy} onClick={createAnotherGoogleProfile}><span><strong>{copy.googleNew}</strong><small>{ru ? 'Настроить имя, класс и предметы отдельно' : 'Налаштувати ім’я, клас і предмети окремо'}</small></span><Plus size={17} /></button>
        {googleError && <p className="form-error">{googleError}</p>}
      </div>
    </Modal>
    <footer>Studelyx · Offline first · 1–11 клас</footer>
    <Modal open={policyOpen} onClose={() => setPolicyOpen(false)} title={ru ? 'Приватность и правила сообщества' : 'Приватність і правила спільноти'} wide><SocialPolicyDraft ru={ru} /></Modal>
    {resetOpen && <PasswordResetDialog language={language} initialEmail={authEmail} onClose={() => setResetOpen(false)} />}
  </main>
}
