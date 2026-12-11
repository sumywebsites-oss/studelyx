import { useEffect, useState } from 'react'
import { collection, doc, documentId, getDocs, limit, orderBy, query, startAfter, updateDoc } from 'firebase/firestore'
import { Search, ShieldPlus } from 'lucide-react'
import { firestore } from '../services/firebase'
import { canManageAdminContent } from '../services/contentAdmin'
import { socialUserId } from '../services/ghostMode'

interface DirectoryRow { id: string; name: string; username: string; role: string; updated: string; lastSeen: string }

export function AdminDirectory({ ru }: { ru: boolean }) {
  const [rows, setRows] = useState<DirectoryRow[]>([])
  const [cursor, setCursor] = useState('')
  const [more, setMore] = useState(false)
  const [filter, setFilter] = useState('')
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [granting, setGranting] = useState('')
  const [grantError, setGrantError] = useState('')
  const roles: Record<string,string> = {user: ru ? 'Пользователь' : 'Користувач', admin: ru ? 'Администратор' : 'Адміністратор', owner: ru ? 'Владелец' : 'Власник'}
  const owner = canManageAdminContent()
  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    getDocs(query(collection(firestore, 'publicProfiles'), orderBy(documentId()), ...(cursor ? [startAfter(cursor)] : []), limit(51)))
      .then(snapshot => {
        if (!active) return
        const items = snapshot.docs.slice(0,50).map(item => {
          const p = item.data()
          return {id: item.id, name: String(p.displayName || p.username || socialUserId(item.id)), username: String(p.username || ''), role: String(p.role || 'user'), updated: String(p.updatedAt || ''), lastSeen: String(p.lastSeenAt || '')}
        })
        setRows(previous => cursor ? [...previous, ...items] : items)
        setMore(snapshot.size > 50)
      }).catch(() => {if (active) setError(ru ? 'Не удалось загрузить профили.' : 'Не вдалося завантажити профілі.')})
      .finally(() => {if (active) setLoading(false)})
    return () => {active = false}
  }, [cursor, attempt])
  const needle = filter.trim().toLocaleLowerCase()
  const visible = rows.filter(row => (!role || row.role === role) && [row.name, '@'+row.username, socialUserId(row.id)].some(value => value.toLocaleLowerCase().includes(needle)))
  async function grant(row: DirectoryRow) {
    if (!owner || row.role !== 'user' || !window.confirm((ru ? 'Назначить администратором ' : 'Призначити адміністратором ') + row.name + '?')) return
    setGranting(row.id); setGrantError('')
    try {
      const updated = new Date().toISOString()
      await updateDoc(doc(firestore,'publicProfiles',row.id), {role:'admin',updatedAt:updated})
      setRows(items => items.map(item => item.id === row.id ? {...item,role:'admin',updated} : item))
    } catch {setGrantError(ru ? 'Не удалось изменить роль.' : 'Не вдалося змінити роль.')}
    finally {setGranting('')}
  }
  return <section className="aw-list">
    <div className="aw-tools"><label className="aw-search"><Search size={16}/><input aria-label={ru ? 'Поиск профилей' : 'Пошук профілів'} placeholder={ru ? 'Имя, @username или ST-ID' : 'Ім’я, @username або ST-ID'} value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      <select aria-label={ru ? 'Роль' : 'Роль'} value={role} onChange={e=>setRole(e.target.value)}><option value="">{ru?'Все роли':'Усі ролі'}</option>{Object.entries(roles).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
    {grantError && <p role="alert">{grantError}</p>}
    <div className="aw-table-wrap"><table><thead><tr><th>{ru?'Имя':'Ім’я'}</th><th>Роль</th><th>{ru?'Обновлено':'Оновлено'}</th>{owner && <th>{ru?'Действия':'Дії'}</th>}</tr></thead>
      <tbody>{visible.map(row=><tr key={row.id}><td><strong>{row.name}</strong><small>{row.username ? '@'+row.username : socialUserId(row.id)}</small></td><td>{roles[row.role] || row.role}</td>
        <td>{Number.isFinite(Date.parse(row.updated)) ? new Date(row.updated).toLocaleDateString(ru?'ru':'uk') : '—'}</td>
        {owner && <td>{row.role==='user' && <button className="aw-icon" disabled={!!granting} onClick={()=>void grant(row)} aria-label={(ru?'Назначить администратором ':'Призначити адміністратором ')+row.name}><ShieldPlus size={16}/></button>}</td>}</tr>)}</tbody></table></div>
    {error ? <p role="alert">{error} <button className="secondary-button" onClick={()=>setAttempt(value=>value+1)}>{ru?'Повторить':'Повторити'}</button></p> : loading ? <p role="status">{ru?'Загрузка…':'Завантаження…'}</p> : !visible.length && <p>{ru?'Совпадений нет':'Збігів немає'}</p>}
    {rows.length>0 && <footer>{ru?'Загружено профилей':'Завантажено профілів'} · {rows.length}　{ru?'Активны за 30 дней':'Активні за 30 днів'} · {rows.filter(row=>Date.parse(row.lastSeen)>=Date.now()-30*86400000).length}
      {more && !error && <button className="secondary-button" disabled={loading} onClick={()=>setCursor(rows[rows.length-1].id)}>{ru?'Загрузить ещё':'Завантажити ще'}</button>}</footer>}
  </section>
}
