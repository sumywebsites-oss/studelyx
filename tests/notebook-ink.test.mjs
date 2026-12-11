import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validStroke,validateContent,textStyle,strokeHit} from '../src/services/notebookInkModel.ts'
import {changeNotebookPages} from '../src/services/notebookPagesModel.ts'
import {weatherAtmosphere} from '../src/services/weatherAtmosphere.ts'
const stroke={id:'a',tool:'pen',width:3,color:'#123456',points:[{x:1,y:2},{x:40,y:60}]}
test('ink validation, bounds and page metadata survive moving and restore',()=>{
 assert.ok(validStroke(stroke));assert.ok(strokeHit(stroke,{x:20,y:30}));assert.equal(validStroke({...stroke,points:[{x:Infinity,y:0}]}),false)
 assert.throws(()=>validateContent({text:'',ink:[{...stroke,color:'url(x)'}],textStyle:textStyle()}))
 let n={pages:['a'],pageMeta:[{id:'p',title:'',ink:[stroke],textStyle:textStyle({italic:true})}]}
 n=changeNotebookPages(n,{type:'delete',id:'p'});n=changeNotebookPages(n,{type:'restore',id:'p'})
 assert.deepEqual(n.pageMeta[0].ink,[stroke]);assert.equal(n.pageMeta[0].textStyle.italic,true)
})
test('weather overrides season, night and expiry are deterministic',()=>{
 const now=new Date(2026,8,25,12),snapshot={code:61,night:true,at:now.getTime()}
 assert.deepEqual(weatherAtmosphere('autumn',snapshot,now),{effect:'rain',night:true})
 assert.equal(weatherAtmosphere('summer',{...snapshot,code:75},now).effect,'winter')
 assert.equal(weatherAtmosphere('winter',undefined,now).effect,'winter')
 assert.deepEqual(weatherAtmosphere('autumn',{...snapshot,at:0},now),{effect:'autumn',night:false})
})
test('eraser hits outlines, not empty bounding boxes',()=>{
 const line={...stroke,tool:'line',points:[{x:100,y:100},{x:800,y:800}]}
 assert.ok(strokeHit(line,{x:400,y:400}));assert.equal(strokeHit(line,{x:100,y:700}),false)
 for(const tool of ['rectangle','ellipse']){
   const shape={...line,tool};assert.equal(strokeHit(shape,{x:450,y:450}),false);assert.ok(strokeHit(shape,{x:800,y:450}))
 }
})
