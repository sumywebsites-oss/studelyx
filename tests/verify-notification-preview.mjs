import assert from 'node:assert/strict'
import {readFile,readdir,stat} from 'node:fs/promises'
import path from 'node:path'
import * as asar from '@electron/asar'

const stage=process.argv[2]
const options=process.argv.slice(3)
if(!stage || options.some(option=>option!=='--main'))throw Error('Usage: node tests/verify-notification-preview.mjs <build-directory> [--main]')
const mainApp=options.includes('--main')
const resources=path.join(stage,'installer','win-unpacked','resources')
const archive=path.join(resources,'app.asar')
const metadata=JSON.parse(asar.extractFile(archive,'package.json').toString('utf8'))
assert.equal(metadata.studelyxVariant,mainApp?'stable':'preview')
assert.equal(metadata.name,'studelyx')
assert.ok(metadata.studelyxPrivateBuild)
if(mainApp)assert.ok(!metadata.studelyxDisplayVersion.includes('Preview'),'Main version must not be labelled Preview')
assert.ok((await stat(path.join(stage,'installer','win-unpacked',mainApp?'Studelyx.exe':'Studelyx-Preview.exe'))).size>0)
assert.deepEqual(asar.extractFile(archive,path.normalize('dist/index.html')),await readFile(path.join(stage,'web','index.html')))
const assets=(await readdir(path.join(stage,'web','assets'))).filter(name=>/\.(?:js|css)$/.test(name))
for(const name of assets)assert.deepEqual(asar.extractFile(archive,path.join('dist','assets',name)),await readFile(path.join(stage,'web','assets',name)),name)
const nativeFiles=['main.cjs','background.cjs','preload.cjs','notification-policy.cjs','notification-popup.cjs','notification-state.cjs','notification-preload.cjs','notification.html','notification.css','notification.js','tray-countdown.cjs','tray-lesson.cjs','taskbar-actions.cjs']
for(const name of nativeFiles)assert.deepEqual(asar.extractFile(archive,'electron/'+name),await readFile('electron/'+name),name)
const helper='electron/native/Studelyx.NotificationState.exe'
assert.deepEqual(await readFile(path.join(resources,'app.asar.unpacked',helper)),await readFile(helper),'Notification helper must be unpacked and current')
const js=assets.filter(name=>name.endsWith('.js'))
const bundle=(await Promise.all(js.map(name=>readFile(path.join(stage,'web','assets',name),'utf8')))).join('\n')
for(const feature of ['desktop-notice-settings','manualGameMode','notificationDisplays','Тихие карточки','Тест уведомления'])assert.ok(bundle.includes(feature),'Missing feature: '+feature)
for(const feature of ['automation-risk-dialog','riskNoticeHidden','Больше не показывать','Отозвать согласие','focus-start-page'])assert.ok(bundle.includes(feature),'Missing quick-action feature: '+feature)
console.log(JSON.stringify({verified:true,variant:metadata.studelyxVariant,build:metadata.studelyxPrivateBuild,assets:assets.length,nativeFiles,helper},null,2))
