import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_DASHBOARD_PLACEMENTS as defaults, completeDashboardPlacements, DASHBOARD_MAX_HEIGHT, DASHBOARD_MIN_HEIGHT } from '../src/services/dashboardLayout.ts'
import { normalizeDashboardCanvas, resolveDashboardCanvas, moveDashboardLayer } from '../src/services/dashboardCanvas.ts'
import { createDashboardCollection, dissolveDashboardCollection, dashboardBounds, dashboardSurfaceItems, normalizeDashboardCollections, transformDashboardUnit } from '../src/services/dashboardCollections.ts'
const base=()=>normalizeDashboardCanvas({mode:'free',headerWidgets:[]})
test('oversized imported widgets and group/stack resize use the same bounded geometry',()=>{
 const inputs=Object.fromEntries(Object.keys(defaults).map(id=>[id,{x:-10,y:0,w:100,h:1000000}]))
 const normalized=completeDashboardPlacements(inputs)
 for(const id of Object.keys(defaults)){assert.equal(normalized[id].h,DASHBOARD_MAX_HEIGHT[id]);assert.equal(normalized[id].w,12);assert.equal(normalized[id].x,0)}
 for(const kind of ['group','stack']){
  const {canvas,placements}=createDashboardCollection(base(),defaults,['date','time'],kind,'bounds','Bounds')
  const large=transformDashboardUnit('date',['date','time'],placements,canvas,{h:1000000})
  for(const id of ['date','time']){assert.ok(large[id].h<=DASHBOARD_MAX_HEIGHT[id]);assert.ok(large[id].h>=DASHBOARD_MIN_HEIGHT[id])}
  assert.deepEqual(resolveDashboardCanvas(['date','time'],large,canvas),{date:large.date,time:large.time})
 }
})

test('old documents keep separate cards; malicious and duplicate membership is bounded',()=>{
 assert.deepEqual(base().collections,[])
 assert.deepEqual(normalizeDashboardCollections({items:['date']}),[])
 const collections=normalizeDashboardCollections([{id:'a',kind:'group',name:'  Morning\n widgets  ',items:['date','time','time','bad']},{id:'b',kind:'stack',items:['date','academic','homework','recent'],activeItem:'bad'},{id:'c',kind:'group',items:['time','date']},{id:'a',kind:'stack',items:['stats','today']}])
 assert.equal(collections.length,2);assert.deepEqual(collections[0].items,['date','time']);assert.equal(collections[0].name,'  Morning widgets  ')
 assert.deepEqual(collections[1].items,['academic','homework']);assert.equal(collections[1].activeItem,'academic')
})
test('group moves and scales as a rigid unit, bounded by the canvas and all member minimums',()=>{
 const initial=completeDashboardPlacements(),copy=structuredClone(initial)
 const grouped=createDashboardCollection(base(),initial,['date','time'],'group','g','Clock')
 const moved=transformDashboardUnit('date',['date','time'],initial,grouped.canvas,{x:10,y:3,w:8,h:2})
 assert.deepEqual(moved.date,{x:4,y:3,w:4,h:2});assert.deepEqual(moved.time,{x:8,y:3,w:4,h:2})
 const small=transformDashboardUnit('time',['date','time'],moved,grouped.canvas,{w:1,h:0})
 assert.equal(small.date.w,2);assert.equal(small.time.w,2);assert.equal(small.time.x-small.date.x,2);assert.equal(small.time.h,1)
 assert.deepEqual(initial,copy)
 const dissolved=dissolveDashboardCollection(grouped.canvas,moved,'g');assert.deepEqual(dissolved.placements,moved);assert.equal(dissolved.canvas.collections.length,0)
})
test('grid moves a group around other cards without breaking relative geometry; resolution is idempotent',()=>{
 const initial={date:{x:0,y:0,w:3,h:1},time:{x:3,y:0,w:3,h:1},lesson:{x:0,y:0,w:6,h:3}}
 let {canvas}=createDashboardCollection(base(),initial,['date','time'],'group','g','Header')
 canvas={...canvas,mode:'grid',styles:{lesson:{locked:true}}}
 const resolved=resolveDashboardCanvas(['date','time','lesson'],initial,canvas)
 assert.equal(resolved.date.y,3);assert.equal(resolved.time.y,3);assert.equal(resolved.time.x-resolved.date.x,3)
 for(let i=0;i<30;i++)assert.deepEqual(resolveDashboardCanvas(['date','time','lesson'],resolved,canvas),resolved)
})
test('one locked member protects all geometry; layers move as an intact block',()=>{
 let {canvas,placements}=createDashboardCollection(base(),defaults,['date','time'],'group','g','Header')
 canvas={...canvas,styles:{time:{locked:true}}}
 assert.deepEqual(transformDashboardUnit('date',['date','time'],placements,canvas,{x:5,y:5}),placements)
 assert.throws(()=>dissolveDashboardCollection(canvas,placements,'g'))
 const order=moveDashboardLayer(canvas,'date','front').layerOrder
 assert.deepEqual(order.slice(-2),['date','time']);assert.equal(new Set(order).size,order.length)
})
test('stack renders one surface and has room for tallest member plus its switcher',()=>{
 const {canvas,placements}=createDashboardCollection(base(),defaults,['academic','today'],'stack','s','School')
 assert.deepEqual(placements.academic,placements.today);assert.equal(placements.today.h,5)
 assert.deepEqual(dashboardSurfaceItems(['academic','today','lesson'],canvas),['academic','lesson'])
 assert.deepEqual(dashboardSurfaceItems(['today','lesson'],canvas),['today','lesson'])
 const small=transformDashboardUnit('today',['academic','today'],placements,canvas,{w:1,h:1})
 assert.equal(small.today.w,3);assert.equal(small.today.h,5)
 const {canvas:grid}=createDashboardCollection({...base(),mode:'grid'},defaults,['academic','today'],'stack','s','School')
 const resolved=resolveDashboardCanvas(['academic','today','lesson'],placements,grid)
 assert.deepEqual(resolveDashboardCanvas(['academic','today','lesson'],resolved,grid),resolved)
})
test('dissolving a moved/reordered stack restores original sizes and offsets; metadata roundtrips',()=>{
 const {canvas,placements}=createDashboardCollection(base(),defaults,['date','time'],'stack','s','Clock')
 const moved=transformDashboardUnit('date',['date','time'],placements,canvas,{x:2,y:4,w:8,h:3})
 const reordered=normalizeDashboardCanvas({...canvas,collections:canvas.collections.map(c=>({...c,items:['time','date'],activeItem:'time'}))})
 const result=dissolveDashboardCollection(reordered,moved,'s')
 assert.deepEqual(result.placements.date,{...defaults.date,x:2,y:4});assert.deepEqual(result.placements.time,{...defaults.time,x:5,y:4})
 assert.deepEqual(normalizeDashboardCanvas(JSON.parse(JSON.stringify(reordered))),reordered)
})
test('creation rejects docked/locked/already grouped cards and never touches learning data',()=>{
 assert.throws(()=>createDashboardCollection(normalizeDashboardCanvas(),defaults,['date','weather'],'group','g','bad'))
 assert.throws(()=>createDashboardCollection({...base(),styles:{time:{locked:true}}},defaults,['date','time'],'stack','s','bad'))
 const group=createDashboardCollection(base(),defaults,['date','time'],'group','g','Header')
 assert.throws(()=>createDashboardCollection(group.canvas,defaults,['date','academic'],'stack','s','bad'))
 assert.deepEqual(dashboardBounds([],{}),{x:0,y:0,w:2,h:1})
})
