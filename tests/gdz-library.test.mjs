import {test} from 'node:test'
import assert from 'node:assert/strict'
import {GDZ_EDITIONS, editionMatchesBook, gdzEditionForUrl, gdzHost, gdzResourceKind, safeGdzUrl} from '../src/data/gdzEditions.ts'
import {DEFAULT_GDZ_SOURCE_TEMPLATES, defaultGdzBooksForUser, isGdzCatalogPlaceholder, planDefaultGdzBooks} from '../src/data/gdzCatalog.ts'
import {gdzLibrary, gdzDisplayTitle, gdzTaskResources} from '../src/services/gdzLibrary.ts'

const uid='u',stamp='2026-09-10T00:00:00Z'
const sources=DEFAULT_GDZ_SOURCE_TEMPLATES.map(s=>({...s,id:s.key+'-'+uid,userId:uid,enabled:true,createdAt:stamp}))
const books=GDZ_EDITIONS.filter(e=>e.kind==='textbook').map(e=>({id:'bundled-'+e.subjectId+'-'+uid,userId:uid,subjectId:e.subjectId,author:e.author,year:e.year,grade:e.grade,titleUk:e.title,titleRu:'RU '+e.title}))
const generated=()=>defaultGdzBooksForUser(uid,books,sources,stamp)
const edition=key=>GDZ_EDITIONS.find(e=>e.key===key)
const book=subject=>books.find(b=>b.subjectId===subject)
const exact=subject=>generated().find(r=>r.subjectId===subject&&r.editionKey)

test('manifest: ten exact editions, English textbook and workbook distinct, geography not guessed',()=>{
 assert.equal(GDZ_EDITIONS.length,10);assert.equal(new Set(GDZ_EDITIONS.map(e=>e.url)).size,10)
 assert.equal(generated().filter(r=>r.editionKey).length,10)
 const english=generated().filter(r=>r.subjectId==='english'&&r.editionKey)
 assert.deepEqual(english.map(gdzResourceKind).sort(),['textbook','workbook'])
 assert.ok(english.every(r=>r.bookId===book('english').id))
 const geography={...books[0],id:'geo',subjectId:'geography',author:'Кобернік'}
 assert.ok(defaultGdzBooksForUser(uid,[geography],sources).every(r=>!r.editionKey&&isGdzCatalogPlaceholder(r,sources)))
 assert.equal(generated().filter(r=>r.id==='gdz-ister-algebra-u').length,1)
})
test('edition matching requires author word, year, grade and subject; known spelling variants accepted',()=>{
 const algebra=edition('algebra-ister-2025'),original=book('algebra')
 assert.equal(editionMatchesBook(algebra,original),true)
 for(const overrides of [{year:2021},{grade:7},{subjectId:'geometry'},{author:'Неістер'},{author:''}])assert.equal(editionMatchesBook(algebra,{...original,...overrides}),false)
 assert.equal(editionMatchesBook(edition('physics-bariakhtar-2025'),{...book('physics'),author:"В. Г. Бар'яхтар"}),true)
 assert.equal(editionMatchesBook(edition('english-styring-2025'),{...book('english'),author:'Старінг'}),true)
})
test('URL safety and exact identity reject scripts, credentials and lookalike hosts',()=>{
 for(const value of ['javascript:alert(1)','data:text/html,hi','file:///x','https://user:pass@example.org','not a url'])assert.equal(safeGdzUrl(value),undefined)
 const e=GDZ_EDITIONS[0]
 assert.equal(gdzEditionForUrl(e.url+'?x=1#exercise')?.key,e.key)
 assert.equal(gdzEditionForUrl(e.url.replace('gdzonline.net','gdzonline.net.fake.test')),undefined)
 assert.equal(gdzHost('https://www.gdzonline.net/path'),'gdzonline.net')
})
test('generation respects disabled/foreign sources and foreign books',()=>{
 assert.equal(defaultGdzBooksForUser(uid,books,sources.map(s=>({...s,enabled:false}))).length,0)
 assert.equal(defaultGdzBooksForUser(uid,books,sources.map(s=>({...s,userId:'other'}))).length,0)
 assert.equal(defaultGdzBooksForUser(uid,books.map(b=>({...b,userId:'other'})),sources).length,0)
})
test('legacy placeholders migrate once, retaining ids, createdAt and unrelated metadata',()=>{
 const old=generated().map(r=>r.editionKey?{...r,editionKey:undefined,resourceKind:undefined,sourceUrl:sources.find(s=>s.id===r.sourceId).catalogUrl,displayMode:'external',createdAt:'old',custom:'preserved'}:r)
 // Old English only had a textbook catalog; workbook is a new record.
 const before=old.filter(r=>!r.id.endsWith('-workbook'))
 const updates=planDefaultGdzBooks(uid,books,sources,before,stamp)
 const map=new Map(before.map(r=>[r.id,r]));updates.forEach(r=>map.set(r.id,r))
 assert.equal([...map.values()].filter(r=>r.editionKey).length,10)
 const migrated=updates.find(r=>r.subjectId==='physics')
 assert.equal(migrated.createdAt,'old');assert.equal(migrated.custom,'preserved')
 assert.deepEqual(planDefaultGdzBooks(uid,books,sources,[...map.values()],stamp),[])
})
test('migration preserves manually changed URLs, disabled rows and primary key owner collisions',()=>{
 const rows=generated(),physics=exact('physics'),manual={...physics,sourceUrl:'https://gdzonline.net/my-selected-edition',title:'Manual',catalogEntry:true}
 const previous=rows.map(r=>r.id===physics.id?manual:r)
 assert.equal(planDefaultGdzBooks(uid,books,sources,previous).length,0)
 assert.equal(isGdzCatalogPlaceholder(manual,sources),false)
 assert.equal(planDefaultGdzBooks(uid,books,sources.map(s=>({...s,enabled:false})),[]).length,0)
 const collision={...physics,userId:'other',sourceUrl:sources[0].catalogUrl}
 assert.ok(!planDefaultGdzBooks(uid,books,sources,[collision]).some(r=>r.id===collision.id))
})
test('library groups providers under one book, preserving manual priority and separate workbook',()=>{
 const rows=generated(),p=exact('physics'),manual={...p,id:'manual',catalogEntry:false,title:'My exact reference',sourceUrl:'https://gdzonline.net/own-edition'}
 const groups=gdzLibrary(uid,[...rows,manual],sources,books)
 assert.equal(groups.length,books.length+1)
 assert.equal(groups.find(g=>g.subjectId==='physics').variants[0].id,'manual')
 assert.equal(groups.filter(g=>g.subjectId==='english').length,2)
 assert.match(gdzDisplayTitle(exact('english'),books,sources,'uk'),/Workbook/)
 const generic=rows.find(r=>r.subjectId==='physics'&&!r.editionKey)
 assert.equal(gdzDisplayTitle(generic,books,sources,'ru'),book('physics').titleRu)
})
test('library excludes disabled, foreign, orphaned, unsafe, mismatched edition and mislabeled providers',()=>{
 const row=exact('physics')
 for(const changed of [{userId:'other'},{bookId:'missing'},{sourceId:'missing'},{subjectId:'algebra'},{sourceUrl:'javascript:alert(1)'},{sourceUrl:'https://fake.test/manual'},{resourceKind:'workbook'}])assert.equal(gdzLibrary(uid,[{...row,...changed}],sources,books).length,0)
 assert.equal(gdzLibrary(uid,[row],sources.map(s=>({...s,enabled:false})),books).length,0)
 assert.equal(gdzLibrary(uid,[row],sources,books.map(b=>({...b,year:2021}))).length,0)
})
test('task resources require the exact linked book and subject, exclude generic catalogs and preserve two English kinds',()=>{
 const rows=generated()
 assert.equal(gdzTaskResources(uid,undefined,'english',rows,sources,books).length,0)
 assert.equal(gdzTaskResources(uid,book('english').id,'physics',rows,sources,books).length,0)
 assert.equal(gdzTaskResources(uid,book('english').id,'english',rows,sources,books).length,2)
 assert.equal(gdzTaskResources(uid,book('physics').id,'physics',rows.filter(r=>!r.editionKey),sources,books).length,0)
 assert.equal(gdzTaskResources('other',book('english').id,'english',rows,sources,books).length,0)
})
