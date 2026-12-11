import type { Book, GdzBook, GdzSource } from '../types/index.ts'
import { GDZ_EDITIONS, editionMatchesBook, gdzHost, gdzResourceKind, safeGdzUrl } from './gdzEditions.ts'

export const DEFAULT_GDZ_SOURCE_TEMPLATES = [
  { key: 'gdzonline', name: 'GDZ Online', baseUrl: 'https://gdzonline.net/', catalogUrl: 'https://gdzonline.net/8_klas/', provider: 'gdzonline' as const, brandColor: '#78a92d' },
  { key: 'vshkole', name: 'Вшколе', baseUrl: 'https://vshkole.com/', catalogUrl: 'https://vshkole.com/8-klass/reshebniki', provider: 'vshkole' as const, brandColor: '#ef7d43' },
  { key: 'shkola-in-ua', name: 'Школа.in.ua', baseUrl: 'https://shkola.in.ua/hdz/', catalogUrl: 'https://shkola.in.ua/hdz/8-klas/', provider: 'shkola-in-ua' as const, brandColor: '#2f9e89' },
  { key: 'obozrevatel', name: 'Моя Школа', baseUrl: 'https://shkola.obozrevatel.com/ukr/', catalogUrl: 'https://shkola.obozrevatel.com/ukr/gdz/8klass/', provider: 'obozrevatel' as const, brandColor: '#d73a49' },
]

export const GDZONLINE_CATALOG_URL = DEFAULT_GDZ_SOURCE_TEMPLATES[0].catalogUrl

export function gdzSourceTemplatesForGrade(value: number) {
  const grade = Math.min(11, Math.max(1, Math.round(value)))
  return DEFAULT_GDZ_SOURCE_TEMPLATES.map((source) => ({
    ...source,
    catalogUrl: source.key === 'gdzonline' ? `https://gdzonline.net/${grade}_klas/`
      : source.key === 'vshkole' ? `https://vshkole.com/${grade}-klass/reshebniki`
        : source.key === 'shkola-in-ua' ? `https://shkola.in.ua/hdz/${grade}-klas/`
          : `https://shkola.obozrevatel.com/ukr/gdz/${grade}klass/`,
  }))
}

/** Only known author/year editions receive exact links; other records remain clearly marked catalogs. */
export function defaultGdzBooksForUser(userId: string, books: Book[], sources: GdzSource[], createdAt = new Date().toISOString()): GdzBook[] {
  return sources.filter(source=>source.userId===userId&&source.enabled&&gdzHost(source.baseUrl)).flatMap(source=>books.filter(book=>book.userId===userId).flatMap((book):GdzBook[]=>{
    const matches=GDZ_EDITIONS.filter(edition=>editionMatchesBook(edition,book)&&gdzHost(edition.url)===gdzHost(source.baseUrl))
    const base={userId,sourceId:source.id,subjectId:book.subjectId,bookId:book.id,catalogEntry:true,createdAt}
    const catalogId=`gdz-catalog-${source.id}-${book.id}`
    if(!matches.length)return[{...base,id:catalogId,title:book.titleUk,author:book.author,sourceUrl:source.catalogUrl??source.baseUrl,displayMode:'external' as const}]
    return matches.map(edition=>{
      const algebra=edition.key==='algebra-ister-2025'
      return {...base,id:algebra&&source.id===`gdzonline-${userId}`&&book.id===`bundled-algebra-${userId}`?`gdz-ister-algebra-${userId}`:catalogId+(edition.kind==='workbook'?'-workbook':''),
        title:edition.title,author:edition.author,sourceUrl:edition.url,editionKey:edition.key,resourceKind:edition.kind,
        displayMode:algebra?'exercises' as const:'external' as const,
        ...(algebra?{imageBaseUrl:'https://gdzonline.net/uploads/book/8-algebra-ister/',pageCount:60}:{})}
    })
  }))
}

export function isGdzCatalogPlaceholder(item:GdzBook,sources:GdzSource[]) {
  if(!item.catalogEntry)return false
  const source=sources.find(s=>s.id===item.sourceId&&s.userId===item.userId)
  const url=safeGdzUrl(item.sourceUrl)?.replace(/\/$/,'')
  return !!url&&!!source&&[source.catalogUrl,source.baseUrl].some(value=>value&&safeGdzUrl(value)?.replace(/\/$/,'')===url)
}

/** Pure, idempotent migration plan. Never repurpose an exact/user-edited URL as a generated record. */
export function planDefaultGdzBooks(userId:string,books:Book[],sources:GdzSource[],existing:GdzBook[],createdAt=new Date().toISOString()) {
  const own=existing.filter(item=>item.userId===userId),byId=new Map(existing.map(item=>[item.id,item]))
  const generated=defaultGdzBooksForUser(userId,books,sources,createdAt),writes:GdzBook[]=[]
  for(const next of generated){
    const original=byId.get(next.id)
    const exact=own.some(item=>!isGdzCatalogPlaceholder(item,sources)&&item.sourceId===next.sourceId&&item.bookId===next.bookId&&gdzResourceKind(item)===gdzResourceKind(next))
    if(exact)continue
    if(!original){writes.push(next);continue}
    if(original.userId!==userId||!isGdzCatalogPlaceholder(original,sources)||!next.editionKey)continue
    writes.push({...original,title:next.title,author:next.author,sourceUrl:next.sourceUrl,editionKey:next.editionKey,resourceKind:next.resourceKind,displayMode:next.displayMode,imageBaseUrl:next.imageBaseUrl,pageCount:next.pageCount})
  }
  return writes
}
