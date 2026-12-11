import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH })
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce' })
await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort())
await context.route('**/fixture.pdf', route => route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.4\nTEST-ONLY\n' }))
const page = await context.newPage(), errors = []
page.on('pageerror', error => errors.push(error.message))
try {
  await page.goto('http://127.0.0.1:5187'); await page.locator('.onboarding-card').waitFor()
  await page.evaluate(async () => {
    const { db } = await import('/src/database/db.ts')
    const { createUserProfile } = await import('/src/services/setup.ts')
    const { useAppStore } = await import('/src/store/useAppStore.ts')
    const { recoveryStore } = await import('/src/services/recoveryStore.ts')
    const downloads = await import('/src/services/nativeDownloads.ts')
    const points = await import('/src/services/recoveryPoints.ts')
    const same = (a,b,label) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(label + JSON.stringify([a,b])) }
    const rejects = async fn => { let caught = false; try { await fn() } catch { caught = true } same(caught,true,'Must reject') }
    const make = name => createUserProfile({ name, grade: 8, language: 'uk', theme: 'dark', includeSources: false, includeBooks: false })
    const id = await make('Перевірка кошика'), other = await make('Інший тест')
    useAppStore.setState({ userId: id, unlockedUserId: id })
    const { socialCall } = await import('/src/services/socialBackend.ts')
    await rejects(()=>socialCall('trashList'))
    const download = await downloads.downloadFromUrl(location.origin + '/fixture.pdf')
    for (let n=0;n<100;n++) { if ((await downloads.listNativeDownloads()).downloads.find(row => row.id === download.id)?.status === 'successful') break; await new Promise(r=>setTimeout(r,30)) }
    const original = new TextDecoder().decode((await downloads.readDesktopDownload(download.id)).data)
    await downloads.removeNativeDownload(download.id)
    same((await downloads.listNativeDownloads()).downloads.length,0,'Hidden without erasing blob')
    same(new TextDecoder().decode((await downloads.readDesktopDownload(download.id)).data), original,'Blob retained')
    useAppStore.setState({ userId: other }); await rejects(()=>downloads.restoreDownloadRecovery('web:'+download.id, other))
    useAppStore.setState({ userId: id }); await downloads.restoreDownloadRecovery('web:'+download.id, id)
    same((await downloads.listNativeDownloads()).downloads.length,1,'Restore')
    await downloads.removeNativeDownload(download.id)
    await recoveryStore.downloads.update('web:'+download.id,{ deletedAt:'2000-01-01T00:00:00.000Z',days:7 })
    await downloads.purgeDownloadRecovery(); await rejects(()=>downloads.readDesktopDownload(download.id))
    same(await recoveryStore.downloads.count(),0,'Expired files purged')
    const book = { id:'restore-test-book',userId:id,subjectId:'math',titleUk:'Книга',titleRu:'Книга',author:'Тест',color:'#8fa',grade:8,createdAt:new Date().toISOString() }
    await db.books.add(book)
    await db.users.update(id,{ pinHash:'NEVER_SNAPSHOT_CREDENTIAL',cloudRole:'owner' })
    const key = await points.captureRecoveryPoint(id,'Тестова точка')
    const point = await recoveryStore.points.get(key)
    same('users' in point.payload,false,'No account or lock credentials')
    same('syncAccounts' in point.payload,false,'No cloud tokens')
    same(JSON.stringify(point).includes('NEVER_SNAPSHOT_CREDENTIAL'),false,'No secret snapshot')
    await recoveryStore.points.update(key,{payload:{books:[book]}})
    await db.books.update(book.id,{author:'Нове значення'})
    await rejects(()=>points.restoreRecoveryPoint(key,id))
    same((await db.books.get(book.id)).author,'Нове значення','Conflict preserves live record')
    await db.books.delete(book.id); await points.restoreRecoveryPoint(key,id)
    same((await db.books.get(book.id)).author,'Тест','Restored original')
    const slotKey = await points.captureRecoveryPoint(id,'Колізія')
    const note = {id:'old-note',userId:id,entityType:'book',entityId:book.id+':page:1',content:'old'}
    await recoveryStore.points.update(slotKey,{payload:{notes:[note]}})
    await db.notes.add({...note,id:'new-note',content:'new'})
    await rejects(()=>points.restoreRecoveryPoint(slotKey,id))
    same(await db.notes.get('old-note'),undefined,'Semantic slot conflict refused atomically')
    const fake = {id:991,title:'Тест Windows.pdf',description:'test',mimeType:'application/pdf',localUri:'TEST-ONLY-NO-FILE',status:'successful',totalBytes:8,receivedBytes:8,progress:100,reason:0}
    let removed = 0
    window.studyFlowDesktop = {downloads:{list:async()=>({downloads:removed?[]:[fake]}),remove:async()=>{removed++}}}
    await downloads.removeNativeDownload(991); same(removed,0,'Windows native file retained')
    await downloads.restoreDownloadRecovery('windows:991',id); same(removed,0,'Restore does not touch native file')
    await downloads.removeNativeDownload(991)
    await downloads.purgeDownloadRecovery('windows:991',id); same(removed,1,'Final purge delegates exactly once')
    delete window.studyFlowDesktop
    const notifications = []
    const OriginalNotification = window.Notification
    window.Notification = class { static permission='granted'; constructor(title, options){notifications.push({title,...options})} close(){} }
    const { sendBrowserNotification } = await import('/src/services/desktopBackground.ts')
    await db.users.update(id,{pinHash:undefined,ghostMode:{enabled:false}})
    await sendBrowserNotification({userId:id,title:'Lesson',body:'Visible',path:'/schedule',key:'test1'})
    await sendBrowserNotification({userId:id,title:'Homework',body:'Visible',path:'/homework',key:'test2'})
    same(notifications[0].icon === notifications[1].icon,false,'Different actual browser notification icons')
    await db.users.update(id,{ghostMode:{enabled:true,hideNotificationText:true}})
    await sendBrowserNotification({userId:id,title:'PRIVATE',body:'PRIVATE',path:'/news',key:'test3'})
    same(notifications[2].title,'Studelyx','Ghost hides title')
    same(notifications[2].body.includes('PRIVATE'),false,'Ghost hides body')
    window.Notification = OriginalNotification
    // Exercise the export-before-removal cancellation; never download a real user file.
    const { prepareRemovalBackup } = await import('/src/services/backup.ts')
    const originalConfirm = window.confirm, originalClick = HTMLAnchorElement.prototype.click
    let answers = [true,false], clicks = 0
    window.confirm = () => answers.shift() ?? false; HTMLAnchorElement.prototype.click = () => {clicks++}
    try { await rejects(()=>prepareRemovalBackup(id)); same(clicks,1,'Safety backup offered'); same(!!await db.users.get(id),true,'Cancellation leaves profile') }
    finally { window.confirm=originalConfirm; HTMLAnchorElement.prototype.click=originalClick }
    await db.users.update(id,{ghostMode:{enabled:false}})
    const displayDownload=await downloads.downloadFromUrl(location.origin+'/fixture.pdf')
    for(let n=0;n<100;n++){if((await downloads.listNativeDownloads()).downloads.find(row=>row.id===displayDownload.id)?.status==='successful')break;await new Promise(r=>setTimeout(r,30))}
    await downloads.removeNativeDownload(displayDownload.id)
    location.hash='#/trash'
  })
  await page.locator('.extended-trash').waitFor()
  await page.locator('.extended-trash').screenshot({ path:'tests/artifacts/extended-trash-desktop.png' })
  await page.setViewportSize({width:390,height:844})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),'Mobile no overflow')
  await page.locator('.extended-trash').screenshot({path:'tests/artifacts/extended-trash-mobile.png'})
  assert.deepEqual(errors,[])
  console.log('PASS: web binary retention/restore/expiry, ownership, native Windows adapter quarantine/purge, recovery secret exclusion and record/slot conflicts, backup cancel safety, distinct browser icons and ghost privacy, desktop/mobile UI. No real OS files or accounts used.')
} finally { await context.close(); await browser.close() }
