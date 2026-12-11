import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeDashboardCanvas} from '../src/services/dashboardCanvas.ts'
import {DEFAULT_DASHBOARD_PLACEMENTS,completeDashboardPlacements} from '../src/services/dashboardLayout.ts'
import {createDashboardCollection,dissolveDashboardCollection} from '../src/services/dashboardCollections.ts'
import {normalizeBlockTemplates,captureBlockTemplate,applyBlockTemplate,blockTemplateFile,parseBlockTemplateFile} from '../src/services/dashboardBlockTemplates.ts'
const base=()=>normalizeDashboardCanvas({mode:'free',headerWidgets:[],styles:{time:{contentScale:125,background:'#123456'}}})
test('single block file excludes unrelated cards and all extra profile fields',()=>{
 const canvas=base(),p=completeDashboardPlacements(),item=captureBlockTemplate(canvas,p,'time','a','My clock')
 assert.deepEqual(item.items,['time']);assert.deepEqual(Object.keys(item.styles),['time']);assert.equal(item.styles.time.contentScale,125)
 const raw={...blockTemplateFile(item),account:'secret',template:{...item,profile:'secret',homework:['secret']}}
 const parsed=parseBlockTemplateFile(JSON.stringify(raw));assert.equal(JSON.stringify(parsed).includes('secret'),false)
 const applied=applyBlockTemplate(canvas,{...p,time:{x:7,y:9,w:3,h:2}},parsed,'ignored')
 assert.equal(applied.placements.time.x,7);assert.equal(applied.placements.time.y,9);assert.deepEqual(applied.placements.today,p.today);assert.equal(applied.canvas.styles.time.contentScale,125)
 const stored=normalizeDashboardCanvas({...canvas,blockTemplates:[item]});assert.deepEqual(normalizeDashboardCanvas(JSON.parse(JSON.stringify(stored))),stored)
})
test('group background, size, member styles and shared movement survive template round-trip',()=>{
 const group=createDashboardCollection(base(),DEFAULT_DASHBOARD_PLACEMENTS,['date','time'],'group','g','Clock group')
 group.canvas.collections[0].background={color:'#245678',opacity:62}
 const item=captureBlockTemplate(group.canvas,group.placements,'time','template','Clock group')
 const result=applyBlockTemplate(base(),DEFAULT_DASHBOARD_PLACEMENTS,parseBlockTemplateFile(JSON.stringify(blockTemplateFile(item))),'fresh')
 assert.equal(result.canvas.collections[0].id,'fresh');assert.deepEqual(result.canvas.collections[0].background,{color:'#245678',opacity:62});assert.equal(result.canvas.styles.time.contentScale,125)
 assert.deepEqual(result.placements,group.placements)
 assert.deepEqual(dissolveDashboardCollection(result.canvas,result.placements,'fresh').placements,result.placements)
})
test('apply refuses locked cards and does not silently dissolve an unrelated group',()=>{
 const item=captureBlockTemplate(base(),DEFAULT_DASHBOARD_PLACEMENTS,'time','a','Clock')
 assert.throws(()=>applyBlockTemplate({...base(),styles:{time:{locked:true}}},DEFAULT_DASHBOARD_PLACEMENTS,item,'fresh'))
 const group=createDashboardCollection(base(),DEFAULT_DASHBOARD_PLACEMENTS,['date','time'],'group','g','Clock group')
 assert.throws(()=>applyBlockTemplate(group.canvas,group.placements,item,'fresh'))
})
test('a moved stack template restores its original member offsets at the new anchor when unstacked',()=>{
 const placements={...completeDashboardPlacements(),date:{x:0,y:0,w:3,h:2},time:{x:3,y:0,w:3,h:2}}
 const stack=createDashboardCollection(base(),placements,['date','time'],'stack','g','Morning')
 const moved={...stack.placements,date:{...stack.placements.date,y:7},time:{...stack.placements.time,y:7}}
 const template=parseBlockTemplateFile(JSON.stringify(blockTemplateFile(captureBlockTemplate(stack.canvas,moved,'date','t','Morning'))))
 const target={...placements,date:{x:2,y:12,w:3,h:2},time:{x:5,y:12,w:3,h:2}}
 const applied=applyBlockTemplate(base(),target,template,'fresh')
 const dissolved=dissolveDashboardCollection(applied.canvas,applied.placements,'fresh')
 assert.deepEqual(dissolved.placements.date,target.date);assert.deepEqual(dissolved.placements.time,target.time)
})
test('untrusted files and malformed templates are bounded and do not add arbitrary widgets or scripts',()=>{
 assert.throws(()=>parseBlockTemplateFile('{"format":"other","version":1}'))
 assert.throws(()=>parseBlockTemplateFile(' '.repeat(100001)))
 assert.deepEqual(normalizeBlockTemplates([null,{id:'x',name:'',items:['time']},{id:'x',name:'\u0001',items:['time']},{id:'x',name:'X',items:['evil']}]),[])
 const items=normalizeBlockTemplates([{id:'x',name:'A',items:['time','time','__proto__'],styles:{time:{background:'url(https://bad)',contentScale:1e8}},placements:{time:{x:100,w:100,h:1e10}}},{id:'x',name:'duplicate',items:['date']}])
 assert.equal(items.length,1);assert.deepEqual(items[0].items,['time']);assert.equal(items[0].styles.time.background,'');assert.equal(items[0].styles.time.contentScale,150);assert.equal(items[0].placements.time.h,12)
})
