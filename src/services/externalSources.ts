import { db } from '../database/db'
import { isGdzCatalogPlaceholder, planDefaultGdzBooks, DEFAULT_GDZ_SOURCE_TEMPLATES, GDZONLINE_CATALOG_URL } from '../data/gdzCatalog'
import type { Book, GdzBook, GdzSource } from '../types'
import { gdzEditionForUrl, editionMatchesBook, gdzHost, gdzResourceKind } from '../data/gdzEditions'
import { requireParentalFeature } from './parentalControl'
import { useAppStore } from '../store/useAppStore'

export { DEFAULT_GDZ_SOURCE_TEMPLATES, GDZONLINE_CATALOG_URL }

const KNOWN_BOOKS: Record<string, Pick<GdzBook, 'title' | 'author' | 'imageBaseUrl' | 'pageCount' | 'displayMode'>> = {
  'https://gdzonline.net/848-algebra-8-ister.html': {
    title: 'Алгебра 8 клас — Істер (2025)',
    author: 'О. С. Істер',
    imageBaseUrl: 'https://gdzonline.net/uploads/book/8-algebra-ister/',
    pageCount: 60,
    displayMode: 'exercises',
  },
}

export function normalizeHttpUrl(value: string) {
  const input=value.trim()
  // Add a scheme only to a host-like value, never to javascript:/data:/file:.
  const candidate=/^[a-z][a-z\d+.-]*:/i.test(input)?input:'https://'+input
  try {
    const url=new URL(candidate)
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password||!url.hostname)throw new Error()
    return url.href
  }catch{throw new Error('Посилання: лише http(s) без пароля / Ссылка: только http(s) без пароля')}
}

export function recognizeGdzBook(value: string) {
  const url = new URL(normalizeHttpUrl(value)); url.hash = ''; url.search = ''
  const normalized = url.href.replace(/\/$/, '')
  const known = KNOWN_BOOKS[normalized]
  const edition = gdzEditionForUrl(normalized)
  if (edition) return { ...known, title: edition.title, author: edition.author, editionKey: edition.key, resourceKind: edition.kind, displayMode: known?.displayMode ?? 'external' as const }
  if (known) return known

  const imageMatch = normalized.match(/^(https:\/\/gdzonline\.net\/uploads\/book\/[^/]+\/)\d+-page-\d+\.jpg$/i)
  if (imageMatch) return { title: 'Книга з GDZ Online', imageBaseUrl: imageMatch[1], displayMode: 'pages' as const }
  return undefined
}

export function answerImageUrl(book: GdzBook, page: number) {
  if (!book.imageBaseUrl) return undefined
  return `${book.imageBaseUrl}1-page-${String(page).padStart(3, '0')}.jpg`
}

export interface GdzExerciseGroup { title: string; entries: Array<{ label: string; imageUrl: string }> }

const ISTER_EXERCISES = {
  first: ['№1–3','№4–6','№7–9','№10–11','№12–13','№14–16','№17–23','№24–25','№26–27','№28–29','№30–32','№33–35','№36–37','№38–40','№41–44','№45–47','№48–50','№51–52','№53','№54','№55–57','№58–60','№61–62','№63','№64','№65','№66','№67–68','№69','№70','№71–72','№73–74','№75','№76','№77','№78–79','№80'],
  second: ['№13.1–13.5','№13.6–13.9','№13.10–13.11','№13.12','№13.13','№13.14','№13.15','№13.16–13.19','№13.20–13.21','№13.22–13.23','№14.1–14.8','№14.9–14.12','№14.13–14.14','№14.15–14.18','№14.19–14.21','№14.22','№14.23–14.24','№14.25–14.26','№14.27–14.31','№14.32','№15.1–15.9','№15.10–15.12','№15.13–15.20','№15.21–15.25','№15.26–15.29','№16.1–16.5','№16.6–16.8','№16.9–16.11','№16.12–16.14','№16.15–16.16','№16.17–16.18','№16.19–16.21','№16.22–16.24','№16.25–16.27','№16.28–16.31','№16.32'],
}

export function exerciseGroupsForBook(book: GdzBook): GdzExerciseGroup[] {
  if (gdzEditionForUrl(book.sourceUrl)?.key !== 'algebra-ister-2025') return []
  const base = book.imageBaseUrl ?? 'https://gdzonline.net/uploads/book/8-algebra-ister/'
  return [
    { title: '§1–12', entries: ISTER_EXERCISES.first.map((label, index) => ({ label, imageUrl: `${base}1-page-${String(index + 1).padStart(3, '0')}.jpg` })) },
    { title: '§13–19', entries: ISTER_EXERCISES.second.map((label, index) => ({ label, imageUrl: `${base}1-page-${1001 + index}.jpg` })) },
  ]
}

export async function ensureSourceForUrl(userId: string, value: string) {
  const url = new URL(normalizeHttpUrl(value))
  const existing = await db.gdzSources.where('userId').equals(userId).filter((source) => gdzHost(source.baseUrl) === gdzHost(url.href)).first()
  if (existing) return existing
  const source: GdzSource = {
    id: crypto.randomUUID(),
    userId,
    name: url.hostname.replace(/^www\./, ''),
    baseUrl: `${url.protocol}//${url.hostname}/`,
    provider: gdzHost(url.href) === 'gdzonline.net' ? 'gdzonline' : gdzHost(url.href) === 'vshkole.com' ? 'vshkole' : gdzHost(url.href) === 'shkola.in.ua' ? 'shkola-in-ua' : gdzHost(url.href) === 'shkola.obozrevatel.com' ? 'obozrevatel' : 'generic',
    catalogUrl: `${url.protocol}//${url.hostname}/`,
    enabled: true,
    createdAt: new Date().toISOString(),
  }
  await db.gdzSources.add(source)
  return source
}

export async function syncDefaultGdzBooksForUser(userId: string, options: { books?: Book[]; sources?: GdzSource[] } = {}) {
  return db.transaction('rw', [db.books,db.gdzSources,db.gdzBooks], async()=>{
    const books=(await db.books.where('userId').equals(userId).toArray()).filter(book=>!options.books||options.books.some(b=>b.id===book.id))
    const sources=(await db.gdzSources.where('userId').equals(userId).toArray()).filter(source=>!options.sources||options.sources.some(s=>s.id===source.id))
    const existing=await db.gdzBooks.where('userId').equals(userId).toArray()
    const writes=planDefaultGdzBooks(userId,books,sources,existing)
    if(writes.length)await db.gdzBooks.bulkPut(writes)
    return writes.length
  })
}

export async function connectGdzBook(input: {
  userId:string;sourceUrl:string;subjectId:string;bookId?:string;title?:string;author?:string;pageCount?:number;sourceId?:string;
  displayMode?:GdzBook['displayMode'];resourceKind?:GdzBook['resourceKind']
}) {
  const sourceUrl=normalizeHttpUrl(input.sourceUrl),edition=gdzEditionForUrl(sourceUrl),recognized=recognizeGdzBook(sourceUrl)
  const resourceKind=input.resourceKind??edition?.kind??'textbook'
  if(!['textbook','workbook'].includes(resourceKind)||(input.displayMode&&!['pages','exercises','external'].includes(input.displayMode)))throw new Error('Невідомий формат / Неизвестный формат')
  if(edition&&resourceKind!==edition.kind)throw new Error('Посилання веде до іншого типу посібника / Ссылка ведёт к другому типу пособия')
  if(input.pageCount!==undefined&&(!Number.isInteger(input.pageCount)||input.pageCount<1||input.pageCount>2000))throw new Error('Кількість сторінок: 1–2000 / Число страниц: 1–2000')
  requireParentalFeature(input.userId,'onlineAnswers')
  return db.transaction('rw',[db.books,db.subjects,db.gdzSources,db.gdzBooks],async()=>{
    if(useAppStore.getState().userId!==input.userId)throw new Error('Профіль змінено / Профиль изменён')
    if(!await db.subjects.get(input.subjectId))throw new Error('Предмет не знайдено / Предмет не найден')
    const linked=input.bookId?await db.books.get(input.bookId):undefined
    if(input.bookId&&(!linked||linked.userId!==input.userId||linked.subjectId!==input.subjectId))throw new Error('Невірний підручник або профіль / Неверный учебник или профиль')
    if(edition&&(edition.subjectId!==input.subjectId||(linked&&!editionMatchesBook(edition,linked))))throw new Error('Автор або рік не відповідає підручнику / Автор или год не соответствует учебнику')
    const source=input.sourceId?await db.gdzSources.get(input.sourceId):await ensureSourceForUrl(input.userId,sourceUrl)
    if(!source||source.userId!==input.userId||!source.enabled)throw new Error('Джерело недоступне або вимкнене / Источник недоступен или выключен')
    if(gdzHost(source.baseUrl)!==gdzHost(sourceUrl))throw new Error('Сайт не відповідає джерелу / Сайт не соответствует источнику')
    const matches=await db.gdzBooks.where('userId').equals(input.userId).filter(item=>item.sourceId===source.id&&item.bookId===input.bookId&&item.subjectId===input.subjectId&&gdzResourceKind(item)===resourceKind).toArray()
    // An exact duplicate is updated; otherwise preserve independent manual references.
    const existing=matches.find(item=>item.sourceUrl===sourceUrl)??matches.find(item=>isGdzCatalogPlaceholder(item,[source])||(item.catalogEntry&&edition&&item.editionKey===edition.key))
    const record:GdzBook={id:existing?.id??crypto.randomUUID(),userId:input.userId,sourceId:source.id,subjectId:input.subjectId,bookId:input.bookId,
      title:input.title?.trim()||recognized?.title||new URL(sourceUrl).hostname,author:input.author?.trim()||recognized?.author,sourceUrl,
      imageBaseUrl:recognized?.imageBaseUrl,pageCount:recognized?.pageCount??input.pageCount,displayMode:input.displayMode??recognized?.displayMode??'external',
      editionKey:edition?.key,resourceKind,catalogEntry:false,createdAt:existing?.createdAt??new Date().toISOString()}
    if(record.title.length>300||(record.author?.length??0)>300||sourceUrl.length>2048)throw new Error('Занадто довгий текст / Слишком длинный текст')
    requireParentalFeature(input.userId,'onlineAnswers')
    if(useAppStore.getState().userId!==input.userId)throw new Error('Профіль змінено / Профиль изменён')
    await db.gdzBooks.put(record)
    return record
  })
}
