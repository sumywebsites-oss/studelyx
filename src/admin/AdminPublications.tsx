import { useState } from 'react'
import { Check, EyeOff, FilePenLine, Megaphone, Newspaper, Rocket, Search, Trash2 } from 'lucide-react'
import type { AdminContentEntry, AdminContentStatus } from '../services/contentAdmin'

interface PublicationProps {
  items: AdminContentEntry[]
  pending: boolean
  busy: boolean
  ru: boolean
  edit: (entry: AdminContentEntry) => void
  changeStatus: (entry: AdminContentEntry, status: AdminContentStatus) => void
  remove: (entry: AdminContentEntry) => void
}
export function AdminPublications({items, pending, busy, ru, edit, changeStatus, remove}: PublicationProps) {
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState<AdminContentStatus | 'all'>('all')
  const labels = {all: ru?'Все':'Усі', published: ru?'Опубликовано':'Опубліковано', draft: ru?'Черновики':'Чернетки', hidden: ru?'Скрыто':'Приховано'}
  const types = {update: ru?'Обновление':'Оновлення', news: ru?'Новость':'Новина', announcement: ru?'Объявление':'Оголошення'}
  const needle = filter.trim().toLocaleLowerCase()
  const visible = items.filter(item => (status === 'all' || item.status === status) && [item.title,item.version,types[item.type],item.description].some(value=>value?.toLocaleLowerCase().includes(needle)))
  return <section className="aw-list">
    <div className="aw-tools"><label className="aw-search"><Search size={16}/><input type="search" value={filter} onChange={event=>setFilter(event.target.value)} aria-label={ru?'Найти публикацию':'Знайти публікацію'} placeholder={ru?'Название или версия':'Назва або версія'}/></label></div>
    <div className="aw-filters" role="group" aria-label={ru?'Статус публикации':'Стан публікації'}>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(key=><button key={key} type="button" onClick={()=>setStatus(key)} aria-pressed={key===status}>{labels[key]} <span>{pending ? '…' : key==='all' ? items.length : items.filter(item=>item.status===key).length}</span></button>)}
    </div>
    <div className="aw-table-wrap"><table><thead><tr><th>{ru?'Название':'Назва'}</th><th>Статус</th><th>{ru?'Обновлено':'Оновлено'}</th><th>{ru?'Действия':'Дії'}</th></tr></thead><tbody>
      {visible.map(item=>{
        const Icon = item.type==='update' ? Rocket : item.type==='news' ? Newspaper : Megaphone
        const published = item.status === 'published'
        const action = published ? (ru?'Скрыть':'Приховати') : (ru?'Опубликовать':'Опублікувати')
        return <tr key={item.id}><td><div className="aw-title"><span className="aw-record-icon">{item.imageData ? <img src={item.imageData} alt=""/> : <Icon size={17}/>}</span><div><strong>{item.title}</strong><small>{types[item.type]}{item.version && ' · '+item.version}</small></div></div></td>
          <td><span className={'aw-status aw-'+item.status}>{item.status==='draft' ? (ru?'Черновик':'Чернетка') : labels[item.status]}</span></td>
          <td>{Number.isFinite(Date.parse(item.updatedAt)) ? new Date(item.updatedAt).toLocaleDateString(ru?'ru':'uk') : '—'}</td>
          <td><div className="aw-actions">{[
            {label: ru?'Редактировать':'Редагувати', icon:FilePenLine, click:()=>edit(item)},
            {label:action, icon:published?EyeOff:Check, click:()=>changeStatus(item,published?'hidden':'published')},
            {label:ru?'Удалить':'Видалити', icon:Trash2, click:()=>remove(item)},
          ].map(({label,icon:Action,click})=><button className="aw-icon" key={label} type="button" title={label} aria-label={label+' · '+item.title} disabled={busy} onClick={click}><Action size={15}/></button>)}</div></td>
        </tr>
      })}</tbody></table></div>
      {pending ? <p role="status">{ru?'Загрузка публикаций…':'Завантаження публікацій…'}</p> : !visible.length && <p role="status">{items.length ? (ru?'По этому запросу ничего не найдено.':'За цим запитом нічого не знайдено.') : (ru?'Публикаций пока нет.':'Публікацій поки немає.')}</p>}
  </section>
}
