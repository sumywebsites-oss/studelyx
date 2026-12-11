import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import path from 'node:path'
import * as asar from '@electron/asar'
const stage=process.argv[2]
if(!stage)throw Error('Usage: node tests/verify-teams-preview.mjs <private-build-directory>')
const resources=path.join(stage,'installer','win-unpacked','resources'),archive=path.join(resources,'app.asar')
const metadata=JSON.parse(asar.extractFile(archive,'package.json').toString('utf8'))
assert.equal(metadata.studelyxVariant,'preview');assert.ok(metadata.studelyxPrivateBuild)
assert.deepEqual(asar.extractFile(archive,path.normalize('dist/index.html')),await readFile(path.join(stage,'web','index.html')))
const assets=(await readdir(path.join(stage,'web','assets'))).filter(n=>/\.(js|css)$/.test(n))
for(const name of assets)assert.deepEqual(asar.extractFile(archive,path.join('dist','assets',name)),await readFile(path.join(stage,'web','assets',name)))
const nativeFiles=['electron/main.cjs','electron/preload.cjs','electron/lesson-automation.cjs','electron/lesson-automation-results.cjs','electron/native/TeamsAutomation.cs','electron/native/Studelyx.TeamsAutomation.exe']
for(const file of nativeFiles){const fresh=await readFile(file);assert.deepEqual(asar.extractFile(archive,path.normalize(file)),fresh,file);assert.deepEqual(await readFile(path.join(resources,'app.asar.unpacked',file)),fresh,'Unpacked '+file)}
const js=(await Promise.all(assets.filter(n=>n.endsWith('.js')).map(n=>readFile(path.join(stage,'web','assets',n),'utf8')))).join('\n')
for(const feature of ['automation-days','automation-lesson-details','automation-calendar','automation-last-attempt','waiting-prejoin','excludedDateRanges','teams-desktop','Проверить открытый экран Teams','Автоматизация уроков','lesson-auto-open-notice','Автовыход','Интервал выхода','Свой интервал','Остаться на уроке','leave-warning'])assert.ok(js.includes(feature),feature)
assert.ok(js.includes('dialog[open]'),'Visible-dialog scheduling guard is packaged')
console.log(JSON.stringify({variant:metadata.studelyxVariant,build:metadata.studelyxPrivateBuild,assets:assets.length,nativeFiles,executable:path.join(stage,'installer','win-unpacked','Studelyx-Preview.exe')},null,2))
