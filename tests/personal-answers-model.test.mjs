import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizeAnswerContent, readAnswerPackage, createAnswerPackage, answerFingerprint, answerRevision, localAnswerText, copyAnswerText} from '../src/services/personalAnswersModel.ts'

const content=()=>({subjectId:'algebra',exercise:'25 (1–4)',bookId:'private-book',page:12,conditionUk:'Умова',conditionRu:'Условие',answer:'$x=2$',stepsUk:['Крок 1','Крок 2'],stepsRu:['Шаг 1','Шаг 2'],explanationUk:'Пояснення',explanationRu:'Пояснение',note:'Личная заметка'})
const answer=()=>({...content(),id:'private-answer',userId:'private-profile',createdAt:'2026-09-22T12:00:00Z',viewedAt:'2026-09-22T13:00:00Z'})
const subjects=[{id:'algebra',nameUk:'Алгебра',nameRu:'Алгебра'}]
const books=[{id:'private-book',subjectId:'algebra',titleUk:'Алгебра 8',titleRu:'Алгебра 8',author:'Автор',year:2025,grade:8}]

test('text imports deduplicate attached answers, but edit revisions detect file changes',()=>{
 const original=answer(),attached={...original,attachmentIds:['file-one']},changed={...original,attachmentIds:['file-two']}
 assert.equal(answerFingerprint(original),answerFingerprint(attached))
 assert.notEqual(answerRevision(attached),answerRevision(changed))
 assert.equal(createAnswerPackage([attached],subjects,books).answers[0].attachmentIds,undefined)
 assert.equal(readAnswerPackage([attached]).answers[0].attachmentIds,undefined)
 for(const attachmentIds of ['bad',[''],Array(11).fill('file')])assert.throws(()=>normalizeAnswerContent({...content(),attachmentIds}))
})

test('only subject, exercise and answer required; all output fields are allowlisted',()=>{
 const row=normalizeAnswerContent({subjectId:' algebra ',exercise:' 12 ',answer:' 2 ',userId:'attacker',id:'existing',evil:'x'})
 assert.equal(row.subjectId,'algebra');assert.equal(row.exercise,'12');assert.equal(row.answer,'2')
 assert.deepEqual(row.stepsUk,[]);assert.equal(row.explanationRu,'');assert.equal(row.userId,undefined);assert.equal(row.evil,undefined)
 for(const patch of [{answer:' '},{subjectId:''},{exercise:''},{page:0},{page:1.5},{page:100001},{page:true},{page:null},{stepsUk:'not array'},{stepsRu:[{}]},{note:'x'.repeat(10001)},{conditionUk:{}}])assert.throws(()=>normalizeAnswerContent({...content(),...patch}))
})
test('export replaces internal IDs, preserves separate language text, steps and notes',()=>{
 const pkg=createAnswerPackage([answer()],subjects,books),serialized=JSON.stringify(pkg)
 assert.equal(pkg.answers[0].subjectId,'s1');assert.equal(pkg.answers[0].bookId,'b1')
 for(const privateText of ['private-profile','private-answer','private-book','viewedAt','createdAt'])assert.ok(!serialized.includes(privateText))
 assert.equal(pkg.answers[0].note,'Личная заметка');assert.equal(pkg.answers[0].explanationUk,'Пояснення')
 const parsed=readAnswerPackage(pkg);assert.equal(parsed.legacy,false);assert.deepEqual(parsed.answers[0].stepsRu,['Шаг 1','Шаг 2'])
})
test('legacy arrays strip ownership and retain book reference only for explicit remapping',()=>{
 const parsed=readAnswerPackage([answer()])
 assert.equal(parsed.legacy,true);assert.equal(parsed.subjects[0].id,'algebra');assert.equal(parsed.books[0].id,'private-book')
 assert.equal(parsed.answers[0].userId,undefined);assert.equal(parsed.answers[0].id,undefined)
})
test('invalid versions, malformed rows and unresolved or duplicate keys are rejected as a whole',()=>{
 for(const input of [null,{},[],[content(),null],Array(501).fill(content()),{format:'studelyx-answers',version:2,answers:[content()]}])assert.throws(()=>readAnswerPackage(input))
 const pkg=createAnswerPackage([answer()],subjects,books)
 for(const edit of [p=>p.subjects.splice(0),p=>p.books.splice(0),p=>p.subjects.push({...p.subjects[0]}),p=>p.books[0].subjectId='missing',p=>p.answers[0].stepsUk=Array(101).fill('step')]){const bad=structuredClone(pkg);edit(bad);assert.throws(()=>readAnswerPackage(bad))}
})
test('fingerprint ignores read metadata, while edit revision tracks changed content',()=>{
 const original=answer(),read={...original,viewedAt:'now'}
 assert.equal(answerFingerprint(original),answerFingerprint(read));assert.equal(answerRevision(original),answerRevision(read))
 assert.notEqual(answerRevision(original),answerRevision({...original,note:'new note'}))
 assert.notEqual(answerRevision(original),answerRevision({...original,updatedAt:'now'}))
})
test('copy uses independent steps and explanation and falls back to available language',()=>{
 const row=answer(),copied=copyAnswerText(row,true)
 assert.match(copied,/1\. Шаг 1\n2\. Шаг 2/);assert.match(copied,/Пояснение/);assert.match(copied,/Личная заметка/)
 assert.equal(localAnswerText({...row,conditionRu:'',stepsRu:[],explanationRu:''},true).condition,'Умова')
 assert.deepEqual(localAnswerText({...row,stepsRu:[]},true).steps,['Крок 1','Крок 2'])
})
