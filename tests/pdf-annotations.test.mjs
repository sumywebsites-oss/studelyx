import {test} from 'node:test'
import assert from 'node:assert/strict'
import {applyPdfMarkChange,validPdfMark,pdfUnit} from '../src/services/pdfAnnotationsModel.ts'
import {advanceSeasonParticle,makeSeasonParticle,repelSeasonParticle} from '../src/services/seasonParticles.ts'
const mark={id:'a',page:1,kind:'pen',color:'#112233',width:3,points:[{x:.1,y:.2},{x:.3,y:.4}]}
test('PDF mark validation rejects malformed coordinates, colours and oversized notes',()=>{
 assert.ok(validPdfMark(mark));for(const update of [{page:0},{color:'url(bad)'},{width:NaN},{points:[{x:Infinity,y:0}]},{kind:'text',text:' '},{kind:'highlight',rects:[]}])assert.equal(validPdfMark({...mark,...update}),false)
 assert.equal(pdfUnit(-1),0);assert.equal(pdfUnit(2),1)
})
test('undo only touches its own IDs, preserving concurrent changes',()=>{
 const other={...mark,id:'other',page:2},added={...mark,id:'new'}
 const all=applyPdfMarkChange([mark,other],{add:[added],remove:[]})
 assert.deepEqual(applyPdfMarkChange(all,{add:[],remove:['new']}),[mark,other])
 assert.deepEqual(applyPdfMarkChange([other],{add:[mark],remove:[]}),[other,mark])
 assert.throws(()=>applyPdfMarkChange([],{add:[{...mark,page:-1}],remove:[]}))
})
test('season particles react near the cursor, damp velocity and bound time steps',()=>{
 const p=makeSeasonParticle(1000,800,()=>.5),before={...p}
 assert.equal(repelSeasonParticle(p,0,0,20,0),false)
 assert.equal(repelSeasonParticle(p,490,400,20,0),true);assert.ok(p.vx>before.vx)
 const x=p.x;advanceSeasonParticle(p,100,1000,800,'autumn');assert.ok(p.x-x<20);assert.ok(Number.isFinite(p.y))
})
