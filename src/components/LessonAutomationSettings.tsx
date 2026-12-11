import {useEffect,useRef,useState} from 'react'
import {HostedWebFeature} from './HostedWebFeature'
import {useLiveQuery} from 'dexie-react-hooks'
import {Capacitor} from '@capacitor/core'
import {Radio,Camera,Mic,Monitor,ShieldAlert,ChevronDown} from 'lucide-react'
import {db} from '../database/db'
import {subjectName} from '../i18n'
import type {Language} from '../types'
import {Switch} from './Switch'
import {AutomationCalendarSettings} from './AutomationCalendarSettings'
import {LessonAlgorithmEditor,LessonExitSettings} from './LessonAlgorithmEditor'
import {AutomationDayPreview} from './AutomationDayPreview'
import {AutomationRiskDialog} from './AutomationRiskDialog'
import {useAppStore} from '../store/useAppStore'
import {localDateKey} from '../services/schedule'
import {readAutoOpenSettings,saveAutoOpenSettings} from '../services/lessonAutoOpen'
import {automationMessage} from '../services/lessonAutomationMessages'
import type {AutomationState} from '../types/lessonAutomation'
import {AUTOMATION_RISK_VERSION,automationRule,autoLessonUrl,teamsLessonUrl,lessonExitMinute,type LessonAutoOpenOptions,type LessonAutomationRule} from '../services/lessonAutoOpenModel'

function TeamsScreenCheck({title,available,ru}:{title:string;available:boolean;ru:boolean}){
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 useEffect(()=>setMessage(''),[title])
 const inspect=async(participation=false)=>{
  setBusy(true);setMessage('')
  try{const state=await window.studyFlowDesktop?.lessonAutomation?.inspect({meetingTitle:title,...(participation?{scope:'participation' as const}:{})});
   if(participation&&state?.stage==='participation-check'){
    const hand=state.handRaised===true?(ru?'поднята':'піднята'):state.handRaised===false?(ru?'опущена':'опущена'):(ru?'не распознана':'не розпізнана');
    setMessage((ru?`Твоя рука: ${hand}. Поднятых рук в доступном списке: ${state.visibleRaisedHands??'неизвестно'}.`:`Твоя рука: ${hand}. Піднятих рук у доступному списку: ${state.visibleRaisedHands??'невідомо'}.`)+(ru?' Ничего не нажато. Если список не распознан, открой «Участники» в тестовой встрече.':' Нічого не натиснуто. Якщо список не розпізнано, відкрий «Учасники» в тестовій зустрічі.'));return
   }
   const reasons:Record<string,string>={'meeting-title-mismatch':ru?'Название встречи не совпало.':'Назва зустрічі не збіглася.','device-state-unknown':ru?'Не удалось прочитать состояния устройств. Вход будет остановлен.':'Не вдалося прочитати стани пристроїв. Вхід буде зупинено.','prejoin-not-found':ru?'Открой экран Teams перед входом, не сам звонок.':'Відкрий екран Teams перед входом, не сам дзвінок.','ambiguous-window':ru?'Открыто несколько экранов входа. Оставь один.':'Відкрито кілька екранів входу. Залиш один.'}
   reasons['existing-meeting']=ru?'Уже распознан звонок или лобби Teams. Проверка ничего не закрывала.':'Уже розпізнано дзвінок або лобі Teams. Перевірка нічого не закривала.'
   reasons['call-state-unknown']=automationMessage('attention','call-state-unknown',ru)
   reasons['participation-call-required']=ru?'Для проверки рук нужна одна открытая тестовая встреча (не экран входа).':'Для перевірки рук потрібна одна відкрита тестова зустріч (не екран входу).'
   reasons['busy']=ru?'Сначала останови автоматизацию; диагностика не вмешивается в активную попытку.':'Спочатку зупини автоматизацію; діагностика не втручається в активну спробу.'
   setMessage(state?.stage==='ready'?(ru?`Экран распознан. Камера: ${state.camera?'включена':'выключена'}, микрофон: ${state.microphone?'включён':'выключен'}. Ничего не изменено.`:`Екран розпізнано. Камера: ${state.camera?'увімкнена':'вимкнена'}, мікрофон: ${state.microphone?'увімкнений':'вимкнений'}. Нічого не змінено.`):reasons[state?.reason??'']??(ru?'Не удалось проверить Teams.':'Не вдалося перевірити Teams.'))
  }catch{setMessage(ru?'Помощник недоступен или Teams не ответил.':'Помічник недоступний або Teams не відповів.')}finally{setBusy(false)}
 }
 return <div><button type="button" className="secondary-button" disabled={!available||busy||title.trim().length<2} onClick={()=>void inspect()}>{busy?(ru?'Проверяю…':'Перевіряю…'):(ru?'Проверить открытый экран Teams':'Перевірити відкритий екран Teams')}</button><p>{ru?'Только чтение: проверка не входит в звонок и не включает устройства.':'Лише читання: перевірка не входить у дзвінок і не вмикає пристрої.'}</p><details className="automation-disclosure"><summary>{ru?'Поднятие руки · в разработке':'Підняття руки · у розробці'}</summary><p>{ru?'Автоматическая реакция ещё не включена. Эта проверка читает только доступные элементы интерфейса тестовой встречи: состояние твоей руки и число видимых поднятых рук. Имена не сохраняются, звук не записывается. Распознавание речи пока не реализовано.':'Автоматична реакція ще не ввімкнена. Ця перевірка читає лише доступні елементи інтерфейсу тестової зустрічі: стан твоєї руки та кількість видимих піднятих рук. Імена не зберігаються, звук не записується. Розпізнавання мовлення поки не реалізовано.'}</p><button type="button" className="secondary-button" disabled={!available||busy||title.trim().length<2} onClick={()=>void inspect(true)}>{ru?'Проверить распознавание рук':'Перевірити розпізнавання рук'}</button></details>{message&&<p role="status">{message}</p>}</div>
}

export function LessonAutoOpenSettings({userId,language}:{userId:string;language:Language}){
 const ru=language==='ru',tr=(r:string,u:string)=>ru?r:u
 const [options,setOptions]=useState(()=>readAutoOpenSettings(userId)),[error,setError]=useState(''),[available,setAvailable]=useState(false),[busy,setBusy]=useState(false),[day,setDay]=useState(new Date().getDay()||7)
 const [tab,setTab]=useState<'settings'|'algorithm'>('settings')
 const [lastAttempt,setLastAttempt]=useState<(AutomationState&{at:number})|undefined>()
 const [expanded,setExpanded]=useState(''),[previewDate,setPreviewDate]=useState(localDateKey())
 const [riskDialog,setRiskDialog]=useState<'enable'|'review'|null>(null),mounted=useRef(true)
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
 const data=useLiveQuery(async()=>{
  const [lessons,subjects,periods,settings]=await Promise.all([db.scheduleLessons.where('userId').equals(userId).toArray(),db.subjects.toArray(),db.bellPeriods.where('userId').equals(userId).toArray(),db.settings.where('userId').equals(userId).first()])
  return lessons.filter(l=>l.isActive).sort((a,b)=>a.dayOfWeek-b.dayOfWeek||a.lessonNumber-b.lessonNumber).map(l=>{const period=periods.find(p=>(!settings?.activeBellScheduleId||p.templateId===settings.activeBellScheduleId)&&p.lessonNumber===l.lessonNumber);return {...l,name:subjectName(subjects.find(s=>s.id===l.subjectId),language),startTime:period?.startTime,endTime:period?.endTime}})
 },[userId,language])
 useEffect(()=>{let alive=true;setLastAttempt(undefined);const bridge=window.studyFlowDesktop?.lessonAutomation;void bridge?.status({userId}).then(s=>{if(alive){setAvailable(s.available);setLastAttempt(s.lastAttempt)}}).catch(()=>{});const unsubscribe=bridge?.onState(state=>{if(alive&&state.userId===userId)setLastAttempt({...state,at:Date.now()})});return()=>{alive=false;unsubscribe?.()}},[userId])
 const join=options.mode==='join',days=options.days??[1,2,3,4,5,6,7]
 const save=(next:LessonAutoOpenOptions)=>{if(!mounted.current||useAppStore.getState().userId!==userId)return false;try{saveAutoOpenSettings(userId,next);setOptions(readAutoOpenSettings(userId));setError('');return true}catch{setError(tr('Не удалось сохранить настройки','Не вдалося зберегти налаштування'));return false}}
 const change=(patch:Partial<LessonAutoOpenOptions>)=>{if(join)void window.studyFlowDesktop?.lessonAutomation?.cancel().catch(()=>{});save({...options,...patch,...(join||patch.mode==='join'?{enabled:false,consentToken:undefined}:{})})}
 const ruleChange=(id:string,patch:Partial<LessonAutomationRule>)=>change({rules:{...options.rules,[id]:{...automationRule(options,id),...patch}}})
 const enable=async(next:LessonAutoOpenOptions)=>{
  if(next.riskAcknowledgement!==AUTOMATION_RISK_VERSION)return
  if(next.mode!=='join'){save({...next,enabled:true});return}
  const allowedDays=next.days??[1,2,3,4,5,6,7]
  const lessons=(data??[]).filter(l=>allowedDays.includes(l.dayOfWeek)&&automationRule(next,l.id).enabled).map(l=>({...automationRule(next,l.id),lessonId:l.id,url:teamsLessonUrl(l.onlineUrl)??'',meetingTitle:automationRule(next,l.id).meetingTitle?.trim()??'',dayOfWeek:l.dayOfWeek,startTime:l.startTime??'',endTime:l.endTime??''}))
  if(!lessons.length||lessons.some(l=>!l.url||!l.startTime||l.meetingTitle.length<2||l.autoLeave&&lessonExitMinute(l.startTime,l.endTime,l.leaveOffsetMinutes)===undefined)){setError(tr('Выбери уроки с действующей ссылкой Teams и временем звонка. Укажи название встречи и проверь интервал: выход должен быть после начала урока и в тот же день.','Обери уроки з чинним посиланням Teams і часом дзвінка. Вкажи назву зустрічі й перевір інтервал: вихід має бути після початку уроку й того самого дня.'));return}
  setBusy(true);setError('');const approvedConfig=JSON.stringify(readAutoOpenSettings(userId))
  try{const result=await window.studyFlowDesktop?.lessonAutomation?.authorize({userId,days:allowedDays,advanceSeconds:next.advanceSeconds,allowBackground:next.allowBackground===true,lessons,excludedDateRanges:next.excludedDateRanges??[],riskAcknowledgement:AUTOMATION_RISK_VERSION});if(result?.ok&&result.token&&approvedConfig===JSON.stringify(readAutoOpenSettings(userId)))save({...next,enabled:true,consentToken:result.token})}
  catch{if(mounted.current)setError(tr('Помощник Teams недоступен. Нужна новая Windows-сборка.','Помічник Teams недоступний. Потрібна нова Windows-збірка.'))}finally{if(mounted.current)setBusy(false)}
 }
 const toggle=(enabled:boolean)=>{
  if(!enabled){void window.studyFlowDesktop?.lessonAutomation?.cancel().catch(()=>{});save({...options,enabled:false,consentToken:undefined});return}
  setError('')
  if(!options.riskNoticeHidden||options.riskAcknowledgement!==AUTOMATION_RISK_VERSION){setRiskDialog('enable');return}
  void enable(options)
 }
 const confirmRisk=(hide:boolean)=>{
  const shouldEnable=riskDialog==='enable',next={...options,riskAcknowledgement:AUTOMATION_RISK_VERSION,riskNoticeHidden:hide}
  // Store the preference only on explicit confirmation, never when closing.
  if(!save(next))return
  setRiskDialog(null)
  if(shouldEnable)void enable(next)
 }
 if(Capacitor.isNativePlatform())return null
 const dayName=(d:number)=>new Intl.DateTimeFormat(ru?'ru-RU':'uk-UA',{weekday:'long'}).format(new Date(2026,8,21+d-1))
 return <section className="lesson-auto-open-settings">
  <header className="automation-heading"><div><h3><Radio size={18}/>{tr('Автоматизация уроков','Автоматизація уроків')}</h3><p>{tr('Выбери действие → настрой уроки → проверь план → включи.','Обери дію → налаштуй уроки → перевір план → увімкни.')}</p></div><span className="automation-state" data-enabled={options.enabled}>{options.enabled?tr('Включена','Увімкнено'):tr('Выключена','Вимкнено')}</span></header>
  <p>{tr('Только этот профиль и устройство. Новые уроки не добавляются в автоматический вход сами. Изменения сохраняются сразу; для Teams после правок нужно снова включить автоматизацию.','Лише цей профіль і пристрій. Нові уроки не додаються до автоматичного входу самі. Зміни зберігаються одразу; для Teams після правок потрібно знову ввімкнути автоматизацію.')}</p>
  {!window.studyFlowDesktop?.lessonAutomation&&<HostedWebFeature feature="automation"/>}
  <div role="tablist" aria-label={tr('Автоматизация уроков','Автоматизація уроків')} className="automation-tabs" onKeyDown={event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
    event.preventDefault()
    const next=event.key==='Home'?'settings':event.key==='End'?'algorithm':tab==='settings'?'algorithm':'settings'
    setTab(next)
    event.currentTarget.querySelector<HTMLButtonElement>('#automation-'+next+'-tab')?.focus()
  }}>
    <button type="button" role="tab" id="automation-settings-tab" aria-controls="automation-settings-panel" aria-selected={tab==='settings'} tabIndex={tab==='settings'?0:-1} onClick={()=>setTab('settings')}>{tr('Настройки','Налаштування')}</button>
    <button type="button" role="tab" id="automation-algorithm-tab" aria-controls="automation-algorithm-panel" aria-selected={tab==='algorithm'} tabIndex={tab==='algorithm'?0:-1} onClick={()=>setTab('algorithm')}>{language==='en'?'Algorithm':'Алгоритм'}</button>
  </div>
  {tab==='settings'?<div role="tabpanel" id="automation-settings-panel" aria-labelledby="automation-settings-tab">
  <details className="automation-disclosure automation-diagnostics"><summary>{tr('Диагностика и последняя попытка','Діагностика й остання спроба')}</summary>
  {lastAttempt&&<div className="automation-last-attempt" role="status"><strong>{tr('Последняя попытка','Остання спроба')}{lastAttempt.previousRun?tr(' · до перезапуска',' · до перезапуску'):''}</strong><p>{automationMessage(lastAttempt.stage,lastAttempt.reason,ru)}</p><small>{new Date(lastAttempt.at).toLocaleString(ru?'ru-RU':'uk-UA')} · {lastAttempt.reason??lastAttempt.stage}</small><p>{lastAttempt.saved===false?tr('Не удалось записать результат на диск. Он доступен только до закрытия приложения.','Не вдалося записати результат на диск. Він доступний лише до закриття застосунку.'):tr('Хранится локально до 14 дней, без ссылок и названий встреч.','Зберігається локально до 14 днів, без посилань і назв зустрічей.')}</p></div>}
  {!lastAttempt&&<p>{tr('Попыток пока нет.','Спроб поки немає.')}</p>}</details>
  <section className="automation-step"><h4><span>1</span>{tr('Как подключаться','Як підключатися')}</h4><div className="automation-config-grid">
   <label>{tr('Действие','Дія')}<select aria-label={tr('Действие','Дія')} disabled={busy} value={options.mode??'open'} onChange={e=>change({mode:e.target.value as 'open'|'join',program:'teams-desktop',rules:{}})}><option value="open">{tr('Открыть ссылку в браузере','Відкрити посилання у браузері')}</option><option value="join">{tr('Войти в звонок автоматически · Windows','Увійти у дзвінок автоматично · Windows')}</option></select></label>
   {join&&<label>{tr('Программа','Програма')}<select aria-label={tr('Программа','Програма')} value="teams-desktop" disabled><option value="teams-desktop">Microsoft Teams · {tr('установленный','встановлений')}</option></select></label>}
   <label>{tr('Когда открывать','Коли відкривати')}<select aria-label={tr('Когда открывать','Коли відкривати')} disabled={busy} value={options.advanceSeconds} onChange={e=>change({advanceSeconds:Number(e.target.value)})}>{[0,30,60,120].map(n=><option value={n} key={n}>{n?tr(`За ${n} секунд до начала`,`За ${n} секунд до початку`):tr('В начале урока','На початку уроку')}</option>)}</select></label>
   {!join&&<label>{tr('Какие уроки','Які уроки')}<select aria-label={tr('Какие уроки','Які уроки')} value={options.selection??'all'} onChange={e=>change({selection:e.target.value as 'all'|'selected',rules:{}})}><option value="all">{tr('Все подходящие ссылки','Усі відповідні посилання')}</option><option value="selected">{tr('Только выбранные уроки','Лише обрані уроки')}</option></select></label>}
  </div>
  <details className="automation-disclosure" aria-label={tr('Поддержка сервисов','Підтримка сервісів')}><summary>{tr('Teams · Windows. Веб, Meet и Zoom — в разработке','Teams · Windows. Веб, Meet та Zoom — у розробці')}</summary><aside className="automation-warning">
   <Monitor size={18} aria-hidden="true"/>
   <div><strong>{tr('Веб-версия, Google Meet и Zoom — в разработке','Вебверсія, Google Meet та Zoom — у розробці')}</strong><p>{tr('Полный автоматический вход и выход пока доступны только для установленного Microsoft Teams в Windows. Для веб-версии Teams, Google Meet и Zoom сейчас можно только автоматически открыть ссылку — присоединиться к звонку нужно вручную.','Повний автоматичний вхід і вихід поки доступні лише для встановленого Microsoft Teams у Windows. Для вебверсії Teams, Google Meet та Zoom зараз можна лише автоматично відкрити посилання — приєднатися до дзвінка потрібно вручну.')}</p></div>
  </aside></details>
  {join&&!available&&<p className="automation-warning" role="status"><Monitor size={18}/>{tr('Полный вход требует Windows-версии Studelyx с новым помощником и установленного Teams. В обычном браузере доступно только открытие ссылки.','Повний вхід потребує Windows-версії Studelyx із новим помічником і встановленого Teams. У звичайному браузері доступне лише відкриття посилання.')}</p>}
  </section>
  <section className="automation-step"><h4><span>2</span>{tr('Расписание и устройства','Розклад і пристрої')}</h4>
  <fieldset disabled={busy}><legend className="sr-only">{tr('Дни и уроки','Дні та уроки')}</legend>
   <div className="automation-days" role="group" aria-label={tr('Дни недели','Дні тижня')}>{[1,2,3,4,5,6,7].map(d=><button type="button" key={d} aria-pressed={day===d} onClick={()=>setDay(d)}><span>{dayName(d)}</span><small>{days.includes(d)?tr('Включён','Увімкнено'):tr('Выключен','Вимкнено')}</small></button>)}</div>
   <label className="schedule-setting-switch"><span>{tr('Автоматизация в этот день','Автоматизація цього дня')} · {dayName(day)}</span><Switch aria-label={tr('Автоматизация в этот день','Автоматизація цього дня')} checked={days.includes(day)} onChange={e=>change({days:e.target.checked?[...days,day]:days.filter(d=>d!==day)})}/></label>
   <div className="automation-lessons">{data===undefined?<p>{tr('Загрузка расписания…','Завантаження розкладу…')}</p>:!data.some(l=>l.dayOfWeek===day)?<p>{tr('На этот день уроков нет. Добавь их в расписание.','На цей день уроків немає. Додай їх у розклад.')}</p>:data.filter(l=>l.dayOfWeek===day).map(l=>{const rule=automationRule(options,l.id),eligible=!!(join?teamsLessonUrl(l.onlineUrl):autoLessonUrl(l.onlineUrl))&&!!l.startTime;return <article className="automation-lesson" key={l.id} data-lesson-id={l.id}>
    <label className="schedule-setting-switch"><span><strong>№ {l.lessonNumber} · {l.name}</strong><small>{l.startTime??'—'}–{l.endTime??'—'} · {eligible?new URL(l.onlineUrl).hostname:tr('Нужны подходящая ссылка и время звонка','Потрібні відповідне посилання та час дзвінка')}</small></span><Switch aria-label={`${tr('Автовход','Автовхід')} · ${l.name} · ${l.lessonNumber}`} disabled={!days.includes(day)||!eligible} checked={eligible&&rule.enabled} onChange={e=>{ruleChange(l.id,{enabled:e.target.checked});setExpanded(e.target.checked?l.id:'')}}/></label>
    {join&&rule.enabled&&eligible&&<><div className="automation-lesson-summary"><small>{tr('Камера','Камера')}: {rule.camera?'ON':'OFF'} · {tr('Микрофон','Мікрофон')}: {rule.microphone?'ON':'OFF'} · {tr('Выход','Вихід')}: {rule.autoLeave?tr('авто','авто'):tr('вручную','вручну')}</small><button type="button" className="secondary-button" aria-expanded={expanded===l.id} onClick={()=>setExpanded(expanded===l.id?'':l.id)}>{tr('Настроить','Налаштувати')} · {l.lessonNumber}<ChevronDown size={16}/></button></div><div className="automation-lesson-details" hidden={expanded!==l.id}><label>{tr('Название встречи в Teams','Назва зустрічі в Teams')}<input aria-label={`${tr('Название встречи','Назва зустрічі')} · ${l.lessonNumber}`} maxLength={200} placeholder={tr('Точно как на экране перед входом','Точно як на екрані перед входом')} value={rule.meetingTitle??''} onChange={e=>ruleChange(l.id,{meetingTitle:e.target.value})}/></label><div className="automation-devices"><label><Camera size={18}/>{tr('Камера','Камера')}<Switch aria-label={`${tr('Камера','Камера')} · ${l.lessonNumber}`} checked={rule.camera} onChange={e=>ruleChange(l.id,{camera:e.target.checked})}/></label><label><Mic size={18}/>{tr('Микрофон','Мікрофон')}<Switch aria-label={`${tr('Микрофон','Мікрофон')} · ${l.lessonNumber}`} checked={rule.microphone} onChange={e=>ruleChange(l.id,{microphone:e.target.checked})}/></label></div>
    <label className="schedule-setting-switch"><span><strong>{tr('Автоматический выход','Автоматичний вихід')}</strong><small>{tr('Только из встречи, в которую вошёл Studelyx. Предупреждение за 15–20 секунд.','Лише із зустрічі, до якої увійшов Studelyx. Попередження за 15–20 секунд.')}</small></span><Switch aria-label={`${tr('Автовыход','Автовихід')} · ${l.lessonNumber}`} checked={rule.autoLeave===true} onChange={e=>ruleChange(l.id,{autoLeave:e.target.checked})}/></label>
    {rule.autoLeave&&<LessonExitSettings rule={rule} start={l.startTime} end={l.endTime} number={l.lessonNumber} ru={ru} onChange={patch=>ruleChange(l.id,patch)}/>}
    <details className="automation-disclosure"><summary>{tr('Проверка экрана Teams','Перевірка екрана Teams')}</summary><TeamsScreenCheck title={rule.meetingTitle??''} available={available} ru={ru}/></details></div></>}
   </article>})}</div>
  </fieldset>
  <details className="automation-disclosure automation-pauses"><summary>{tr('Очные недели и исключения','Очні тижні та винятки')} · {options.excludedDateRanges?.length??0}</summary><AutomationCalendarSettings ranges={options.excludedDateRanges??[]} disabled={busy} ru={ru} onChange={excludedDateRanges=>change({excludedDateRanges})}/></details>
  </section>
  </div>:<div role="tabpanel" id="automation-algorithm-panel" aria-labelledby="automation-algorithm-tab">
    <LessonAlgorithmEditor lessons={data??[]} options={options} language={language} busy={busy} onChange={ruleChange}/>
  </div>}
  <section className="automation-step"><h4><span>3</span>{tr('Проверка и включение','Перевірка й увімкнення')}</h4>
  <AutomationDayPreview userId={userId} language={language} options={options} date={previewDate} onDate={setPreviewDate}/>
  {join&&<label className="schedule-setting-switch"><span><strong>{tr('Работать, когда Studelyx свёрнут','Працювати, коли Studelyx згорнутий')}</strong><small>{tr('ПК должен оставаться включённым и разблокированным.','ПК має залишатися увімкненим і розблокованим.')}</small></span><Switch aria-label={tr('Работать в фоне','Працювати у фоні')} disabled={busy} checked={options.allowBackground===true} onChange={e=>change({allowBackground:e.target.checked})}/></label>}
  <aside className="automation-risk automation-risk-summary"><div><h4><ShieldAlert size={20}/>{tr('Предупреждение и согласие','Попередження та згода')}</h4><small>{options.riskNoticeHidden?tr('Повторный показ выключен для этого профиля и устройства.','Повторний показ вимкнено для цього профілю й пристрою.'):tr('Перед включением появится отдельное окно подтверждения.','Перед увімкненням з’явиться окреме вікно підтвердження.')}</small></div><button type="button" className="secondary-button" disabled={busy} onClick={()=>setRiskDialog('review')}>{tr('Прочитать предупреждение','Прочитати попередження')}</button>{options.riskNoticeHidden&&<button type="button" className="text-link" disabled={busy} onClick={()=>save({...options,riskNoticeHidden:false})}>{tr('Снова показывать','Знову показувати')}</button>}{options.riskAcknowledgement===AUTOMATION_RISK_VERSION&&<button type="button" className="text-link" disabled={busy} onClick={()=>{void window.studyFlowDesktop?.lessonAutomation?.cancel().catch(()=>{});save({...options,enabled:false,consentToken:undefined,riskAcknowledgement:undefined,riskNoticeHidden:false})}}>{tr('Отозвать согласие','Відкликати згоду')}</button>}</aside>
  <label className="schedule-setting-switch automation-enable"><span><strong>{options.enabled?tr('Автоматизация включена','Автоматизацію ввімкнено'):tr('Автоматизация выключена','Автоматизацію вимкнено')}</strong><small>{options.riskAcknowledgement!==AUTOMATION_RISK_VERSION?tr('Для включения подтверди ознакомление с рисками.','Для ввімкнення підтвердь ознайомлення з ризиками.'):join?tr('После изменения настроек включи снова и подтверди разрешение.','Після зміни налаштувань увімкни знову та підтвердь дозвіл.'):tr('До открытия появится предупреждение с кнопкой отмены.','Перед відкриттям з’явиться попередження з кнопкою скасування.')}</small></span><Switch aria-label={tr('Автоматизация включена','Автоматизацію ввімкнено')} disabled={busy||join&&!available||!data} checked={options.enabled} onChange={e=>void toggle(e.target.checked)}/></label>
  <p>{join?tr('Экспериментально: заранее войди в аккаунт в Teams. Название встречи и состояния устройств проверяются перед входом. Неизвестный экран, уже открытый звонок или смена времени — остановка; вход после сна не догоняется. Лобби пропускает организатор. Отмена прекращает попытку, но не завершает уже начатый звонок и не меняет устройства обратно. После изменения расписания повторно включи автоматизацию.','Експериментально: заздалегідь увійди в акаунт у Teams. Назва зустрічі та стани пристроїв перевіряються перед входом. Невідомий екран, уже відкритий дзвінок або зміна часу — зупинка; вхід після сну не наздоганяється. Лобі пропускає організатор. Скасування припиняє спробу, але не завершує вже розпочатий дзвінок і не змінює пристрої назад. Після зміни розкладу повторно ввімкни автоматизацію.'):tr('Studelyx должен быть открыт, виден и разблокирован. В браузере разреши всплывающие окна. Открытие ссылки не нажимает кнопку входа и не управляет камерой/микрофоном.','Studelyx має бути відкритий, видимий і розблокований. У браузері дозволь спливні вікна. Відкриття посилання не натискає кнопку входу та не керує камерою/мікрофоном.')}</p>
  {error&&<p role="alert">{error}</p>}
  </section>
  {riskDialog&&<AutomationRiskDialog ru={ru} join={join} enabling={riskDialog==='enable'} onClose={()=>setRiskDialog(null)} onConfirm={confirmRisk}/>}
 </section>
}
