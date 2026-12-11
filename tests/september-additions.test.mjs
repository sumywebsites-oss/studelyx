import {test} from 'node:test'
import assert from 'node:assert/strict'
import {searchScore} from '../src/services/search.ts'
import {safeSettingsReturn} from '../src/services/settingsReturn.ts'
import {subjectOverview,sortSubjectOverviews} from '../src/services/subjectOverview.ts'
import {debtReminderDue,debtReminderSlot,validDebtReminders,DEFAULT_DEBT_REMINDERS} from '../src/services/debtReminderModel.ts'
import {settingsFile,settingsSources,settingsTransferPatch,transferableSettings} from '../src/services/settingsTransferModel.ts'
import {weekendCountdown} from '../src/services/weekendRest.ts'
test('search recognizes exact wrong-layout examples and keyboard punctuation',()=>{
 for(const query of ['erhfbycrbq zpsr','erhfbycmrf vjdf','украинский язык','українська мова'])assert.ok(searchScore('Українська мова Украинский язык',query)>0,query)
 assert.ok(searchScore('Хімія Химия','[svsz')>0)
 assert.equal(searchScore('Алгебра','несуществующий предмет'),0)
})
test('settings return preserves route and query but rejects external and recursive paths',()=>{
 for(const path of ['/schedule?tab=calendar','/books/a-12','/homework?filter=overdue','/'])assert.equal(safeSettingsReturn(path),path)
 for(const path of ['//evil.test','https://evil.test','/settings?section=data','/onboarding','/../x','/x\\evil','/x?bad\nroute',null])assert.equal(safeSettingsReturn(path),'/')
})
test('subject summary weights grades consistently, counts only real debts and deduplicates teachers',()=>{
 const subject={id:'s',nameRu:'Алгебра',nameUk:'Алгебра'},other={id:'o',nameRu:'Биология',nameUk:'Біологія'}
 const data={books:[{subjectId:'s',progress:80},{subjectId:'s',progress:20}],grades:[{subjectId:'s',value:12,kind:'control'},{subjectId:'s',value:8}],homework:[{subjectId:'s',status:'pending',dueDate:'2020-01-01'},{subjectId:'s',status:'done',dueDate:'2020-01-01'}],lessons:[{subjectId:'s',isActive:true,teacher:'Учитель'},{subjectId:'s',isActive:true,teacher:'Учитель'},{subjectId:'s',isActive:false,teacher:'Старый'}]}
 const row=subjectOverview(subject,data,new Date('2026-09-20')),empty=subjectOverview(other,data)
 assert.equal(row.average,11);assert.equal(row.debts,1);assert.equal(row.progress,50);assert.deepEqual(row.teachers,['Учитель'])
 for(const sort of ['grades','debts','progress'])assert.equal(sortSubjectOverviews([empty,row],sort,true)[0].subject.id,'s')
})
test('hourly series accepts custom count, unlimited, spans dates, no missed-slot burst',()=>{
 const p={...DEFAULT_DEBT_REMINDERS,enabled:true,time:'09:00',intervalMinutes:60,repeatCount:1000}
 assert.equal(validDebtReminders(p),true);assert.equal(validDebtReminders({...p,repeatCount:0}),true)
 for(const n of [-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(validDebtReminders({...p,repeatCount:n}),false)
 assert.equal(debtReminderSlot(p,new Date('2026-09-20T14:45:00')),'2026-09-20T14:00')
 assert.equal(debtReminderDue(p,'2026-09-20',new Date('2026-09-20T14:59:59'),'2026-09-20T14:00',2),false)
 assert.equal(debtReminderDue(p,'2026-09-20',new Date('2026-09-20T15:00:00'),'2026-09-20T14:00',2),true)
 assert.equal(debtReminderDue(p,'2026-09-20',new Date('2026-09-21T09:00:00'),'2026-09-20T23:00',15),true)
 assert.equal(debtReminderDue({...p,repeatCount:10},'2026-09-20',new Date('2026-09-21T09:00:00'),'2026-09-20T18:00',10),false)
 assert.equal(debtReminderDue({...p,repeatCount:0},'2026-09-20',new Date('2026-09-21T09:00:00'),'2026-09-20T18:00',1000),true)
 assert.equal(debtReminderDue(p,'2026-09-20',new Date('2026-09-20T15:00:00'),undefined),false)
})
test('selective settings import has a field allowlist and never moves identity, credentials or receipts',()=>{
 const input={id:'foreign',userId:'foreign',theme:'light',fontSize:'normal',lessonNotifications:true,sidebarPosition:'right',debtReminderLastDate:'2000-01-01',debtReminderSeriesCount:100,token:'secret',customFontData:'secret',dashboardCanvas:{secret:true},debtReminders:{...DEFAULT_DEBT_REMINDERS,enabled:true,token:'secret'}}
 assert.deepEqual(settingsTransferPatch(input,['appearance']),{theme:'light',fontSize:'normal'})
 const exported=settingsFile(input,['appearance','notifications','layout'])
 assert.ok(!JSON.stringify(exported).includes('secret'));assert.ok(!JSON.stringify(exported).includes('foreign'))
 assert.equal(settingsSources(exported)[0].settings.theme,'light')
 assert.deepEqual(transferableSettings({theme:'purple',uiScale:9000}).skipped,['theme','uiScale'])
 assert.throws(()=>settingsTransferPatch({theme:'light'},[]));assert.throws(()=>settingsSources({format:'studelyx-settings',version:200,settings:{}}))
})
test('settings can be selected from a backup without restoring other profiles',()=>{
 const sources=settingsSources({app:'Studelyx',version:11,users:[{id:'a',name:'A'},{id:'b',name:'B'}],settings:[{id:'sa',userId:'a',theme:'dark'},{id:'sb',userId:'b',theme:'light'}],files:[{data:'private'}]})
 assert.equal(sources[1].name,'B');assert.deepEqual(settingsTransferPatch(sources[1].settings,['appearance']),{theme:'light'})
})
test('weekend countdown targets local Monday midnight, not an invented lesson',()=>{
 assert.deepEqual(weekendCountdown(new Date('2026-09-20T23:59:59')),{days:0,hours:0,minutes:0,seconds:1})
 assert.equal(weekendCountdown(new Date('2026-09-21T00:00:00')),undefined)
 assert.deepEqual(weekendCountdown(new Date('2026-09-19T12:00:00')),{days:1,hours:12,minutes:0,seconds:0})
})
