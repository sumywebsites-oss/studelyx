import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatLessonCountdown, localDateKey } from '../src/services/schedule.ts'
import { lessonBoundary } from '../src/services/lessonTransitions.ts'
import { normalizeDashboardCanvas, dashboardDocumentFromSettings } from '../src/services/dashboardCanvas.ts'
const lesson={id:'first',startTime:'08:00',endTime:'08:40'}
const at=(h,m,s=0)=>new Date(2026,8,8,h,m,s)
test('precise countdown includes seconds without a 69-minute wall',()=>{
  assert.equal(formatLessonCountdown(69.5,'uk',true),'1 год 9 хв 30 с')
  assert.equal(formatLessonCountdown(1,'uk',true),'1 хв 00 с')
  assert.equal(formatLessonCountdown(59/60,'ru',true),'59 с')
  assert.equal(formatLessonCountdown(0,'uk',true),'0 с')
  assert.equal(formatLessonCountdown(NaN,'en',true),'0 s')
  assert.equal(formatLessonCountdown(69,'uk'),'1 год 9 хв')
  assert.equal(formatLessonCountdown((8*60+51+12/60)-520,'uk',true),'11 хв 12 с')
})
test('bell only follows a clock boundary; no late notification after suspension',()=>{
  assert.equal(lessonBoundary(at(7,59,59),at(8,0),[lesson])?.kind,'start')
  assert.equal(lessonBoundary(at(8,39,59),at(8,40),[lesson])?.kind,'end')
  assert.equal(lessonBoundary(at(7,58),at(8,0),[lesson]),undefined)
  assert.equal(lessonBoundary(at(8,0),at(8,0),[lesson]),undefined)
  assert.equal(lessonBoundary(at(8,0),at(7,59,59),[lesson]),undefined)
  assert.equal(lessonBoundary(new Date(2026,8,7,23,59,59),new Date(2026,8,8),[{...lesson,startTime:'00:00'}]),undefined)
})
test('contiguous lessons ring once for the new lesson, running lessons do not announce a fake end',()=>{
  assert.equal(lessonBoundary(at(8,39,59),at(8,40),[lesson,{id:'next',startTime:'08:40',endTime:'09:20'}])?.lesson.id,'next')
  assert.equal(lessonBoundary(at(8,39,59),at(8,40),[{...lesson,actualRecord:{actualRunning:true}}]),undefined)
})
test('header widgets are validated, optional and reversible without discarding positions',()=>{
  assert.deepEqual(normalizeDashboardCanvas().headerWidgets,['weather','streak'])
  assert.deepEqual(normalizeDashboardCanvas({headerWidgets:[]}).headerWidgets,[])
  assert.deepEqual(normalizeDashboardCanvas({headerWidgets:['weather','evil','weather','date']}).headerWidgets,['weather','date'])
  const settings={dashboardPlacements:{weather:{x:2,y:9,w:3,h:1}},dashboardCanvas:{headerWidgets:['weather'],mode:'free',layerOrder:[],styles:{}}}
  const before=structuredClone(settings),doc=dashboardDocumentFromSettings(settings)
  assert.equal(doc.placements.weather.y,9);assert.deepEqual(doc.canvas.headerWidgets,['weather']);assert.deepEqual(settings,before)
  assert.equal(localDateKey(at(8,40)),'2026-09-08')
})
