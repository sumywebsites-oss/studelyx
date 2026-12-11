import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeDashboardCanvas} from '../src/services/dashboardCanvas.ts'
import {completeDashboardPlacements} from '../src/services/dashboardLayout.ts'
import {normalizeDashboardCollections,createDashboardCollection,dissolveDashboardCollection,transformDashboardUnit,dashboardSurfaceItems} from '../src/services/dashboardCollections.ts'
import {normalizeContainerOptions} from '../src/services/dashboardContainer.ts'
import {normalizeStackOptions,contextualStackItem,normalizeContextRules} from '../src/services/dashboardStack.ts'
import {captureBlockTemplate,applyBlockTemplate,parseBlockTemplateFile,blockTemplateFile} from '../src/services/dashboardBlockTemplates.ts'
import {needsReadableDashboardFlow} from '../src/services/dashboardDetail.ts'
const base=()=>normalizeDashboardCanvas({mode:'free',headerWidgets:[],styles:{}})
test('readability fallback accounts for actual width, large fonts and scale without mutating placements',()=>{
 const p={lesson:{x:4,y:5,w:2,h:4}},before=structuredClone(p)
 assert.equal(needsReadableDashboardFlow(700,1.125,['lesson'],p,{lesson:{contentScale:150}}),true)
 assert.equal(needsReadableDashboardFlow(1500,1,['lesson'],p,{}),false)
 assert.equal(needsReadableDashboardFlow(1232,1.125,['lesson'],p,{lesson:{contentScale:150}}),false,'one narrow card must not reflow a desktop canvas')
 assert.equal(needsReadableDashboardFlow(0,1,['lesson'],p,{}),false)
 assert.deepEqual(p,before)
})
test('container bounds settings, forbids collection children/cycles, packs and restores widget geometry',()=>{
 const options=normalizeContainerOptions({columns:99,padding:-2,gap:Infinity,heights:{time:99999},spans:{time:-1}})
 assert.deepEqual(options,{columns:3,padding:8,gap:12,heights:{time:600},spans:{time:1}})
 const start=completeDashboardPlacements(),c=createDashboardCollection(base(),start,['date','time','weather'],'container','a','School')
 assert.equal(dashboardSurfaceItems(['date','time','weather','lesson'],c.canvas).length,2)
 const moved=transformDashboardUnit('date',['date','time','weather','lesson'],c.placements,c.canvas,{y:5,w:6,h:6})
 const ungrouped=dissolveDashboardCollection(c.canvas,moved,'a')
 for(const id of ['date','time','weather']){assert.equal(ungrouped.placements[id].y,start[id].y+5);assert.equal(ungrouped.placements[id].w,start[id].w)}
 assert.throws(()=>createDashboardCollection(c.canvas,c.placements,['date','lesson'],'container','b','Invalid'))
 assert.equal(normalizeDashboardCollections([{id:'a',kind:'container',items:['a','a']}]).length,0)
 assert.deepEqual(normalizeDashboardCanvas(JSON.parse(JSON.stringify(c.canvas))),c.canvas)
})
test('container internal sizes and dynamic rules survive block templates without study data',()=>{
 for(const kind of ['container','dynamic']){
  const c=createDashboardCollection(base(),completeDashboardPlacements(),['today','lesson','homework'],kind,'a','Day')
  if(kind==='container')c.canvas.collections[0].container={columns:3,gap:8,padding:12,heights:{today:300},spans:{homework:2}}
  else c.canvas.collections[0].stack.rules=[{when:'time',from:1320,to:360,target:'focus'}]
  const item=parseBlockTemplateFile(JSON.stringify(blockTemplateFile(captureBlockTemplate(c.canvas,c.placements,'today','template','Day'))))
  const applied=applyBlockTemplate(base(),completeDashboardPlacements(),item,'new')
  assert.equal(applied.canvas.collections[0].kind,kind)
  assert.deepEqual(applied.canvas.collections[0].container,normalizeDashboardCollections(c.canvas.collections)[0].container)
  assert.deepEqual(applied.canvas.collections[0].stack,normalizeDashboardCollections(c.canvas.collections)[0].stack)
 }
})
test('dynamic defaults cover before, lesson, break, after-school, evening without starting Focus',()=>{
 const options=normalizeStackOptions({mode:'smart',focus:true}),items=['today','lesson','homework','focus'],at=hour=>new Date(2026,9,7,hour)
 assert.equal(contextualStackItem(items,'before',true,at(7),options),'today')
 assert.equal(contextualStackItem(items,'lesson',true,at(9),options),'lesson')
 assert.equal(contextualStackItem(items,'break',true,at(10),options),'today')
 assert.equal(contextualStackItem(items,'finished',true,at(15),options),'homework')
 assert.equal(contextualStackItem(items,'finished',true,at(21),options),'focus')
 assert.equal(contextualStackItem(items,'lesson',true,at(21),options),'lesson','ongoing lesson precedes evening by default')
 assert.equal(contextualStackItem(['today','lesson','homework'],'finished',true,at(21),options),'homework','disabled/hidden Focus cannot be selected')
 assert.equal(contextualStackItem([],'empty',false,at(9),options),undefined)
})
test('ordered custom intervals cross midnight, skip missing targets and bound unsafe rules',()=>{
 const options=normalizeStackOptions({rules:[{when:'time',from:1320,to:360,target:'focus'},{when:'lesson',target:'lesson'}]})
 assert.equal(contextualStackItem(['focus','lesson'],'lesson',true,new Date(2026,9,7,23),options),'focus')
 assert.equal(contextualStackItem(['focus','lesson'],'lesson',true,new Date(2026,9,7,5),options),'focus')
 assert.equal(contextualStackItem(['focus','lesson'],'lesson',true,new Date(2026,9,7,6),options),'lesson')
 assert.equal(normalizeContextRules([{when:'script',target:'focus'},{when:'lesson',target:'__proto__'},null]).length,0)
 assert.equal(normalizeContextRules(Array(30).fill({when:'time',from:-99,to:99999,target:'focus'})).length,12)
})
