import assert from 'node:assert/strict'
import test from 'node:test'
import {normalizeCardAppearance,lessonProgressValue} from '../src/services/dashboardCardAppearance.ts'
import {normalizeDashboardCanvas} from '../src/services/dashboardCanvas.ts'
import {builtinDashboardTemplate,dashboardCanvasFile,readDashboardCanvasFile} from '../src/services/dashboardTemplatesModel.ts'
import {settingsFile,settingsTransferPatch} from '../src/services/settingsTransferModel.ts'

test('legacy profiles and invalid styles retain classic timers and flat covers',()=>{
 for(const value of [undefined,null,{},[],true,{countdown:'<script>',books:'remote-url'}])assert.deepEqual(normalizeCardAppearance(value),{countdown:'classic',books:'flat'})
 assert.deepEqual(normalizeDashboardCanvas().cards,{countdown:'classic',books:'flat'})
 for(const countdown of ['classic','ring','minimal'])for(const books of ['flat','3d'])assert.deepEqual(normalizeCardAppearance({countdown,books,private:'discard'}),{countdown,books})
})
test('scroll effects survive canvas transfer and unknown effects use ordinary scrolling',()=>{
 for(const scrollEffect of ['reveal','progress','parallax','sticky','snap','horizontal']){
  const layout=builtinDashboardTemplate('compact')
  layout.canvas.cards={...layout.canvas.cards,scrollEffect}
  assert.equal(readDashboardCanvasFile(dashboardCanvasFile('Scrolling',layout)).layout.canvas.cards.scrollEffect,scrollEffect)
 }
 assert.equal(normalizeCardAppearance({scrollEffect:'unknown'}).scrollEffect,undefined)
})

test('page transitions travel with the layout independently of scrolling',()=>{
 for(const pageTransition of ['fade','slide','lift','zoom','none']){
  const layout=builtinDashboardTemplate('compact')
  layout.canvas.cards={...layout.canvas.cards,scrollEffect:'sticky',pageTransition}
  assert.deepEqual(readDashboardCanvasFile(dashboardCanvasFile('Pages',layout)).layout.canvas.cards,layout.canvas.cards)
 }
 assert.equal(normalizeCardAppearance({pageTransition:'unknown'}).pageTransition,undefined)
})

test('progress never exceeds the ring, and unknown progress stays neutral',()=>{
 for(const value of [undefined,NaN,Infinity,-Infinity,'40',null])assert.equal(lessonProgressValue(value),undefined)
 assert.equal(lessonProgressValue(-5),0);assert.equal(lessonProgressValue(150),100);assert.equal(lessonProgressValue(34.5),34.5)
})
test('both styles survive canvas export, import and selected layout transfer',()=>{
 const layout=builtinDashboardTemplate('compact');layout.canvas.cards={countdown:'ring',books:'3d'}
 const file=dashboardCanvasFile('My cards',layout),read=readDashboardCanvasFile(JSON.parse(JSON.stringify(file)))
 assert.deepEqual(read.layout.canvas.cards,layout.canvas.cards)
 const settings={dashboardCanvas:layout.canvas,dashboardLayoutTemplates:[{id:'one',name:'My cards',updatedAt:'2026-10-06T12:00:00Z',layout}]}
 const transfer=settingsFile(settings,['layout']),patch=settingsTransferPatch(transfer.settings,['layout'])
 assert.deepEqual(patch.dashboardCanvas.cards,layout.canvas.cards);assert.deepEqual(patch.dashboardLayoutTemplates[0].layout.canvas.cards,layout.canvas.cards)
 assert.deepEqual(builtinDashboardTemplate('standard').canvas.cards,{countdown:'classic',books:'flat'})
})
