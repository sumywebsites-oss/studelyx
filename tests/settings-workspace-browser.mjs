import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {waitForData} from './browserWait.mjs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
// Local mock only: exercise the real recovery form without authenticating or sending email.
await context.route('**/src/services/accountEmail.ts*',route=>route.fulfill({contentType:'text/javascript',body:`
 export const watchAccountSession = callback => { callback(); return () => {}; };
 export const loadAccountEmail = async () => ({email:'qa-recovery-with-long-address@example.test',verified:true,hasPassword:false,providers:['google.com']});
 export const addAccountEmailPassword = async () => loadAccountEmail();
 export const confirmAccountSession = async () => {};
 export const requestAccountEmail = async () => {};
 export const resetCloudPassword = async () => {};
`}))
const page=await context.newPage(),errors=[]
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(20000)
const go=path=>page.evaluate(hash=>location.hash=hash,'#'+path)
await mkdir('tests/artifacts',{recursive:true})
try {
 await page.goto(process.env.STUDY_TEST_URL||'http://127.0.0.1:5197',{waitUntil:'domcontentloaded',timeout:90000})
 const uid=await page.evaluate(async()=>{
  const {db}=await import('/src/database/db.ts'),{createUserProfile}=await import('/src/services/setup.ts'),{useAppStore}=await import('/src/store/useAppStore.ts')
  const uid=await createUserProfile({name:'Workspace QA',grade:8,language:'uk',theme:'dark',includeBooks:true,includeSources:false})
  const settings=await db.settings.where('userId').equals(uid).first();await db.settings.update(settings.id,{fontFamily:'Inter',lessonNotifications:false,homeworkNotifications:false,homeworkView:'cards'})
  const subject=(await db.subjects.toArray())[0]
  await db.homework.add({id:'workspace-task',userId:uid,subjectId:subject.id,title:'Перевірка форми',description:'Виконати вправу',status:'pending',dueDate:'2026-09-22',assignedDate:'2026-09-19',attachments:[],personalNote:'Зберегти нотатку'})
  const {startFocusSession,changeFocus}=await import('/src/services/focusSessions.ts')
  for(let i=0;i<2;i++){const s=await startFocusSession(uid,['workspace-task']);await changeFocus(uid,s,'finish')}
  await startFocusSession(uid,['workspace-task'])
  await db.syncAccounts.add({id:'qa-cloud',userId:uid,accountId:'qa-cloud-uid',email:'qa@example.test',provider:'google',createdAt:new Date().toISOString()})
  await useAppStore.getState().selectUser(uid);useAppStore.getState().setDefaultUserId(uid)
  window.__qaTelegram={configured:true,botUsername:'qa',chatId:'test',teacherUsername:'teacher'}
  window.studyFlowDesktop={...window.studyFlowDesktop,telegram:{
   getState:async()=>window.__qaTelegram,
   listChats:async()=>({chats:[]}),
   saveConfig:async input=>{if(window.__qaTelegramSaveFails)throw Error('QA: save rejected');window.__qaTelegram={...window.__qaTelegram,chatId:input.chatId,teacherUsername:input.teacherUsername.replace(/^@/,'')};return window.__qaTelegram},
   diagnose:async()=>{if(window.__qaTelegramCheckFails)throw Error('QA: connection unavailable');return {ok:false,message:'QA: group has no messages',totalUpdates:0,matchingMessages:0}},
   disconnect:async()=>{throw Error('QA: disconnect rejected')}
  }}
  return uid
 })
 await go('/settings');await page.locator('.settings-center').waitFor()
 const nav=page.locator('.settings-navigation')
 assert.equal(await page.locator('.sidebar').isVisible(),false)
 await nav.getByRole('button',{name:'Підключення',exact:true}).click()
 await page.locator('.cloud-sync-card').waitFor({state:'visible'})
 await page.locator('.account-email-fields').first().waitFor({state:'visible'})
 assert.ok(await page.locator('.account-email-panel').evaluate(node=>node.scrollWidth<=node.clientWidth+1))
 assert.equal(await nav.getByRole('button',{name:'Новини',exact:true}).count(),0)
 await page.locator('.settings-connection-tabs').getByRole('button',{name:'Telegram',exact:true}).click()
 await page.locator('.telegram-news-card').waitFor({state:'visible'});assert.equal(await page.locator('.cloud-sync-card').isVisible(),false)
 const secret=page.locator('.telegram-news-card .secret-input');await secret.scrollIntoViewIfNeeded()
 const inputBox=await secret.locator('input').boundingBox(),eyeBox=await secret.locator('button').boundingBox()
 assert.ok(eyeBox.x>=inputBox.x&&eyeBox.x+eyeBox.width<=inputBox.x+inputBox.width+1&&eyeBox.y>=inputBox.y)
 await secret.locator('input').fill('not-a-real-token');await secret.locator('button').click();assert.equal(await secret.locator('input').getAttribute('type'),'text')
 const telegramForm=page.locator('.telegram-config-form')
 assert.equal(await telegramForm.locator('[name=teacherUsername]').inputValue(),'@teacher')
 await telegramForm.locator('[name=teacherUsername]').fill('@teacher-updated')
 await page.evaluate(()=>window.__qaTelegramCheckFails=true)
 await telegramForm.getByRole('button',{name:'Зберегти підключення',exact:true}).click()
 await telegramForm.getByRole('alert').filter({hasText:'Налаштування збережено'}).waitFor()
 assert.equal(await secret.locator('input').inputValue(),'');assert.equal(await secret.locator('input').getAttribute('type'),'password')
 assert.equal(await page.evaluate(()=>window.__qaTelegram.teacherUsername),'teacher-updated')
 await telegramForm.getByRole('button',{name:'Відключити',exact:true}).click()
 await telegramForm.getByRole('alert').filter({hasText:'QA: disconnect rejected'}).waitFor()
 assert.equal(await page.locator('.telegram-connected').isVisible(),true)
 assert.equal(await page.evaluate(async()=>{
   localStorage.setItem('studelyx-telegram-shared-space','qa-original-space');window.__qaTelegramSaveFails=true
   const {saveTelegramNewsConfig}=await import('/src/services/telegramNews.ts')
   try {await saveTelegramNewsConfig({chatId:'',teacherUsername:'',sharedSpaceId:'qa-other-space'})} catch { /* Deliberately rejected by local mock. */ }
   window.__qaTelegramSaveFails=false
   return localStorage.getItem('studelyx-telegram-shared-space')
 }),'qa-original-space')
 await nav.getByRole('button',{name:'Профіль',exact:true}).click();await page.locator('.profile-settings-card').waitFor({state:'visible'});await page.evaluate(()=>scrollTo(0,0))
 const avatar=await page.locator('.profile-settings-form .avatar-editor').boundingBox(),name=await page.locator('.profile-name-field').boundingBox()
 assert.ok(avatar.y+avatar.height<=name.y,'Avatar must not overlap the name field')
 await page.screenshot({path:'tests/artifacts/settings-profile-unified.png'})
 assert.equal(await page.locator('.profile-settings-card .profile-sync-account').count(),0)
 await nav.getByRole('button',{name:'Дані та імпорт',exact:true}).click();await page.locator('.compact-data-card').waitFor({state:'visible'});assert.equal(await page.locator('.about-card').isVisible(),false)
 await nav.getByRole('button',{name:'Розклад',exact:true}).click();await page.locator('.schedule-category-tiles').getByRole('button',{name:/Навчальний тиждень/}).click();await page.locator('.schedule-settings-embedded').waitFor({state:'visible'})
 await page.locator('.schedule-settings-embedded').getByLabel('Тривалість уроку, хв',{exact:true}).fill('50')
 await nav.getByRole('button',{name:'Профіль',exact:true}).click()
 await nav.getByRole('button',{name:'Розклад',exact:true}).click()
 await page.locator('.schedule-category-tiles').getByRole('button',{name:/Навчальний тиждень/}).click()
 assert.equal(await page.locator('.schedule-settings-embedded').getByLabel('Тривалість уроку, хв',{exact:true}).inputValue(),'50')
 await page.locator('.schedule-settings-embedded').getByRole('button',{name:'Зберегти',exact:true}).click();await page.locator('.transient-notice').waitFor()
 await waitForData(page,async uid=>{const {db}=await import('/src/database/db.ts');return (await db.settings.where('userId').equals(uid).first()).schedulePreferences.lessonMinutes===50},uid)
 await page.locator('.transient-notice button').click();assert.equal(await page.locator('.transient-notice').count(),0)
 const search=page.locator('.settings-search input')
 await page.keyboard.press('Control+k');assert.equal(await search.evaluate(node=>node===document.activeElement),true)
 await search.fill('тихі години');await page.locator('.settings-search-results').getByRole('button',{name:/Тихі години/}).click()
 await page.locator('.lesson-sound-settings.settings-search-highlight').waitFor({state:'visible'})
 await go('/settings?section=schedule&scheduleSection=general')
 await search.fill('тихі години');await page.locator('.settings-search-results').getByRole('button',{name:/Тихі години/}).click()
 await page.locator('.lesson-sound-settings.settings-search-highlight').waitFor({state:'visible'})
 await search.fill('якість тексту');await page.locator('.settings-search-results').getByRole('button',{name:/Якість і читабельність/}).click()
 await page.locator('.appearance-font-rendering.settings-search-highlight').waitFor({state:'visible'})
 await search.fill('автозапуск');await page.locator('.settings-search-results').getByRole('button',{name:/Автозапуск/}).click()
 await page.locator('[data-desktop-option=startAtLogin].settings-search-highlight').waitFor({state:'visible'})
 await search.fill('email');await page.locator('.settings-search-results').getByRole('button',{name:/Email/}).click()
 await page.locator('.account-email-panel.settings-search-highlight').waitFor({state:'visible'})
 const searchTargets=await page.evaluate(async()=>{const {settingSearchTargets,settingTargetUrl}=await import('/src/services/settingsSearch.ts');return settingSearchTargets.map(target=>({id:target.id,selector:target.selector,url:settingTargetUrl(target)}))})
 for(const target of searchTargets){
  await go(target.url)
  await page.locator(target.selector).first().waitFor({state:'visible'})
 }
 await page.setViewportSize({width:600,height:850});await nav.getByRole('button',{name:'Підключення',exact:true}).click()
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await page.screenshot({path:'tests/artifacts/settings-connections-narrow.png'})
 await page.setViewportSize({width:1440,height:1000});await go('/homework');await page.locator('.homework-page').waitFor()
 await page.locator('.focus-history summary').click();await page.getByRole('button',{name:'Видалити сесію',exact:true}).first().click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.focusSessions.where('userId').equals(uid).toArray()).length===2},uid)
 await page.getByRole('button',{name:'Очистити історію',exact:true}).click()
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.focusSessions.where('userId').equals(uid).toArray()).length===1},uid)
 assert.equal(await page.evaluate(async()=>{const{db}=await import('/src/database/db.ts');return(await db.homework.get('workspace-task')).status}),'progress')
 assert.equal(await page.evaluate(async uid=>{
  const {db}=await import('/src/database/db.ts'),{deleteFocusHistory}=await import('/src/services/focusSessions.ts')
  const active=await db.focusSessions.where('userId').equals(uid).first()
  await db.focusSessions.put({...active,id:'foreign-history',userId:'foreign-qa',phase:'finished',activeUserId:undefined})
  await deleteFocusHistory(uid,['foreign-history',active.id])
  return !!(await db.focusSessions.get('foreign-history'))&&!!(await db.focusSessions.get(active.id))
 },uid),true)
 await page.screenshot({path:'tests/artifacts/homework-simplified.png'})
 await page.locator('.hw-edit').first().click();const form=page.getByRole('dialog').locator('form.hw-editor')
 await form.locator('[name=title]').fill('Чернетка з розділів')
 await form.getByRole('button',{name:/Матеріали/}).click();await form.locator('[name=pages]').fill('12–14')
 await form.getByRole('button',{name:/Додатково/}).click();assert.equal(await form.locator('[name=personalNote]').inputValue(),'Зберегти нотатку')
 await form.getByRole('button',{name:/Завдання/}).click();assert.equal(await form.locator('[name=title]').inputValue(),'Чернетка з розділів')
 await page.screenshot({path:'tests/artifacts/homework-editor-sections.png'})
 // Invalid hidden required fields reveal their section before browser focus.
 await form.getByRole('button',{name:/Термін/}).click();await form.locator('[name=dueDate]').fill('')
 await form.getByRole('button',{name:/Матеріали/}).click();await form.getByRole('button',{name:'Зберегти',exact:true}).click();await form.locator('[name=dueDate]').waitFor({state:'visible'})
 await form.locator('[name=dueDate]').fill('2026-09-23');await form.getByRole('button',{name:'Зберегти',exact:true}).click()
 await waitForData(page,async()=>{const{db}=await import('/src/database/db.ts');return(await db.homework.get('workspace-task')).pages==='12–14'})
 await page.locator('.transient-notice').waitFor();await page.locator('.transient-notice').waitFor({state:'hidden',timeout:8000})
 await go('/schedule?settings=notifications');await page.locator('.settings-center').waitFor()
 await page.locator('.lesson-sound-settings').waitFor({state:'visible'})
 await go('/schedule');await page.locator('.page-header').getByRole('button',{name:'Додати урок',exact:true}).click()
 const lessonForm=page.getByRole('dialog').locator('form')
 assert.equal(await lessonForm.locator('[name=customSubject]').count(),0)
 await lessonForm.locator('[name=subjectId]').selectOption('custom');await lessonForm.locator('[name=customSubject]').fill('Тестовий урок');assert.equal(await lessonForm.locator('[name=customSubject]').inputValue(),'Тестовий урок')
 await lessonForm.locator('[name=subjectId]').selectOption({index:0});await lessonForm.locator('[name=lessonNumber]').fill('1');await lessonForm.getByRole('button',{name:/Додатково/}).click();await lessonForm.locator('[name=note]').fill('Чернетка уроку')
 await lessonForm.getByRole('button',{name:/Урок/}).click()
 await lessonForm.getByRole('button',{name:'Зберегти',exact:true}).click()
 await page.getByRole('dialog').waitFor({state:'hidden'})
 await waitForData(page,async uid=>{const{db}=await import('/src/database/db.ts');return(await db.scheduleLessons.where('userId').equals(uid).toArray()).some(l=>l.note==='Чернетка уроку')},uid)
 await go('/books');await page.locator('.book-card').first().click()
 const bookDialog=page.getByRole('dialog');await bookDialog.getByRole('button',{name:'Дані книжки / PDF',exact:true}).click()
 const bookForm=page.locator('.book-editor-form');await bookForm.getByRole('tab',{name:'Подробиці',exact:true}).click();await bookForm.locator('[name=year]').fill('2020');await bookForm.locator('[name=publisher]').fill('Навчальне видавництво');await bookForm.locator('[name=bookLanguage]').fill('Українська');await bookForm.locator('[name=description]').fill('Перевірений опис підручника')
 assert.deepEqual(await bookForm.locator('input:invalid,select:invalid,textarea:invalid').evaluateAll(nodes=>nodes.map(node=>({name:node.name,message:node.validationMessage}))),[])
 await bookForm.getByRole('button',{name:'Зберегти',exact:true}).click();await bookForm.waitFor({state:'hidden'})
 await page.locator('.book-card').first().click();await page.locator('.book-details-body').getByText('Навчальне видавництво',{exact:true}).waitFor()
 assert.ok((await page.locator('.book-details-body').innerText()).includes('2020'))
 await page.screenshot({path:'tests/artifacts/book-details-metadata.png'})
 await page.setViewportSize({width:390,height:844});assert.ok(await bookDialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1))
 assert.deepEqual(errors,[])
 console.log('PASS: settings search/deep links/tabs, Telegram save/check/disconnect errors, responsive layout, draft preservation, form validation, scoped session deletion, transient feedback, textbook metadata')
}finally{await browser.close()}
