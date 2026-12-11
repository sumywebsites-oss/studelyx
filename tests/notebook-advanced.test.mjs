import {test} from 'node:test'
import assert from 'node:assert/strict'
import {floodRegion,formatTextRuns,translateInk} from '../src/services/notebookDrawing.ts'
import {textStyle,validateContent} from '../src/services/notebookInkModel.ts'
test('format only selected characters, preserve the surrounding runs',()=>{
 const style=textStyle(),runs=formatTextRuns([{text:'До нужного слова после',style}],3,9,{italic:true})
 assert.equal(runs.map(r=>r.text).join(''),'До нужного слова после');assert.deepEqual(runs.map(r=>r.style.italic),[false,true,false]);assert.equal(runs[1].text,'нужног')
})
test('group movement is clamped, handles large point counts without spread overflow',()=>{
 const strokes=Array.from({length:80},(_,i)=>({id:String(i),tool:'pen',width:3,color:'#123456',points:Array.from({length:4000},()=>({x:i+1,y:30}))}))
 const next=translateInk(strokes,strokes.map(s=>s.id),2000,-100)
 assert.equal(next.at(-1).points[0].x,1000);assert.equal(next[0].points[0].y,0);assert.equal(strokes[0].points[0].x,1)
})
test('flood fill stops at the closed border and never spills outside',()=>{
 const w=12,h=12,data=new Uint8ClampedArray(w*h*4)
 for(let y=2;y<=9;y++)for(let x=2;x<=9;x++)if(x===2||x===9||y===2||y===9)data.set([20,20,20,255],(y*w+x)*4)
 const result=floodRegion(data,w,h,5,5);assert.equal(result.count,36);assert.equal(result.mask[0],0);assert.equal(result.minX,3);assert.equal(result.maxX,8)
})
test('layer references, pixel erasure and safe text run migration',()=>{
 const c=validateContent({text:'Hello',textStyle:textStyle(),ink:[{id:'e',tool:'erase',width:80,color:'#ffffff',layerId:'base',points:[{x:10,y:10}]}],runs:[{text:'old',style:textStyle()}]})
 assert.equal(c.runs[0].text,'Hello');assert.equal(c.layers[0].id,'base');assert.throws(()=>validateContent({...c,layers:[{id:'other',name:'2'}]}))
})
