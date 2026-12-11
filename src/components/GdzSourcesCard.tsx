import { Switch } from './Switch'
import {SettingsCanvas} from './SettingsCanvas'
import { useLiveQuery } from 'dexie-react-hooks'
import { ExternalLink, Globe2, Link2, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { db } from '../database/db'
import { normalizeHttpUrl, syncDefaultGdzBooksForUser } from '../services/externalSources'
import type { GdzSource, Language } from '../types'
import { ParentalGate } from './ParentalControls'
import { moveToTrash } from '../services/trash'

export function GdzSourcesCard({ userId, language }: { userId: string; language: Language }) {
  return <ParentalGate userId={userId} feature="onlineAnswers" ru={language === 'ru'}><GdzSourcesContent userId={userId} language={language} /></ParentalGate>
}
function GdzSourcesContent({ userId, language }: { userId: string; language: Language }) {
  const sources = useLiveQuery(() => db.gdzSources.where('userId').equals(userId).toArray(), [userId]) ?? []
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState('')
  const copy = language === 'ru' ? {
    title: 'Источники ГДЗ', subtitle: 'Ссылки сохраняются только на этом устройстве', enabled: 'Источник включён', disabled: 'Источник выключен',
    add: 'Добавить источник', name: 'Название', url: 'Адрес сайта', save: 'Подключить', remove: 'Удалить источник?', invalid: 'Введите корректную ссылку http(s).',
  } : {
    title: 'Джерела ГДЗ', subtitle: 'Посилання зберігаються лише на цьому пристрої', enabled: 'Джерело ввімкнено', disabled: 'Джерело вимкнено',
    add: 'Додати джерело', name: 'Назва', url: 'Адреса сайту', save: 'Підключити', remove: 'Видалити джерело?', invalid: 'Введіть коректне посилання http(s).',
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      const baseUrl = normalizeHttpUrl(String(form.get('url')))
      const source: GdzSource = { id: crypto.randomUUID(), userId, name: String(form.get('name')).trim(), baseUrl, catalogUrl: baseUrl, provider: new URL(baseUrl).hostname.endsWith('gdzonline.net') ? 'gdzonline' : 'generic', enabled: true, createdAt: new Date().toISOString() }
      await db.gdzSources.add(source)
      await syncDefaultGdzBooksForUser(userId, { sources: [source] })
      setExpanded(false); setError(''); event.currentTarget.reset()
    } catch { setError(copy.invalid) }
  }
  const removeSource = async (sourceId: string) => {
    if (!confirm(copy.remove)) return
    await moveToTrash(userId, 'gdzSources', [sourceId], sources.find(source => source.id === sourceId)?.name ?? copy.title, language)
  }
  return <section className="settings-card card gdz-settings-card">
    <header><span><Globe2 size={19} /></span><div><h2>{copy.title}</h2><p>{copy.subtitle}</p></div></header>
    <SettingsCanvas key={userId} userId={userId} scope="sources" language={language}>
    <div data-settings-block="source-list" data-settings-title={copy.title} className="source-settings-list">{sources.map((source) => <article key={source.id}>
      <div className="source-mark"><Link2 size={16} /></div><div><strong>{source.name}</strong><a href={source.baseUrl} target="_blank" rel="noreferrer">{new URL(source.baseUrl).hostname}<ExternalLink size={12} /></a><small>{source.enabled ? copy.enabled : copy.disabled}</small></div>
      <Switch checked={source.enabled} onChange={async (event) => { const enabled = event.target.checked; await db.gdzSources.update(source.id, { enabled }); if (enabled) await syncDefaultGdzBooksForUser(userId, { sources: [{ ...source, enabled: true }] }) }} aria-label={`${language === 'ru' ? 'Использовать источник' : 'Використовувати джерело'} ${source.name}`} />
      {!source.builtIn && <button type="button" className="icon-button danger-soft" onClick={() => void removeSource(source.id)} aria-label={copy.remove}><Trash2 size={15} /></button>}
    </article>)}</div>
    <div data-settings-block="add-source" data-settings-title={copy.add}>{expanded ? <form className="source-settings-form" onSubmit={submit}><label><span>{copy.name}</span><input name="name" required placeholder="Наприклад, GDZ Online" /></label><label><span>{copy.url}</span><input name="url" type="url" required placeholder="https://…" /></label>{error && <p className="form-error">{error}</p>}<div><button type="button" className="secondary-button" onClick={() => { setExpanded(false); setError('') }}>×</button><button className="primary-button"><Plus size={15} />{copy.save}</button></div></form> : <button type="button" className="secondary-button source-add-button" onClick={() => setExpanded(true)}><Plus size={15} />{copy.add}</button>}</div>
    </SettingsCanvas>
  </section>
}
