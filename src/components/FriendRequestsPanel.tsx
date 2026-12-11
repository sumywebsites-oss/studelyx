import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, Check, ChevronRight, Copy, Link2, MessagesSquare, Plus, RefreshCw, Search, ShieldAlert, UserRoundPlus, UsersRound, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { friendRequests, friendAction, socialCall, type FriendRequest, type ModerationEvent, type SocialRestriction } from '../services/socialBackend'
import { searchPublicProfiles, type PublicStudelyxProfile } from '../services/userDirectory'
import { socialUserId } from '../services/ghostMode'
import { Modal } from './Modal'
import { ProfileAvatar } from './ProfilePresence'
import './SocialPrivacy.css'

type Tab = 'friends' | 'requests' | 'add' | 'groups' | 'blocked'

export function FriendRequestsPanel({ uid, ru, friends, onChanged, onOpen, initialQuery = '' }: {
  uid: string; ru: boolean; friends: PublicStudelyxProfile[]; onChanged: () => void;
  onOpen: (profile: PublicStudelyxProfile) => void; initialQuery?: string;
}) {
  const navigate = useNavigate()
  const [requests, setRequests] = useState<FriendRequest[]>([]), [blocks, setBlocks] = useState<string[]>([])
  const [notices, setNotices] = useState<{ restrictions: SocialRestriction[]; events: ModerationEvent[] } | null>(null)
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('friends'), [query, setQuery] = useState(initialQuery), [results, setResults] = useState<PublicStudelyxProfile[]>([])
  const [copied, setCopied] = useState<'id' | 'link' | null>(null)
  const incomingCount = useMemo(() => requests.filter(item => item.to === uid).length, [requests, uid])
  const refresh = useCallback(async () => {
    const [list, state, blocked] = await Promise.all([friendRequests(), socialCall<typeof notices>('ownModeration'), socialCall<string[]>('blockedUsers')])
    return { list, state, blocked }
  }, [])
  const apply = useCallback((result: Awaited<ReturnType<typeof refresh>>) => { setRequests(result.list); setNotices(result.state); setBlocks(result.blocked); setError('') }, [])
  useEffect(() => {
    let stopped = false
    const load = () => void refresh().then(result => { if (!stopped) apply(result) }).catch(reason => { if (!stopped) setError(reason instanceof Error ? reason.message : String(reason)) })
    load(); const interval = window.setInterval(load, 60_000)
    return () => { stopped = true; window.clearInterval(interval) }
  }, [uid, refresh, apply])
  useEffect(() => { if (initialQuery) { setQuery(initialQuery); setTab('add'); setOpen(true) } }, [initialQuery])
  async function action(target: string, value: 'request' | 'accept' | 'reject' | 'cancel' | 'remove' | 'unblock') {
    setBusy(true); setError('')
    try { await friendAction(target, value); apply(await refresh()); onChanged() }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  const search = async () => {
    if (!query.trim()) return
    setBusy(true); setError('')
    try { setResults((await searchPublicProfiles(query)).filter(profile => profile.uid !== uid)) }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  const copy = async (value: string, kind: 'id' | 'link') => {
    try { await navigator.clipboard.writeText(value); setCopied(kind); window.setTimeout(() => setCopied(null), 1600) }
    catch { setError(ru ? 'Не удалось скопировать' : 'Не вдалося скопіювати') }
  }
  const id = socialUserId(uid)
  const shareLink = `${window.location.origin}${window.location.pathname}#/community?friend=${encodeURIComponent(id)}`
  const tabs: Array<[Tab, string, number?]> = [
    ['friends', ru ? 'Друзья' : 'Друзі', friends.length],
    ['requests', ru ? 'Запросы' : 'Запити', incomingCount],
    ['add', ru ? 'Добавить' : 'Додати'],
    ['groups', ru ? 'Группы' : 'Групи'],
    ['blocked', ru ? 'Чёрный список' : 'Чорний список', blocks.length],
  ]
  return <>
    <section className="card friends-hub-launcher"><button type="button" className="friends-hub-button" onClick={() => setOpen(true)}><span><UserRoundPlus size={21} />{incomingCount > 0 && <b>{incomingCount}</b>}</span><div><strong>{ru ? 'Друзья и запросы' : 'Друзі й запити'}</strong><small>{ru ? `${friends.length} друзей · код и ссылка для приглашения` : `${friends.length} друзів · код і посилання для запрошення`}</small></div></button></section>
    <Modal open={open} onClose={() => setOpen(false)} title={ru ? 'Друзья' : 'Друзі'} wide className="friends-hub-modal">
      <div className="friends-hub-layout">
      <aside className="friends-hub-sidebar"><div className="friends-hub-tabs" role="tablist" aria-orientation="vertical">{tabs.map(([value, label, count]) => <button type="button" role="tab" data-tab={value} aria-selected={tab === value} className={tab === value ? 'active' : ''} title={label} onClick={() => setTab(value)} key={value}>{value === 'friends' ? <UsersRound size={18} /> : value === 'add' ? <UserRoundPlus size={18} /> : value === 'groups' ? <MessagesSquare size={18} /> : value === 'blocked' ? <Ban size={18} /> : <RefreshCw size={18} />}<span data-short={value === 'blocked' ? 'ЧС' : label}>{label}</span>{count !== undefined && <b>{count}</b>}<ChevronRight size={15} /></button>)}</div></aside>
      <main className="friends-hub-content">
      <header className="friends-hub-content-heading"><div><h3>{tabs.find(([value]) => value === tab)?.[1]}</h3><p>{tab === 'friends' ? (ru ? 'Ваши подтверждённые друзья' : 'Ваші підтверджені друзі') : tab === 'requests' ? (ru ? 'Входящие и отправленные запросы' : 'Вхідні й надіслані запити') : tab === 'add' ? (ru ? 'Поиск, код и персональная ссылка' : 'Пошук, код і персональне посилання') : tab === 'groups' ? (ru ? 'Общие учебные пространства' : 'Спільні навчальні простори') : (ru ? 'Пользователи без доступа к вашему профилю' : 'Користувачі без доступу до вашого профілю')}</p></div>{tab !== 'add' && <button type="button" className="primary-button" onClick={() => setTab('add')}><UserRoundPlus size={16} />{ru ? 'Добавить друга' : 'Додати друга'}</button>}</header>
      {error && <p className="form-error" role="alert">{error}</p>}
      {tab === 'friends' && <div className="friends-hub-list">{friends.length ? friends.map(profile => <article key={profile.uid}><ProfileAvatar profile={profile} viewerUid={uid} ru={ru} /><div><strong>{profile.displayName}</strong><small>{profile.username ? `@${profile.username}` : (ru ? 'Без @имени' : 'Без @імені')}</small></div><button type="button" className="secondary-button" onClick={() => { setOpen(false); onOpen(profile) }}>{ru ? 'Профиль' : 'Профіль'}</button><button type="button" className="icon-button danger-soft" disabled={busy} title={ru ? 'Удалить из друзей' : 'Видалити з друзів'} onClick={() => void action(profile.uid, 'remove')}><X size={16} /></button></article>) : <p className="friends-hub-empty">{ru ? 'Здесь появятся подтверждённые друзья' : 'Тут з’являться підтверджені друзі'}</p>}</div>}
      {tab === 'requests' && <div className="friends-hub-list">{!requests.length && <p className="friends-hub-empty">{ru ? 'Новых запросов нет' : 'Нових запитів немає'}</p>}{requests.map(item => { const incoming = item.to === uid; const target = incoming ? item.from : item.to; return <article key={item.id}><UserRoundPlus size={22} /><div><strong>{incoming ? item.fromName : item.toName}</strong><small>{incoming ? (ru ? 'Хочет добавить вас' : 'Хоче додати вас') : (ru ? 'Ожидает подтверждения' : 'Очікує підтвердження')}</small></div>{incoming && <button type="button" className="primary-button" disabled={busy} onClick={() => void action(target, 'accept')}><Check size={15} />{ru ? 'Принять' : 'Прийняти'}</button>}<button type="button" className="secondary-button" disabled={busy} onClick={() => void action(target, incoming ? 'reject' : 'cancel')}><X size={15} />{incoming ? (ru ? 'Отклонить' : 'Відхилити') : (ru ? 'Отменить' : 'Скасувати')}</button></article>})}{!!notices?.events.length && <details className="moderation-own-notices"><summary><ShieldAlert size={16} />{ru ? 'Решения модерации' : 'Рішення модерації'} ({notices.events.length})</summary>{notices.events.map(item => <p key={item.id}><time>{new Date(item.createdAt).toLocaleString()}</time> · {item.kind}<br />{item.reason}{item.until && <small>{ru ? 'До: ' : 'До: '}{new Date(item.until).toLocaleString()}</small>}</p>)}</details>}</div>}
      {tab === 'add' && <div className="friends-add-tab"><section><h3>{ru ? 'Ваш код дружбы' : 'Ваш код дружби'}</h3><p>{ru ? 'Постоянный ID не является паролем. Отправьте его только тому, кого хотите добавить.' : 'Постійний ID не є паролем. Надішліть його лише тому, кого хочете додати.'}</p><div className="friend-share-row"><code>{id}</code><button type="button" className="secondary-button" onClick={() => void copy(id, 'id')}><Copy size={15} />{copied === 'id' ? (ru ? 'Скопировано' : 'Скопійовано') : (ru ? 'Копировать' : 'Копіювати')}</button></div><div className="friend-share-row"><code>{shareLink}</code><button type="button" className="secondary-button" onClick={() => void copy(shareLink, 'link')}><Link2 size={15} />{copied === 'link' ? (ru ? 'Скопировано' : 'Скопійовано') : (ru ? 'Ссылка' : 'Посилання')}</button></div></section><section><h3>{ru ? 'Найти друга' : 'Знайти друга'}</h3><div className="friend-search-row"><input value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => event.key === 'Enter' && void search()} placeholder={ru ? '@имя или ST-ID' : '@ім’я або ST-ID'} /><button type="button" className="primary-button" disabled={busy || !query.trim()} onClick={() => void search()}><Search size={16} />{ru ? 'Найти' : 'Знайти'}</button></div><div className="friends-hub-list">{results.map(profile => <article key={profile.uid}><ProfileAvatar profile={profile} viewerUid={uid} ru={ru} /><div><strong>{profile.displayName}</strong><small>{profile.username ? `@${profile.username}` : (ru ? 'Найден по ID' : 'Знайдено за ID')}</small></div><button type="button" className="primary-button" disabled={busy || friends.some(friend => friend.uid === profile.uid)} onClick={() => void action(profile.uid, 'request')}><UserRoundPlus size={15} />{friends.some(friend => friend.uid === profile.uid) ? (ru ? 'Уже друг' : 'Уже друг') : (ru ? 'Отправить запрос' : 'Надіслати запит')}</button></article>)}</div></section></div>}
      {tab === 'groups' && <div className="friends-groups-tab"><div className="friends-groups-hero"><span><MessagesSquare size={24} /></span><div><h3>{ru ? 'Учебные и семейные группы' : 'Навчальні та сімейні групи'}</h3><p>{ru ? 'Группы — отдельное общее пространство с участниками, ролями и новостями. Они не открывают личные данные и не заменяют личный чат.' : 'Групи — окремий спільний простір з учасниками, ролями й новинами. Вони не відкривають приватні дані й не замінюють особистий чат.'}</p></div></div><div className="friends-groups-actions"><button type="button" className="primary-button" onClick={() => { setOpen(false); navigate('/news?groupAction=create') }}><Plus size={16} />{ru ? 'Создать группу' : 'Створити групу'}</button><button type="button" className="secondary-button" onClick={() => { setOpen(false); navigate('/news?groupAction=join') }}><UsersRound size={16} />{ru ? 'Вступить по коду' : 'Вступити за кодом'}</button><button type="button" className="secondary-button" onClick={() => { setOpen(false); navigate('/news') }}><MessagesSquare size={16} />{ru ? 'Мои группы' : 'Мої групи'}</button></div></div>}
      {tab === 'blocked' && <div className="friends-hub-list">{blocks.length ? blocks.map(value => <article key={value}><Ban size={20} /><div><strong>{socialUserId(value)}</strong><small>{ru ? 'Не может видеть ваш профиль и отправлять запросы' : 'Не може бачити ваш профіль і надсилати запити'}</small></div><button type="button" className="secondary-button" disabled={busy} onClick={() => void action(value, 'unblock')}>{ru ? 'Разблокировать' : 'Розблокувати'}</button></article>) : <p className="friends-hub-empty">{ru ? 'Чёрный список пуст' : 'Чорний список порожній'}</p>}</div>}
      </main></div>
    </Modal>
  </>
}
