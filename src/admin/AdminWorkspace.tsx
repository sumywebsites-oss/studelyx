import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Activity, BellRing, Bug, CalendarClock, ChevronDown, Inbox, LogOut, Megaphone, Menu, PanelsTopLeft, ShieldCheck, Sparkles, UsersRound, Wrench } from 'lucide-react'

export const adminSections = [
  { id: 'content', uk: 'Публікації', ru: 'Публикации', icon: Megaphone, group: 0 },
  { id: 'users', uk: 'Користувачі', ru: 'Пользователи', icon: UsersRound, group: 0 },
  { id: 'support', uk: 'Звернення', ru: 'Обращения', icon: Inbox, group: 0 },
  { id: 'moderation', uk: 'Модерація', ru: 'Модерация', icon: ShieldCheck, group: 0 },
  { id: 'activity', uk: 'Активність', ru: 'Активность', icon: Activity, group: 0 },
  { id: 'debug', uk: 'Інтерфейс', ru: 'Интерфейс', icon: Bug, group: 1 },
  { id: 'notifications', uk: 'Сповіщення', ru: 'Уведомления', icon: BellRing, group: 1 },
  { id: 'reviews', uk: 'Підсумки уроків', ru: 'Итоги уроков', icon: Sparkles, group: 1 },
  { id: 'profile', uk: 'Тестовий профіль', ru: 'Тестовый профиль', icon: Wrench, group: 1 },
  { id: 'dates', uk: 'Дати й події', ru: 'Даты и события', icon: CalendarClock, group: 1 },
] as const
export type AdminSection = typeof adminSections[number]['id']

interface WorkspaceProps {
  tab: AdminSection
  ru: boolean
  owner: boolean
  onSignOut: () => void
  actions?: ReactNode
  children: ReactNode
}

export function AdminWorkspace({ tab, ru, owner, actions, children, onSignOut }: WorkspaceProps) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const previous = useRef(tab)
  const section = adminSections.find(item => item.id === tab)!
  const groups = ru ? ['Управление', 'Проверка приложения'] : ['Керування', 'Перевірка застосунку']
  const language = ru ? 'ru' : 'uk'
  useEffect(() => {
    setOpen(false)
    if (previous.current !== tab) heading.current?.focus({preventScroll: true})
    previous.current = tab
  }, [tab])
  return <div className="admin-workspace">
    <aside className="aw-rail" onKeyDown={event => {
      if (event.key === 'Escape' && open) {setOpen(false); toggle.current?.focus()}
    }}>
      <div className="aw-brand"><span className="aw-brand-icon"><PanelsTopLeft size={18}/></span><strong>Studelyx</strong><span>Admin</span></div>
      <button type="button" className="aw-menu" ref={toggle} aria-expanded={open} aria-controls="aw-navigation" onClick={() => setOpen(!open)}>
        <Menu size={17}/>{section[language]}<ChevronDown size={15}/>
      </button>
      <div className={'aw-navigation' + (open ? ' is-open' : '')} id="aw-navigation">
        <nav aria-label={ru ? 'Разделы админки' : 'Розділи адмінпанелі'}>{groups.map((label, index) => <div className="aw-group" key={label}>
          <h2>{label}</h2>{adminSections.filter(item => item.group === index && (item.id !== 'support' || owner)).map(item =>
            <Link to={'/?section=' + item.id} key={item.id} aria-current={item.id === tab ? 'page' : undefined} onClick={() => setOpen(false)}>
              <item.icon size={17} aria-hidden="true"/>{item[language]}
            </Link>)}
        </div>)}</nav>
        <button type="button" className="aw-exit" onClick={onSignOut}><LogOut size={16}/>{ru ? 'Выйти' : 'Вийти'}</button>
      </div>
    </aside>
    <main className="aw-main">
      <header className="aw-header"><div><span className="aw-context">{groups[section.group]}</span><h1 tabIndex={-1} ref={heading}>{section[language]}</h1></div>{actions}</header>
      <div className="aw-body" key={tab}>{children}</div>
    </main>
  </div>
}
