import assert from 'node:assert/strict'
import test from 'node:test'
import {builtinDashboardTemplate,cleanDashboardTemplates,validDashboardTemplates,dashboardCanvasFile,readDashboardCanvasFile} from '../src/services/dashboardTemplatesModel.ts'
import {settingsFile,settingsTransferPatch} from '../src/services/settingsTransferModel.ts'
import {defaultSchedulePreferences} from '../src/services/scheduleModel.ts'
test('schedule transfer retains Sunday and a Sunday-first week',()=>{
 const prefs={...defaultSchedulePreferences,days:[1,2,3,4,5,6,7],firstDay:7}
 assert.deepEqual(settingsTransferPatch({schedulePreferences:prefs},['schedule']).schedulePreferences,prefs)
 assert.throws(()=>settingsTransferPatch({schedulePreferences:{...prefs,days:[0]}},['schedule']))
})
test('standard and compact presets are independent, do not hide study cards',()=>{
 const standard=builtinDashboardTemplate('standard'),compact=builtinDashboardTemplate('compact')
 assert.equal(standard.canvas.headerWidgets.length,4);assert.equal(compact.canvas.headerWidgets.length,4)
 assert.ok(standard.placements.stats.y>compact.placements.stats.y)
 assert.equal(compact.hiddenSections.length,0);assert.equal(compact.placements.lesson.y,0)
 compact.placements.lesson.x=4;assert.equal(builtinDashboardTemplate('compact').placements.lesson.x,0)
})
test('standalone canvas file round trip excludes account data and rejects unrelated files',()=>{
 const layout=builtinDashboardTemplate('compact')
 const file=dashboardCanvasFile('  Мои уроки  ',{...layout,secret:'no',widgetSizes:{...layout.widgetSizes,secret:'password'}})
 assert.equal(file.name,'Мои уроки');assert.equal(JSON.stringify(file).includes('secret'),false)
 assert.deepEqual(readDashboardCanvasFile(JSON.parse(JSON.stringify(file))),file)
 for(const invalid of [null,{}, {...file,version:2}, {...file,kind:'schedule'}, {...file,layout:null}, {...file,name:''}])assert.throws(()=>readDashboardCanvasFile(invalid))
})
test('templates validate and transfer only through selected layout settings',()=>{
 const items=[{id:'one',name:' Мой день ',updatedAt:'2026-09-26T12:00:00Z',layout:builtinDashboardTemplate('compact')}]
 const cleaned=cleanDashboardTemplates(items);assert.equal(cleaned[0].name,'Мой день');assert.equal(items[0].name,' Мой день ')
 const file=settingsFile({dashboardLayoutTemplates:items},['layout']);assert.deepEqual(file.settings.dashboardLayoutTemplates,cleaned)
 assert.deepEqual(settingsTransferPatch(file.settings,['layout']).dashboardLayoutTemplates,cleaned)
 assert.throws(()=>settingsTransferPatch(file.settings,['appearance']))
 for(const bad of [null,{},[...items,...items],[{...items[0],name:''}],[{...items[0],layout:{}}],[{...items[0],updatedAt:'bad'}],Array.from({length:51},(_,i)=>({...items[0],id:String(i)}))])assert.equal(validDashboardTemplates(bad),false)
})
