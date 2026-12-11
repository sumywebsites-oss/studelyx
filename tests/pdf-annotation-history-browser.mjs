import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.STUDY_TEST_URL||'http://127.0.0.1:5197'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext(),page=await context.newPage()
await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
try{
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:90000})
 await page.locator('.onboarding-page').waitFor()
 const result=await page.evaluate(async()=>{
  const {db}=await import('/src/database/db.ts'),{useAppStore}=await import('/src/store/useAppStore.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{changePdfAnnotations}=await import('/src/services/pdfAnnotations.ts')
  const uid=await createUserProfile({name:'Annotation history QA',grade:8,language:'ru',theme:'dark',includeBooks:false,includeSources:false})
  await useAppStore.getState().selectUser(uid)
  useAppStore.getState().setDefaultUserId(uid)
  await db.books.add({id:'history-book',userId:uid,subjectId:'algebra',titleRu:'QA',titleUk:'QA',currentPage:1,fileId:'history-file'})
  const target={userId:uid,kind:'book',id:'history-book',fileId:'history-file'},key='history-fingerprint'
  const mark={id:'a',page:1,kind:'pen',color:'#ff0000',width:3,points:[{x:.2,y:.3}]}
  let undo=await changePdfAnnotations(target,key,{add:[mark],remove:[]})
  let cycles=0
  for(let i=0;i<30;i++){
   const redo=await changePdfAnnotations(target,key,undo)
   if((await db.books.get(target.id)).pdfAnnotations[key].length!==0)throw Error('Undo did not remove mark')
   undo=await changePdfAnnotations(target,key,redo)
   if(JSON.stringify((await db.books.get(target.id)).pdfAnnotations[key])!==JSON.stringify([mark]))throw Error('Redo lost a mark')
   cycles++
  }
  const replacement=await changePdfAnnotations(target,key,{add:[{...mark,color:'#0000ff'}],remove:[]})
  await changePdfAnnotations(target,key,{add:[{...mark,id:'other-window'}],remove:[]})
  await changePdfAnnotations(target,key,replacement)
  const marks=(await db.books.get(target.id)).pdfAnnotations[key]
  return{cycles,restored:marks.find(m=>m.id==='a').color,otherPreserved:marks.some(m=>m.id==='other-window')}
 })
 assert.deepEqual(result,{cycles:30,restored:'#ff0000',otherPreserved:true})
 console.log('PASS: 30 immediate PDF undo/redo transactions, replacement reversal, independent-window mark preservation')
}finally{await context.close();await browser.close()}
