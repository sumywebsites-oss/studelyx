import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeCustomWidgets,safeWidgetUrl} from '../src/services/dashboardCustomWidgets.ts'
import {normalizeDashboardCanvas} from '../src/services/dashboardCanvas.ts'
import {captureBlockTemplate,applyBlockTemplate} from '../src/services/dashboardBlockTemplates.ts'
import {completeDashboardPlacements} from '../src/services/dashboardLayout.ts'
import {hasDashboardSurfaceStyle,normalizeDashboardItemStyle} from '../src/services/dashboardItemStyle.ts'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),{normalizeTrayLesson}=require('../electron/tray-lesson.cjs')
test('stack member metadata does not paint over the shared surface, explicit member appearance does',()=>{
 assert.equal(hasDashboardSurfaceStyle(normalizeDashboardItemStyle({locked:true,detail:'detailed'})),false)
 for(const style of [{background:'#551144'},{backgroundOpacity:0},{borderOpacity:40},{blur:8},{shadow:8},{glow:8}])assert.equal(hasDashboardSurfaceStyle(normalizeDashboardItemStyle(style)),true)
})
test('custom widgets are bounded plain content with safe links and no injected properties',()=>{
 const widgets=normalizeCustomWidgets([{id:'custom1',title:'<script>not HTML</script>',text:'note',url:'javascript:alert(1)',privateKey:'x'},{id:'custom1',title:'duplicate'},{id:'arbitrary',title:'x'},...Array.from({length:8},(_,i)=>({id:'custom'+(i+2),text:'x'.repeat(5000)}))])
 assert.ok(widgets.length<=6);assert.equal(widgets[0].url,'');assert.equal(widgets[0].privateKey,undefined);assert.equal(widgets.filter(w=>w.id==='custom1').length,1);assert.ok(widgets.every(w=>w.text.length<=4000));assert.equal(safeWidgetUrl('https://user:pass@example.com'),'');assert.equal(safeWidgetUrl('https://example.com/path'),'https://example.com/path')
})
test('custom cards and collection surface styles survive block templates without unrelated notes',()=>{
 const canvas=normalizeDashboardCanvas({mode:'free',headerWidgets:[],styles:{},customWidgets:[{id:'custom1',title:'Plan',text:'paragraph 8',url:'https://example.com'},{id:'custom2',title:'Private',text:'not exported'}],collections:[{id:'c',name:'Stack',kind:'stack',items:['custom1','lesson'],style:{background:'#334455',backgroundOpacity:42,blur:8}}]})
 const p=completeDashboardPlacements(),template=captureBlockTemplate(canvas,p,'custom1','t','Test');assert.equal(template.customWidgets.length,1);assert.equal(template.collection.style.backgroundOpacity,42)
 const next=applyBlockTemplate(normalizeDashboardCanvas(),p,template,'new');assert.equal(next.canvas.customWidgets[0].text,'paragraph 8');assert.equal(next.canvas.collections[0].style.blur,8)
})
test('tray lesson accepts only bounded fresh schedule data and never arbitrary URLs or fields',()=>{
 const now=Date.now(),raw={phase:'lesson',title:'Algebra\n1',start:now-1000,end:now+60000,secret:'no'};
 assert.deepEqual(normalizeTrayLesson(raw,now),{phase:'lesson',title:'Algebra 1',start:now-1000,end:now+60000,updatedAt:now});assert.equal(normalizeTrayLesson({...raw,end:raw.start},now),null);assert.equal(normalizeTrayLesson({...raw,start:Infinity},now),null);assert.equal(normalizeTrayLesson({...raw,phase:'javascript'},now),null)
})
