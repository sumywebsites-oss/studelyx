import assert from 'node:assert/strict'
import test from 'node:test'
import {snapDashboardRect} from '../src/services/dashboardGuides.ts'
const bounds={x:0,y:0,w:1000,h:800},rect={x:196,y:303,w:100,h:100}
const snap=(r,others=[],extra={})=>snapDashboardRect({rect:r,others,bounds,mode:'move',threshold:7,...extra})
test('edges, canvas centre and neighbour centres snap exactly without mutation',()=>{
 const original={...rect},anchor={x:200,y:80,w:130,h:100}
 assert.equal(snap(rect,[anchor]).rect.x,200);assert.deepEqual(rect,original)
 assert.equal(snap({...rect,x:454}).rect.x,450)
 assert.equal(snap({...rect,x:7}).rect.x,0)
 assert.equal(snap({...rect,x:215},[anchor]).rect.x,215)
 assert.equal(snap({...rect,x:214},[anchor]).rect.x,215)
})
test('same physical snap radius at different editor zoom levels',()=>{
 for(const zoom of [.25,.5,1,1.5]){
  assert.equal(snap({...rect,w:300,x:350+6/zoom},[],{threshold:7/zoom}).rect.x,350)
  assert.equal(snap({...rect,w:300,x:350+8/zoom},[],{threshold:7/zoom}).snapped.x,false)
 }
})
test('equal gaps between neighbours and continuation on either side',()=>{
 const a={x:100,y:300,w:100,h:100},b={x:600,y:300,w:100,h:100}
 const between=snap({...rect,x:354},[a,b]);assert.equal(between.rect.x,350)
 assert.equal(between.guides.filter(g=>g.kind==='gap').length,2)
 assert.deepEqual(between.guides.filter(g=>g.kind==='gap').map(g=>g.label),[150,150])
 const pair=[{...a,x:300},{...b,x:500}]
 assert.equal(snap({...rect,x:703},pair).rect.x,700)
 assert.equal(snap({...rect,x:97},pair).rect.x,100)
 assert.equal(snap({...rect,x:353,y:600},[a,b]).snapped.x,false,'unrelated row does not create gaps')
})
test('resize matches widths/heights and preserves anchored top-left',()=>{
 const r={x:400,y:300,w:103,h:97},a={x:100,y:70,w:100,h:100}
 const result=snap(r,[a],{mode:'resize'})
 assert.deepEqual(result.rect,{x:400,y:300,w:100,h:100});assert.ok(result.guides.some(g=>g.kind==='size'))
 assert.equal(snap(r,[a],{mode:'resize',minimum:{w:110,h:100}}).snapped.x,false)
})
test('never snap beyond workspace, ignore invalid anchors and use nearest candidate',()=>{
 const result=snap({...rect,x:899},[{x:904,y:300,w:10,h:100},{x:NaN,y:1,w:1,h:1}])
 assert.equal(result.rect.x,900)
 assert.equal(snap({...rect,x:196},[{x:194,y:600,w:200,h:20},{x:200,y:10,w:130,h:100}]).rect.x,194)
 assert.equal(snap(rect,[],{threshold:NaN}).guides.length,0)
})
test('card insets do not attract an edge to a competing canvas/neighbour centre',()=>{
 const limits={x:4,y:4,w:1192,h:800},other={x:404,y:200,w:192,h:100}
 const result=snap({x:409,y:4,w:192,h:100},[other],{bounds:limits})
 assert.equal(result.rect.x,404)
 const group=snap({x:410,y:4,w:392,h:100},[{x:604,y:300,w:192,h:100}],{bounds:limits})
 assert.equal(group.rect.x,404)
})
