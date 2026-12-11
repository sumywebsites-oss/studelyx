import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import {waitForData} from './browserWait.mjs'
const {_electron}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const directory=await mkdtemp(path.join(os.tmpdir(),'studelyx-download-e2e-')),folder=path.join(directory,'chosen-output');await mkdir(folder)
const server=net.createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;await new Promise(resolve=>server.close(resolve))
const app=await _electron.launch({executablePath:path.resolve('node_modules/electron/dist/electron.exe'),args:[path.resolve('tests/electron-stage-five-fixture.cjs'),'--start-in-tray'],env:{...process.env,STUDELYX_TEST_USER_DATA:directory,STUDELYX_TEST_PORT:String(port)},timeout:60000})
try{
 const page=await app.firstWindow();await page.waitForFunction(()=>Boolean(window.studyFlowDesktop?.downloads?.getLocation))
 assert.equal(await app.evaluate(({app})=>app.getPath('userData')),directory)
 await app.evaluate(({dialog},folder)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]})},folder)
 const state=await page.evaluate(()=>window.studyFlowDesktop.downloads.chooseLocation());assert.equal(state.directory,folder)
 await page.evaluate(()=>{for(let i=0;i<2;i++){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['Studelyx local export '+i],{type:'text/plain'}));link.download='QA export.txt';document.body.append(link);link.click();link.remove()}})
 await waitForData(page,async()=>{const{downloads}=await window.studyFlowDesktop.downloads.list();return downloads.filter(d=>d.status==='successful').length===2},undefined,30000)
 const records=await page.evaluate(async()=>(await window.studyFlowDesktop.downloads.list()).downloads)
 assert.equal(new Set(records.map(r=>r.localUri)).size,2)
 for(const record of records){assert.equal(path.dirname(record.localUri),folder);assert.match(await readFile(record.localUri,'utf8'),/^Studelyx local export [01]$/)}
 await page.reload();await page.waitForFunction(()=>Boolean(window.studyFlowDesktop?.downloads?.getLocation));assert.equal((await page.evaluate(()=>window.studyFlowDesktop.downloads.getLocation())).directory,folder)
 assert.equal((await page.evaluate(()=>window.studyFlowDesktop.downloads.resetLocation())).custom,false)
 console.log('PASS: real hidden Electron main/preload, chosen local export folder, two blob downloads with separate names and verified bytes, settings persistence/reset; isolated Windows profile')
}finally{await app.close()}
