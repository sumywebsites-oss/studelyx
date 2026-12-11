import {test} from 'node:test'
import assert from 'node:assert/strict'
import {homeworkReferences,homeworkPages,homeworkPatch,homeworkTimeLabel,homeworkTitle,homeworkSafeUrl} from '../src/services/homeworkModel.ts'
import {homeworkCounts,homeworkRemaining,homeworkOverdue,filterHomework} from '../src/services/homeworkOverview.ts'
const item={id:'a',userId:'u',subjectId:'math',description:'Legacy title\nFull content',page:12,dueDate:'2026-09-10',status:'pending',personalNote:'Keep me',attachments:['file']}
const draft={subjectId:'math',bookId:'',title:'Cell',description:'Read',pages:'12–15, 18',paragraphs:'§4–6, §9',exercise:'2',assignedDate:'2026-09-09',dueDate:'2026-09-10',dueTime:'08:30',kind:'classwork',status:'pending',personalNote:'Note',links:[{id:'l',title:'Video',url:'https://example.org/lesson'}]}

test('homework can be saved without a title or description',()=>{
 const blank=homeworkPatch({...draft,title:'',description:'',exercise:'',pages:'',paragraphs:''})
 assert.equal(blank.description,'')
 assert.equal(homeworkTitle({...item,...blank},'ru'),'Задание без названия')
 assert.match(homeworkTitle({...item,title:'',description:'',exercise:'25'},'ru'),/25/)
 assert.throws(()=>homeworkPatch({...draft,subjectId:'',description:''}))
})
test('legacy homework is read non-destructively; ranges and paragraphs remain independent',()=>{
 const before=structuredClone(item)
 assert.equal(homeworkTitle(item),'Legacy title');assert.equal(homeworkPages(item),'12');assert.deepEqual(item,before)
 const patch=homeworkPatch(draft,item);assert.equal(patch.pages,'12–15, 18');assert.equal(patch.paragraphs,'4–6, 9');assert.equal(patch.page,12)
 assert.equal(patch.attachments,undefined);assert.equal(patch.userId,undefined)
})
test('invalid ranges, deadlines and unsafe links are rejected',()=>{
 for(const text of ['12-4','0','foo','1,,2','1-10001'])assert.throws(()=>homeworkReferences(text))
 assert.equal(homeworkReferences('4 - 6; 9'),'4–6, 9')
 for(const url of ['javascript:alert(1)','file:///secret','https://name:password@example.org','data:text/html,test'])assert.equal(homeworkSafeUrl(url),undefined)
 assert.throws(()=>homeworkPatch({...draft,dueDate:'2026-02-31'}));assert.throws(()=>homeworkPatch({...draft,dueTime:'24:00'}));assert.throws(()=>homeworkPatch({...draft,links:[{id:'l',title:'x',url:'javascript:alert(1)'}]}))
})
test('Teams source fields are never overwritten by local additions',()=>{
 const patch=homeworkPatch(draft,{...item,origin:'microsoft-teams',externalId:'source',externalDueDateTime:'2026-09-10T09:00:00Z'})
 for(const key of ['subjectId','description','dueDate','dueTime','externalId','externalDueDateTime'])assert.equal(patch[key],undefined)
 assert.equal(patch.personalNote,'Note');assert.equal(patch.pages,'12–15, 18')
})
test('debt exceptions are reversible, hidden work remains active, submitted counts agree',()=>{
 const now=new Date(2026,8,11),items=['hidden','cancelled','not-required','submitted'].map((debtDisposition,i)=>({...item,id:String(i),debtDisposition}))
 assert.ok(items.every(i=>!homeworkOverdue(i,now)));assert.equal(homeworkRemaining(items[0]),true)
 assert.deepEqual(homeworkCounts(items,now),{all:4,active:1,pending:1,progress:0,overdue:0,today:0,tomorrow:0,week:1,done:1,archived:0})
 assert.deepEqual(filterHomework(items,'done',now).map(i=>i.id),['3'])
 assert.equal(homeworkOverdue({...items[0],debtDisposition:undefined},now),true)
})
test('countdown uses days/hours/minutes then seconds, no 69-minute wall',()=>{
 const now=new Date(2026,8,9,10,0,0),task={...item,dueDate:'2026-09-09',dueTime:'11:09'}
 assert.equal(homeworkTimeLabel(task,now,'ru'),'1 ч 9 мин')
 assert.equal(homeworkTimeLabel({...task,dueTime:'10:01'},new Date(2026,8,9,10,0,26),'uk'),'34 с')
 assert.equal(homeworkTimeLabel(task,new Date(2026,8,9,12),'uk'),'Термін минув')
 assert.equal(homeworkTimeLabel({...task,status:'done'},now),'')
})
