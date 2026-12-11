import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const requireWorker=createRequire(new URL('../workers/discord-auth/package.json',import.meta.url))
const {Miniflare,Log,LogLevel}=requireWorker('miniflare')
const bundle=await requireWorker('esbuild').build({absWorkingDir:fileURLToPath(new URL('../',import.meta.url)),entryPoints:['workers/community/src/worker.js'],bundle:true,write:false,format:'esm',platform:'node',target:'es2022'})
const site='http://127.0.0.1:5187',project='demo-schedule-runtime',tokens=new Map()
const token=(uid,provider='password')=>{const now=Math.floor(Date.now()/1000);const t='test.'+Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:uid,exp:now+3600,iat:now,auth_time:now,firebase:{sign_in_provider:provider}})).toString('base64url')+'.test';tokens.set(t,uid);return t}
const owner=token('owner'),reader=token('reader'),anonymous=token('guest','anonymous')
const env={SOCIAL_ENABLED:'true',SOCIAL_SERVICE_CREDENTIAL:'test-not-a-real-secret',FIREBASE_PROJECT_ID:project,FIREBASE_API_KEY:'demo-key',SERVICE_UID:'__service',ALLOWED_ORIGINS:site}
const mf=new Miniflare({host:'127.0.0.1',cf:false,logRequests:false,log:new Log(LogLevel.ERROR),workers:[{config:{name:'schedule-runtime',type:'worker',compatibilityDate:'2026-08-31',compatibilityFlags:['nodejs_compat'],manifest:{mainModule:'worker.js',modules:{'worker.js':{type:'esm',contents:bundle.outputFiles[0].text}}},env:{...Object.fromEntries(Object.entries(env).map(([key,value])=>[key,{type:'text',value}])),COMMUNITY:{type:'durable-object',worker:'schedule-runtime',exportName:'Community'}},exports:{default:{type:'worker'},Community:{type:'durable-object',storage:'sqlite'}}},dev:{stripCfConnectingIp:false,outboundService:{type:'fetcher',handler:async request=>{
 const u=new URL(request.url);assert.equal(u.hostname,'identitytoolkit.googleapis.com','No real network');assert.equal(u.pathname,'/v1/accounts:lookup');const input=await request.json();const uid=tokens.get(input.idToken);return Response.json(uid?{users:[{localId:uid,validSince:'0'}]}:{error:'invalid test token'},{status:uid?200:400})
}}}}]})
let ip=10
const call=async(auth,operation,data={},origin=site)=>{const response=await mf.dispatchFetch('https://community.test/',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'198.51.100.'+ip++,...(auth?{Authorization:'Bearer '+auth}:{})},body:JSON.stringify({operation,...data})});return{status:response.status,body:await response.json()}}
const pack={format:'studelyx-schedule',version:3,kind:'schedule',createdAt:new Date().toISOString(),appVersion:'1.0.5',title:'Runtime QA',subjects:[{key:'s',name:'Math',color:'#2695d8'}],bells:[{key:'b',name:'Main',shift:1,periods:[{number:1,start:'08:00',end:'08:40'}]}],activeBell:'b',lessons:Array.from({length:100},(_,i)=>({day:Math.floor(i/20)+1,number:i%20+1,subject:'s',teacher:'Teacher '.repeat(15),room:'12',color:'#2695d8',url:'',materials:[]})),books:[],calendar:[],events:[]}
try{
 await mf.ready
 assert.equal((await call('', 'scheduleRead',{code:'ABCDEF0123456789'})).status,401)
 assert.equal((await call(anonymous,'schedulePublish',{package:pack})).status,401)
 assert.equal((await call(owner,'schedulePublish',{package:pack},'https://untrusted.example')).status,403)
 const published=await call(owner,'schedulePublish',{package:pack});assert.equal(published.status,200,JSON.stringify(published.body));const code=published.body.result.code
 assert.match(code,/^[A-F0-9]{16}$/)
 const found=await call(reader,'scheduleRead',{code});assert.equal(found.status,200);assert.equal(found.body.result.package.lessons.length,100);assert.equal(found.body.result.owner,undefined)
 assert.equal((await call(reader,'scheduleRevoke',{code})).status,403)
 const privatePayload=await call(owner,'schedulePublish',{package:{...pack,email:'secret@example.test'}});assert.equal(privatePayload.status,400)
 assert.equal((await call(owner,'scheduleShares')).body.result.shares.length,1)
 assert.equal((await call(owner,'scheduleRevoke',{code})).status,200)
 assert.equal((await call(reader,'scheduleRead',{code})).status,404)
 assert.equal((await call(reader,'scheduleRead',{code:'x'.repeat(9000)})).status,413)
 console.log('PASS real Worker/SQLite runtime: authenticated mock-Firebase lookup, CORS, large timetable, private schema, owner-only revoke, list, missing code, bounded requests. No external network.')
}finally{await mf.dispose()}
