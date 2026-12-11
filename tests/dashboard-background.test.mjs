import assert from 'node:assert/strict'
import test from 'node:test'
import {MAX_BACKGROUND_DATA_LENGTH,MAX_CANVAS_DOCUMENT_LENGTH,normalizeDashboardBackground,validBackgroundImage,backgroundVisualStyle,wallpaperFileIds,stillWallpaper} from '../src/services/dashboardBackground.ts'
import {normalizeDashboardCanvas} from '../src/services/dashboardCanvas.ts'
import {dashboardDocumentFromSettings} from '../src/services/dashboardCanvas.ts'
import {builtinDashboardTemplate,dashboardCanvasFile,readDashboardCanvasFile} from '../src/services/dashboardTemplatesModel.ts'
import {settingsFile,settingsTransferPatch} from '../src/services/settingsTransferModel.ts'
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
test('animated wallpaper references, global scope, settings still fallback and referenced files',()=>{
 const b=normalizeDashboardBackground({kind:'gif',mediaId:'wallpaper-owner-hash',poster:png,scope:'app',animate:false})
 assert.equal(b.kind,'gif');assert.equal(b.scope,'app');assert.equal(b.animate,false)
 assert.equal(normalizeDashboardBackground({kind:'video',mediaId:'https://x',poster:png}).kind,'none')
 assert.equal(normalizeDashboardBackground({kind:'gif',mediaId:'wallpaper-ok',poster:'data:image/svg+xml;base64,PHN2Zz4='}).kind,'none')
 assert.equal(normalizeDashboardBackground({kind:'live-aurora',scope:'unknown'}).scope,'home')
 const layout=builtinDashboardTemplate('standard');layout.canvas.background=b
 assert.deepEqual(wallpaperFileIds({dashboardCanvas:layout.canvas,dashboardLayoutTemplates:[{layout}],dashboardLayoutHistory:[{layout}]}),[b.mediaId])
 assert.equal(stillWallpaper(b).kind,'image');assert.equal(stillWallpaper(b).mediaId,undefined)
 const file=settingsFile({dashboardCanvas:layout.canvas},['layout']);assert.deepEqual(file.settings.dashboardCanvas.background,stillWallpaper(b))
})
test('backgrounds are safe, bounded, static raster data only',()=>{
 assert.equal(validBackgroundImage(png),true)
 for(const image of ['https://example.com/x.png','file:///C:/photo.png','javascript:alert(1)','data:image/svg+xml;base64,PHN2Zz4=','data:image/png;base64,PHN2Zz4=',png+'a'.repeat(MAX_BACKGROUND_DATA_LENGTH),'data:image/png;base64,====']){
  assert.equal(validBackgroundImage(image),false);assert.equal(normalizeDashboardBackground({kind:'image',image}).kind,'none')
 }
 assert.equal(normalizeDashboardBackground({kind:'__proto__'}).kind,'none')
 assert.deepEqual(normalizeDashboardBackground(null),normalizeDashboardBackground())
 const b=normalizeDashboardBackground({kind:'dusk',scale:10000,positionX:-99,positionY:200,blur:999,dim:999,brightness:NaN,saturation:Infinity,overlay:-1,readable:false,fit:'evil',image:png})
 assert.equal(b.scale,200);assert.equal(b.positionX,0);assert.equal(b.positionY,100);assert.equal(b.blur,24);assert.equal(b.dim,85);assert.equal(b.brightness,100);assert.equal(b.saturation,100);assert.equal(b.overlay,0);assert.equal(b.fit,'cover');assert.equal(b.readable,false);assert.equal(b.image,undefined)
 assert.equal(backgroundVisualStyle(b).backgroundImage.includes('url('),false)
})
test('background roundtrip in canvas, templates and portable settings without extra fields',()=>{
 const b=normalizeDashboardBackground({kind:'image',image:png,positionY:12,blur:2,readable:false})
 const layout=builtinDashboardTemplate('standard');layout.canvas.background=b
 const file=dashboardCanvasFile('Photo',layout),read=readDashboardCanvasFile(JSON.parse(JSON.stringify(file)))
 assert.deepEqual(read.layout.canvas.background,b)
 assert.deepEqual(normalizeDashboardCanvas(layout.canvas).background,b)
 assert.equal(builtinDashboardTemplate('standard').canvas.background.kind,'none')
 const exported=settingsFile({dashboardCanvas:layout.canvas},['layout'])
 assert.deepEqual(settingsTransferPatch(exported.settings,['layout']).dashboardCanvas.background,b)
 const source={dashboardCanvas:layout.canvas,dashboardPlacements:layout.placements,dashboardWidgetOrder:layout.widgetOrder,dashboardHiddenWidgets:layout.hiddenWidgets,dashboardWidgetSizes:layout.widgetSizes,dashboardSectionOrder:layout.sectionOrder,dashboardHiddenSections:layout.hiddenSections,dashboardSectionSizes:layout.sectionSizes,dashboardLayoutMode:'custom'}
 assert.deepEqual(dashboardDocumentFromSettings(settingsTransferPatch(settingsFile(source,['layout']).settings,['layout'])),dashboardDocumentFromSettings(source))
 const sanitized=settingsTransferPatch({dashboardCanvas:{...layout.canvas,account:'private',background:{...b,path:'C:/private/photo.png'}}},['layout'])
 assert.equal(JSON.stringify(sanitized).includes('private'),false)
 assert.throws(()=>dashboardCanvasFile('Large',{...layout,extra:'x'.repeat(MAX_CANVAS_DOCUMENT_LENGTH)}))
 const large='data:image/png;base64,'+Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n','latin1'),Buffer.alloc(230000)]).toString('base64')
 assert.ok(large.length>150000&&large.length<360000);layout.canvas.background={...b,image:large}
 assert.equal(readDashboardCanvasFile(dashboardCanvasFile('Large photo',layout)).layout.canvas.background.image,large)
})
