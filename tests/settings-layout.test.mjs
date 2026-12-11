import assert from 'node:assert/strict'
import test from 'node:test'
import {clampSettingsRect,cleanSettingsLayouts,completeSettingsLayout,compactSettingsLayout,overlappingSettingsBlocks,validSettingsLayouts} from '../src/services/settingsLayoutModel.ts'
import {settingsFile,settingsTransferPatch} from '../src/services/settingsTransferModel.ts'
const rect={x:0,y:0,w:480,h:120},value={version:1,scopes:{overview:{general:rect,profile:{...rect,x:520}}}}
test('settings geometry is validated and sanitised, independent of dashboard',()=>{
 assert.equal(validSettingsLayouts(value),true)
 assert.deepEqual(cleanSettingsLayouts({...value,secret:'no'}),value)
 for(const r of [{...rect,x:-1},{...rect,h:Infinity},{...rect,w:1001},{...rect,y:30001},{...rect,x:900}])assert.equal(validSettingsLayouts({version:1,scopes:{overview:{general:r}}}),false)
 assert.equal(validSettingsLayouts({version:1,scopes:JSON.parse('{"__proto__":{}}')}),false)
 assert.deepEqual(cleanSettingsLayouts(null),{version:1,scopes:{}})
})
test('move and resize are bounded',()=>{
 assert.deepEqual(clampSettingsRect({x:999,y:-1,w:500,h:10}),{x:500,y:0,w:500,h:80})
 assert.deepEqual(clampSettingsRect({x:NaN,y:Infinity,w:NaN,h:NaN}),{x:0,y:0,w:1000,h:160})
})
test('overlaps reject saving; touching edges are allowed',()=>{
 assert.equal(overlappingSettingsBlocks(value.scopes.overview),undefined)
 assert.deepEqual(overlappingSettingsBlocks({a:rect,b:{...rect,x:300}}),['a','b'])
 assert.equal(overlappingSettingsBlocks({a:rect,b:{...rect,x:480}}),undefined)
})
test('new blocks are appended; removed and unknown controls cannot hide current ones',()=>{
 const result=completeSettingsLayout({a:rect,removed:rect},{a:rect,b:{...rect,h:200}})
 assert.deepEqual(Object.keys(result),['a','b']);assert.equal(result.b.y,136);assert.equal(result.b.w,1000)
})
test('portable layout round trip only in Layout group',()=>{
 const withTemplates={...value,templates:{overview:[{id:'my-layout',name:'Мой компактный',layout:value.scopes.overview}]}}
 const file=settingsFile({settingsLayouts:withTemplates},['layout'])
 assert.deepEqual(settingsTransferPatch(file.settings,['layout']).settingsLayouts,withTemplates)
 assert.throws(()=>settingsTransferPatch(file.settings,['appearance']))
})
test('named templates reject invalid geometry, duplicate ids and sensitive extra fields',()=>{
 const item={id:'example',name:'  Учёба  ',layout:value.scopes.overview,secret:'not a setting'}
 const document={...value,templates:{overview:[item]}}
 assert.deepEqual(cleanSettingsLayouts(document).templates.overview,[{id:'example',name:'Учёба',layout:value.scopes.overview}])
 assert.equal(validSettingsLayouts({...value,templates:{overview:[item,item]}}),false)
 assert.equal(validSettingsLayouts({...value,templates:{overview:[{...item,layout:{a:rect,b:rect}}]}}),false)
 assert.equal(validSettingsLayouts({...value,templates:{overview:[{...item,name:' '} ]}}),false)
})
test('compact layout follows visual order, fits two columns and preserves every block',()=>{
 const input={last:{...rect,y:300},first:rect,second:{...rect,x:520,h:320}}
 const layout=compactSettingsLayout(input)
 assert.deepEqual(Object.keys(layout),['first','second','last'])
 assert.equal(overlappingSettingsBlocks(layout),undefined)
 assert.equal(validSettingsLayouts({version:1,scopes:{test:layout}}),true)
 assert.equal(layout.first.h,320);assert.equal(layout.second.x,520);assert.equal(layout.last.y,336);assert.equal(layout.last.w,1000)
})
