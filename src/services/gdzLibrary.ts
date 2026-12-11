import type { Book, GdzBook, GdzSource, Language } from '../types/index.ts'
import { editionMatchesBook, gdzEditionForUrl, gdzHost, gdzResourceKind, safeGdzUrl } from '../data/gdzEditions.ts'
import { isGdzCatalogPlaceholder } from '../data/gdzCatalog.ts'

export interface GdzLibraryGroup { key:string; bookId?:string; subjectId:string; kind:'textbook'|'workbook'; variants:GdzBook[] }
export function gdzLibrary(userId:string,rows:GdzBook[],sources:GdzSource[],books:Book[]) {
  const enabled=new Set(sources.filter(s=>s.userId===userId&&s.enabled&&safeGdzUrl(s.baseUrl)).map(s=>s.id)),ownBooks=new Map(books.filter(b=>b.userId===userId).map(b=>[b.id,b]))
  const groups=new Map<string,GdzLibraryGroup>()
  const rank=(item:GdzBook)=>isGdzCatalogPlaceholder(item,sources)?3:!item.catalogEntry?0:gdzEditionForUrl(item.sourceUrl)?1:2
  for(const item of rows){
    const source=sources.find(s=>s.id===item.sourceId&&s.userId===userId)
    if(item.userId!==userId||!enabled.has(item.sourceId)||!safeGdzUrl(item.sourceUrl)||!source||gdzHost(source.baseUrl)!==gdzHost(item.sourceUrl))continue
    const book=item.bookId?ownBooks.get(item.bookId):undefined
    if(item.bookId&&(!book||book.subjectId!==item.subjectId))continue
    const edition=gdzEditionForUrl(item.sourceUrl)
    if(edition&&(edition.subjectId!==item.subjectId||(book&&!editionMatchesBook(edition,book))||gdzResourceKind(item)!==edition.kind))continue
    const kind=gdzResourceKind(item),key=(book?'book:'+book.id:'url:'+item.subjectId+':'+item.sourceUrl)+':'+kind
    const group=groups.get(key)??{key,bookId:book?.id,subjectId:item.subjectId,kind,variants:[]}
    group.variants.push(item);groups.set(key,group)
  }
  for(const group of groups.values())group.variants.sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id))
  return [...groups.values()]
}
export function gdzDisplayTitle(item:GdzBook,books:Book[],sources:GdzSource[],language:Language) {
  const book=books.find(b=>b.id===item.bookId&&b.userId===item.userId)
  return book&&isGdzCatalogPlaceholder(item,sources)?(language==='ru'?book.titleRu:book.titleUk):item.title
}
export function gdzTaskResources(userId:string,bookId:string|undefined,subjectId:string,rows:GdzBook[],sources:GdzSource[],books:Book[]) {
  if(!bookId)return []
  return gdzLibrary(userId,rows,sources,books).filter(g=>g.bookId===bookId&&g.subjectId===subjectId)
    .map(g=>g.variants.find(item=>!isGdzCatalogPlaceholder(item,sources))).filter((item):item is GdzBook=>!!item)
}
