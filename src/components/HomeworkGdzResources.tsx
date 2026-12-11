import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, BookOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import { db } from '../database/db'
import { gdzResourceKind } from '../data/gdzEditions'
import { gdzDisplayTitle, gdzTaskResources } from '../services/gdzLibrary'
import { useAppStore } from '../store/useAppStore'
import type { Homework, Language } from '../types'
import { ParentalAllowed } from './ParentalControls'
import './GdzLibrary.css'
import {useState} from 'react'
import {ExternalStudyViewer} from './ExternalStudyViewer'

type Props = { item: Homework; language: Language; onOpen?: () => void; inline?:boolean }
export function HomeworkGdzResources(props: Props) {
  const activeUser = useAppStore(s => s.userId)
  if (!props.item.bookId || activeUser !== props.item.userId) return null
  return <ParentalAllowed userId={props.item.userId} feature="onlineAnswers"><Resources key={props.item.userId + ':' + props.item.id} {...props}/></ParentalAllowed>
}
function Resources({ item, language, onOpen,inline=false }: Props) {
  const [selectedId,setSelectedId]=useState<string>()
  const data = useLiveQuery(async () => ({
    rows: await db.gdzBooks.where('userId').equals(item.userId).toArray(),
    sources: await db.gdzSources.where('userId').equals(item.userId).toArray(),
    books: await db.books.where('userId').equals(item.userId).toArray(),
  }), [item.userId])
  if (!data) return null
  const resources = gdzTaskResources(item.userId, item.bookId, item.subjectId, data.rows, data.sources, data.books)
  if (!resources.length) return null
  const ru = language === 'ru'
  const selected=resources.find(r=>r.id===selectedId)
  return <section className="hw-gdz-resources" aria-label={ru ? 'ГДЗ к учебнику задания' : 'ГДЗ до підручника завдання'}>
    <h3><BookOpen size={17}/>{ru ? 'ГДЗ к этому учебнику' : 'ГДЗ до цього підручника'}</h3>
    {resources.map(resource => <Link key={resource.id} to={'/answers?tab=online&gdz=' + encodeURIComponent(resource.id)} onClick={e=>{if(inline&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();setSelectedId(resource.id===selectedId?undefined:resource.id)}else onOpen?.()}} aria-expanded={inline?selectedId===resource.id:undefined}>
      <BookOpen size={18}/><span><strong>{gdzDisplayTitle(resource, data.books, data.sources, language)}</strong>
        <small>{gdzResourceKind(resource) === 'workbook' ? 'Workbook / Зошит' : (ru ? 'Учебник' : 'Підручник')} · {data.sources.find(s => s.id === resource.sourceId)?.name}</small>
      </span><ArrowRight size={16}/>
    </Link>)}
    {inline&&selected&&<ExternalStudyViewer key={selected.id} url={selected.sourceUrl} title={gdzDisplayTitle(selected,data.books,data.sources,language)} language={language}/>}
  </section>
}
