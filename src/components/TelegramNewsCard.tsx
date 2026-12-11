import { Activity, AlertTriangle, Bot, Check, ExternalLink, Eye, EyeOff, RefreshCw, Save, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../database/db'
import { diagnoseTelegramNews, disconnectTelegramNews, getTelegramNewsState, listTelegramChats, saveTelegramNewsConfig, telegramNewsAvailable, type TelegramChat, type TelegramDiagnostics, type TelegramNewsState } from '../services/telegramNews'
import type { Language } from '../types'

export function TelegramNewsCard({ userId, language, onMessage }: { userId: string; language: Language; onMessage: (message: string) => void }) {
  const ru = language === 'ru'
  const available = telegramNewsAvailable()
  const [state, setState] = useState<TelegramNewsState | null>(null)
  const [chats, setChats] = useState<TelegramChat[]>([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const pending = useRef(false)
  const [token, setToken] = useState('')
  const [teacherUsername, setTeacherUsername] = useState('')
  const [error, setError] = useState('')
  const [chatId, setChatId] = useState('')
  const [diagnostics, setDiagnostics] = useState<TelegramDiagnostics | null>(null)
  const [showToken, setShowToken] = useState(false)
  const [sharedSpaceId, setSharedSpaceId] = useState('')
  const sharedSpaces = useLiveQuery(
    () => db.spaces.where('userId').equals(userId).filter((space) => space.role === 'owner' || space.role === 'teacher').toArray(),
    [userId],
    [],
  )
  useEffect(() => {
    let active = true
    setLoading(true)
    void getTelegramNewsState().then(next => {
      if (!active) return
      setState(next); setChatId(next.chatId); setSharedSpaceId(next.sharedSpaceId)
      setTeacherUsername(next.teacherUsername ? '@' + next.teacherUsername.replace(/^@/, '') : '')
    }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : String(reason)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId])

  const run = async (action: () => Promise<void>) => {
    if (pending.current || loading) return
    pending.current = true; setBusy(true); setError('')
    try { await action() }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { pending.current = false; setBusy(false) }
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await run(async () => {
      const next = await saveTelegramNewsConfig({ token: token.trim() || undefined, chatId, teacherUsername: teacherUsername.trim(), sharedSpaceId })
      setState(next); setToken(''); setShowToken(false); setDiagnostics(null)
      onMessage(ru ? 'Настройки Telegram сохранены' : 'Налаштування Telegram збережено')
      // Saving and checking are distinct outcomes: a failed check must not claim
      // that the successfully saved connection was rolled back.
      try { setDiagnostics(await diagnoseTelegramNews()) }
      catch { setError(ru ? 'Настройки сохранены, но проверка связи не удалась. Нажмите «Проверить», чтобы повторить.' : 'Налаштування збережено, але перевірка зв’язку не вдалася. Натисніть «Перевірити», щоб повторити.') }
    })
  }
  const findChats = async () => {
    await run(async () => { const items = await listTelegramChats(); setChats(items); if (!chatId && items.length === 1) setChatId(items[0].id); if (!items.length) setError(ru ? 'Группы пока не найдены. Добавьте бота, отключите Privacy Mode и отправьте новое обычное сообщение.' : 'Групи поки не знайдено. Додайте бота, вимкніть Privacy Mode й надішліть нове звичайне повідомлення.') })
  }
  const check = async () => {
    await run(async () => { setDiagnostics(await diagnoseTelegramNews()) })
  }
  const disconnect = async () => {
    if (pending.current || loading || !confirm(ru ? 'Отключить Telegram от новостей?' : 'Відключити Telegram від новин?')) return
    await run(async () => {
      await disconnectTelegramNews()
      setState({configured:false,chatId:'',teacherUsername:'',botUsername:'',sharedSpaceId:''})
      setToken(''); setShowToken(false); setTeacherUsername(''); setChatId(''); setSharedSpaceId(''); setChats([]); setDiagnostics(null)
      onMessage(ru ? 'Telegram отключён' : 'Telegram відключено')
    })
  }

  return <section className="settings-card card telegram-news-card">
    <header><span className="telegram-mark"><Bot size={19} /></span><div><h2>{ru ? 'Новости из Telegram' : 'Новини з Telegram'}</h2><p>{ru ? 'Сообщения учителя из школьной группы' : 'Повідомлення вчителя зі шкільної групи'}</p></div></header>
    {!available ? <div className="teams-setup-note"><Bot size={18} /><div><strong>{ru ? 'Нужна версия Studelyx для Windows' : 'Потрібна версія Studelyx для Windows'}</strong><p>{ru ? 'Токен бота хранится в защищённом хранилище компьютера.' : 'Токен бота зберігається в захищеному сховищі комп’ютера.'}</p></div></div> : <>
      <details className="telegram-guide"><summary>{ru ? 'Как подключить школьную группу' : 'Як підключити шкільну групу'}</summary>
      <ol className="telegram-steps"><li>{ru ? 'Создайте отдельного бота через @BotFather и вставьте токен.' : 'Створіть окремого бота через @BotFather і вставте токен.'}</li><li>{ru ? 'В @BotFather выполните /setprivacy → выберите бота → Disable.' : 'У @BotFather виконайте /setprivacy → оберіть бота → Disable.'}</li><li>{ru ? 'Добавьте бота в группу, затем отправьте новое обычное сообщение.' : 'Додайте бота до групи, потім надішліть нове звичайне повідомлення.'}</li><li>{ru ? 'Нажмите «Найти группы», выберите группу, сохраните и проверьте.' : 'Натисніть «Знайти групи», оберіть групу, збережіть і перевірте.'}</li></ol>
      <p className="telegram-description"><a href="https://core.telegram.org/bots/faq#what-messages-will-my-bot-get" target="_blank" rel="noreferrer">{ru ? 'Правила получения сообщений Telegram' : 'Правила отримання повідомлень Telegram'} <ExternalLink size={12} /></a></p>
      </details>
      {state?.configured && <div className="telegram-connected"><Check size={16} /><div><strong>@{state.botUsername || 'bot'}</strong><small>{state.chatId ? `${ru ? 'Группа' : 'Група'}: ${state.chatId}` : (ru ? 'Выберите группу ниже' : 'Оберіть групу нижче')}</small></div></div>}
      <form className="telegram-config-form" onSubmit={save} aria-busy={busy || loading}>
        <label><span>{ru ? 'Токен от BotFather' : 'Токен від BotFather'}</span><div className="secret-input"><input type={showToken ? 'text' : 'password'} name="token" value={token} disabled={busy || loading} autoComplete="off" onChange={event => setToken(event.target.value)} placeholder={state?.configured ? (ru ? 'Сохранён защищённо — оставьте пустым, чтобы не менять' : 'Збережено захищено — залиште порожнім, щоб не змінювати') : '123456:ABC…'} required={!state?.configured} /><button type="button" className="icon-button" disabled={busy || loading} onClick={() => setShowToken((value) => !value)} title={showToken ? (ru ? 'Скрыть' : 'Сховати') : (ru ? 'Показать' : 'Показати')}>{showToken ? <EyeOff size={15} /> : <Eye size={15} />}</button></div>{state?.configured && <small>{ru ? 'Токен уже хранится в защищённом хранилище Windows.' : 'Токен уже зберігається у захищеному сховищі Windows.'}</small>}</label>
        <label><span>{ru ? 'Username учителя (необязательно)' : 'Username вчителя (необов’язково)'}</span><input name="teacherUsername" value={teacherUsername} disabled={busy || loading} onChange={event => setTeacherUsername(event.target.value)} placeholder="@teacher" /></label>
        <label className="span-2"><span>{ru ? 'Группа или канал' : 'Група або канал'}</span><div className="telegram-chat-picker"><select name="chatId" disabled={busy || loading} value={chatId} onChange={(event) => setChatId(event.target.value)}><option value="">{ru ? 'Все доступные группы' : 'Усі доступні групи'}</option>{chats.map((chat) => <option value={chat.id} key={chat.id}>{chat.title} · {chat.id}</option>)}{state?.chatId && !chats.some((chat) => chat.id === state.chatId) && <option value={state.chatId}>{state.chatId}</option>}</select><button type="button" className="secondary-button" disabled={!state?.configured || busy} onClick={() => void findChats()}><RefreshCw className={busy ? 'spin' : ''} size={14} />{ru ? 'Найти группы' : 'Знайти групи'}</button></div></label>
        <label className="span-2"><span>{ru ? 'Общий класс Studelyx (необязательно)' : 'Спільний клас Studelyx (необов’язково)'}</span><select disabled={busy || loading} value={sharedSpaceId} onChange={(event) => setSharedSpaceId(event.target.value)}><option value="">{ru ? 'Только мой профиль' : 'Лише мій профіль'}</option>{sharedSpaces.map((space) => <option value={space.id} key={space.id}>{space.name} · {space.role === 'owner' ? (ru ? 'владелец' : 'власник') : (ru ? 'учитель' : 'вчитель')}</option>)}</select><small>{ru ? 'Новые сообщения бота будут опубликованы всем участникам выбранного класса.' : 'Нові повідомлення бота буде опубліковано для всіх учасників вибраного класу.'}</small></label>
        {diagnostics && <div className={`telegram-diagnostics span-2 ${diagnostics.ok ? 'success' : 'warning'}`}>{diagnostics.ok ? <Check size={17} /> : <AlertTriangle size={17} />}<div><strong>{diagnostics.message}</strong><small>{diagnostics.chatTitle ? `${diagnostics.chatTitle} · ` : ''}{ru ? 'получено' : 'отримано'}: ${diagnostics.totalUpdates}, ${ru ? 'подходит' : 'підходить'}: ${diagnostics.matchingMessages}</small></div></div>}
        {error && <p role="alert" className="form-error span-2">{error}</p>}
        <div className="form-actions span-2"><button className="primary-button" disabled={busy || loading}><Save size={15} />{ru ? 'Сохранить подключение' : 'Зберегти підключення'}</button>{state?.configured && <button type="button" className="secondary-button" disabled={busy || loading} onClick={() => void check()}><Activity size={15} />{ru ? 'Проверить' : 'Перевірити'}</button>}{state?.configured && <button type="button" className="secondary-button danger-soft" disabled={busy || loading} onClick={() => void disconnect()}><Trash2 size={15} />{ru ? 'Отключить' : 'Відключити'}</button>}</div>
      </form>
    </>}
  </section>
}
