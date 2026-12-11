import type { Book, GdzBook } from '../types/index.ts'

export interface GdzEdition {
  key: string; subjectId: string; title: string; author: string; year: number; grade: number;
  kind: 'textbook' | 'workbook'; bookAuthors: string[]; url: string;
}
// Metadata checked 2026-09-10; see docs/GDZ-SOURCES-A55-2026-09-10.md.
// Geography is deliberately excluded until the source's conflicting authorship is resolved.
export const GDZ_EDITIONS: GdzEdition[] = [
  {key:'algebra-ister-2025',subjectId:'algebra',title:'Алгебра — Істер (2025)',author:'О. С. Істер',bookAuthors:['істер','истер','ister'],grade:8,year:2025,kind:'textbook',url:'https://gdzonline.net/848-algebra-8-ister.html'},
  {key:'geometry-ister-2025',subjectId:'geometry',title:'Геометрія — Істер (2025)',author:'О. С. Істер',bookAuthors:['істер','истер','ister'],grade:8,year:2025,kind:'textbook',url:'https://gdzonline.net/647-geomeriya-8-klas-ister.html'},
  {key:'uk-language-zabolotnyi-2025',subjectId:'uk-language',title:'Українська мова — Заболотний (2025)',author:'О. В. Заболотний',bookAuthors:['заболотний','заболотный','zabolotnyi'],grade:8,year:2025,kind:'textbook',url:'https://gdzonline.net/651-ukrainska-mova-8-klas-zabolotnyy.html'},
  {key:'english-styring-2025',subjectId:'english',title:'Англійська мова — Styring (2025)',author:'James Styring',bookAuthors:['styring','стайрінг','стайринг','старінг'],grade:8,year:2025,kind:'textbook',url:'https://vshkole.com/8-klass/reshebniki/anglijska-mova/dzhejms-stajring-2025'},
  {key:'english-jones-workbook-2025',subjectId:'english',title:'Англійська мова — Jones, Workbook (2025)',author:'Gareth Jones',bookAuthors:['styring','стайрінг','стайринг','старінг'],grade:8,year:2025,kind:'workbook',url:'https://gdzonline.net/902-english-8-jones-workbook.html'},
  {key:'physics-bariakhtar-2025',subjectId:'physics',title:'Фізика — Бар’яхтар (2025)',author:'В. Г. Бар’яхтар',bookAuthors:['баряхтар','bariakhtar','baryahtar'],grade:8,year:2025,kind:'textbook',url:'https://gdzonline.net/652-baryahtar-fizyka-8-klas.html'},
  {key:'chemistry-grygorovych-2025',subjectId:'chemistry',title:'Хімія — Григорович (2025)',author:'О. В. Григорович',bookAuthors:['григорович','григоровіч','grygorovych'],grade:8,year:2025,kind:'textbook',url:'https://gdzonline.net/654-himiya-grygorovych-8-klas.html'},
  {key:'history-ua-shchupak-2025',subjectId:'history-ua',title:'Історія України — Щупак (2025)',author:'І. Я. Щупак',bookAuthors:['щупак','shchupak','schupak'],grade:8,year:2025,kind:'textbook',url:'https://gdzonline.net/910-istoriia-ukrainy-8-klas-shchupak.html'},
  {key:'world-history-shchupak-2025',subjectId:'world-history',title:'Всесвітня історія — Щупак (2025)',author:'І. Я. Щупак',bookAuthors:['щупак','shchupak','schupak'],grade:8,year:2025,kind:'textbook',url:'https://gdzonline.net/909-vsesvitnia-istoriia-8-klas-shchupak.html'},
  {key:'biology-balan-2025',subjectId:'biology',title:'Біологія — Балан (2025)',author:'П. Г. Балан',bookAuthors:['балан','balan'],grade:8,year:2025,kind:'textbook',url:'https://shkola.in.ua/3268-hdz-biolohiia-8-klas-balan.html'},
]

const normalizeAuthor = (value:string) => value.toLocaleLowerCase().replace(/['’ʼ`]/g,'')
export function editionMatchesBook(edition:GdzEdition, book:Book) {
  const words=normalizeAuthor(book.author??'').split(/[^\p{L}\p{N}]+/u)
  return book.subjectId===edition.subjectId && book.grade===edition.grade && book.year===edition.year && edition.bookAuthors.some(author=>words.includes(normalizeAuthor(author)))
}
export function safeGdzUrl(value:string):string|undefined {
  try { const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:undefined }catch{return undefined}
}
export function gdzHost(value:string) {
  const safe=safeGdzUrl(value);return safe?new URL(safe).hostname.replace(/^www\./,''):''
}
export function gdzEditionForUrl(value:string) {
  const safe=safeGdzUrl(value);if(!safe)return undefined
  const url=new URL(safe);url.hash='';url.search=''
  return GDZ_EDITIONS.find(edition=>edition.url===url.href)
}
export const gdzResourceKind=(item:GdzBook) => item.resourceKind??gdzEditionForUrl(item.sourceUrl)?.kind??'textbook'
