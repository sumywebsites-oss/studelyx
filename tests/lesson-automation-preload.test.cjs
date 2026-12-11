const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('preload forwards profile scope with automation status and exposes no generic IPC',async()=>{
 let api;const calls=[],listeners=new Map();
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../electron/preload.cjs'),'utf8'),{require:name=>{
  assert.equal(name,'electron');return {contextBridge:{exposeInMainWorld:(name,value)=>{if(name==='studyFlowDesktop')api=value}},ipcRenderer:{invoke:async(...args)=>{calls.push(args);return {available:true}},on:(name,callback)=>listeners.set(name,callback),removeListener:name=>listeners.delete(name)}};
 }});
 const options={userId:'qa'};await api.lessonAutomation.status(options);assert.deepEqual(calls,[['studyflow:lesson-automation:status',options]]);
 assert.equal(api.invoke,undefined);assert.equal(api.send,undefined);
 let state;const unsubscribe=api.lessonAutomation.onState(value=>{state=value});listeners.get('studyflow:lesson-automation:state')({}, {stage:'waiting-prejoin'});assert.equal(state.stage,'waiting-prejoin');unsubscribe();assert.equal(listeners.size,0);
});
