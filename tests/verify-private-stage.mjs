import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import path from 'node:path'
import * as asar from '@electron/asar'

const stage=process.argv[2]
if(!stage)throw Error('Usage: node tests/verify-private-stage.mjs <build-directory>')
const archive=path.join(stage,'installer','win-unpacked','resources','app.asar')
assert.deepEqual(asar.extractFile(archive,path.normalize('dist/index.html')),await readFile(path.join(stage,'web','index.html')),'Packaged entry must be the freshly built index')
const freshAssets=(await readdir(path.join(stage,'web','assets'))).filter(name=>/\.(?:js|css)$/.test(name))
for(const name of freshAssets)assert.deepEqual(asar.extractFile(archive,path.join('dist','assets',name)),await readFile(path.join(stage,'web','assets',name)),'Fresh asset mismatch: '+name)
const metadata=JSON.parse(asar.extractFile(archive,'package.json').toString('utf8'))
assert.equal(metadata.studelyxVariant,'stable');assert.ok(metadata.studelyxPrivateBuild);assert.equal(metadata.name,'studelyx')
const nativeFiles=['electron/main.cjs','electron/preload.cjs','electron/download-location.cjs']
for(const file of nativeFiles)assert.deepEqual(asar.extractFile(archive,file),await readFile(file),file+' must match the verified source')
const paths=asar.listPackage(archive).map(p=>p.replaceAll('\\','/').replace(/^\//,'')),assets=paths.filter(p=>p.startsWith('dist/assets/')&&p.endsWith('.js'))
const bundle=assets.map(p=>asar.extractFile(archive,path.normalize(p)).toString('utf8')).join('\n')
const features=['test-profile-banner','download-location-settings','pdf-page-navigation','lesson-review-test-bench','bell-editor-modal','dashboard-templates','appearance-category-cards','dashboardLayoutTemplates','dashboard-night-art','schedule-material-subject','lesson-device-dialog','weather-dialog-body','Воскресенье']
for(const feature of features)assert.ok(bundle.includes(feature),'Missing feature: '+feature)
for(const feature of ['lesson-end-reminders','lessonEndReminderMinutes','compact-sidebar-hint','sidebar-profile-layer'])assert.ok(bundle.includes(feature),'Missing reminder/rail feature: '+feature)
for(const feature of ['current-card--timer-focus','current-lesson-bell','data-bell-motion'])assert.ok(bundle.includes(feature),'Missing large clock/bell feature: '+feature)
console.log(JSON.stringify({variant:metadata.studelyxVariant,displayVersion:metadata.studelyxDisplayVersion,build:metadata.studelyxPrivateBuild,freshAssets:freshAssets.length,nativeFiles,features},null,2))
