import { SoftValue } from '../components/SoftValue'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, Check, Coffee, ExternalLink, Pause, Play, SkipForward, Target } from 'lucide-react'
import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import { useTranslation, subjectName } from '../i18n'
import { useNow } from '../hooks/useNow'
import { homeworkPages, homeworkSafeUrl, homeworkTimeLabel, homeworkTitle } from '../services/homeworkModel'
import { homeworkRemaining } from '../services/homeworkOverview'
import { focusDuration, settleFocus } from '../services/focusModel'
import { changeFocus, focusOwner, selectFocusTask, setFocusPresentation, type FocusAction } from '../services/focusSessions'
import type { FocusPresentation } from '../services/focusStrategy'
import { FocusStrategy } from '../components/FocusStrategy'
import { FocusModeSwitch } from '../components/FocusModeSwitch'
import { FocusQueueLauncher } from '../components/FocusQueueLauncher'
import { HomeworkAttachmentGallery } from '../components/HomeworkAttachments'
import { HomeworkGdzResources } from '../components/HomeworkGdzResources'
import '../components/HomeworkWorkspace.css'
import '../components/FocusWorkspace.css'

export function FocusPage() {
  const userId=useAppStore(s=>s.userId)!,{language}=useTranslation(),ru=language==='ru'
  const [params]=useSearchParams(),sessionId=params.get('session'),now=useNow()
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[confirmEnd,setConfirmEnd]=useState(false),guard=useRef(false)
  const [completion,setCompletion]=useState<{id:string;title:string}>()
  const data=useLiveQuery(async()=>({sessions:await db.focusSessions.where('userId').equals(userId).toArray(),homework:await db.homework.where('userId').equals(userId).toArray(),subjects:await db.subjects.toArray(),books:await db.books.where('userId').equals(userId).toArray(),answers:await db.answers.where('userId').equals(userId).toArray()}),[userId])
  const session=sessionId?data?.sessions.find(s=>s.id===sessionId):data?.sessions.find(s=>s.activeUserId===userId)
  const strategyAction=async(mode:FocusPresentation|undefined,taskId?:string)=>{
    if(!session||guard.current)return;guard.current=true;setBusy(true);setError('')
    try{if(mode)await setFocusPresentation(userId,session,mode);else if(taskId){await selectFocusTask(userId,session,taskId);setCompletion(undefined);document.querySelector('.focus-timer-card')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason))}
    finally{guard.current=false;setBusy(false)}
  }
  const action=async(kind:FocusAction)=>{
    if(!session||guard.current)return;guard.current=true;setBusy(true);setError('')
    try{await changeFocus(userId,session,kind);setConfirmEnd(false);if(kind==='complete'){const task=session.queue.find(t=>t.homeworkId===session.currentId);if(task)setCompletion({id:task.homeworkId,title:task.title})}else setCompletion(undefined)}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason))}
    finally{guard.current=false;setBusy(false)}
  }
  if(!data)return <p role="status">{ru?'Загрузка сессии…':'Завантаження сесії…'}</p>
  if(!session)return sessionId?<section className="focus-empty"><Target size={32}/><h1>{ru?'Сессия не найдена':'Сесію не знайдено'}</h1><Link className="primary-button" to="/homework">{ru?'К заданиям':'До завдань'}</Link></section>:<div className="focus-page focus-start-page"><header className="focus-page-header"><h1><Target size={24}/>{ru?'Фокус-режим':'Фокус-режим'}</h1><Link className="secondary-button" to="/homework">{ru?'К заданиям':'До завдань'}</Link></header><p>{ru?'Выбери задания и собери очередь. Таймер начнётся только после нажатия «Начать выполнение».':'Обери завдання й склади чергу. Таймер почнеться лише після натискання «Почати виконання».'}</p><FocusQueueLauncher key={userId} userId={userId} items={data.homework} subjects={data.subjects}/>{!data.homework.some(homeworkRemaining)&&<p role="status">{ru?'Нет незавершённых заданий. Добавь задание в разделе ДЗ, затем вернись сюда.':'Немає незавершених завдань. Додай завдання в розділі ДЗ, потім повернися сюди.'}</p>}</div>
  const foreign=Boolean(session.owner&&session.owner!==focusOwner&&session.leaseUntil>now.getTime())
  // A live query can arrive after the last useNow render. Only the persistence
  // checkpoint detects clock reversal; an older React tick must not flash pause.
  const display=settleFocus(session.owner!==focusOwner&&session.phase==='working'&&!foreign?{...session,phase:'suspended',pauseReason:'interrupted'}:session,Math.max(now.getTime(),session.lastTickAt))
  const finished=display.phase==='finished',working=display.phase==='working',onBreak=display.phase==='break'
  const entry=session.queue.find(task=>task.homeworkId===session.currentId),item=data.homework.find(h=>h.id===session.currentId)
  const available=!!item&&homeworkRemaining(item)
  const book=data.books.find(b=>b.id===item?.bookId),answer=data.answers.find(a=>a.id===item?.answerId)
  const completed=session.queue.filter(task=>task.result==='done'),skipped=session.queue.filter(task=>task.result==='skipped').length
  const remaining=session.queue.filter(task=>task.result==='pending').length
  const label=foreign?(ru?'Открыто в другом окне':'Відкрито в іншому вікні'):finished?(ru?'Итоги сессии':'Підсумки сесії'):working?(ru?'Время сосредоточиться':'Час зосередитися'):onBreak?(ru?'Перерыв — можно выдохнуть':'Перерва — можна перепочити'):display.phase==='ready'?(ru?'Готово. Следующее задание?':'Готово. Наступне завдання?'):(ru?'Таймер приостановлен':'Таймер призупинено')
  const mean=completed.length?completed.reduce((sum,task)=>sum+task.workMs,0)/completed.length:0
  return <div className="focus-page" data-phase={display.phase} data-mode={session.presentation??'classic'}>
    <header className="focus-page-header"><Link className="secondary-button" to="/homework"><ArrowLeft size={16}/>{finished?(ru?'К заданиям':'До завдань'):(ru?'Свернуть':'Згорнути')}</Link><span><Target size={17}/> Focus Mode</span><small>{new Date(session.startedAt).toLocaleDateString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'long'})}</small></header>
    <FocusModeSwitch value={session.presentation??'classic'} disabled={busy||foreign} onChange={mode=>void strategyAction(mode)}/>
    {session.presentation==='strategy'&&<FocusStrategy key={session.id} session={session} subjects={data.subjects} homework={data.homework} disabled={busy||foreign} onStart={id=>void strategyAction(undefined,id)}/>}
    <section className="focus-timer-card">
      <div className="focus-state" role="status">{onBreak?<Coffee size={20}/>:finished?<Check size={20}/>:<Target size={20}/>}<h1>{label}</h1></div>
      {session.presentation==='strategy'&&<div className="focus-mission-title">{!finished&&entry&&<strong>{entry.title}</strong>}<button className="text-link" onClick={()=>document.querySelector('.focus-strategy')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>{ru?'Вернуться на карту':'Повернутися на карту'}</button></div>}
      <div className="focus-time" role="timer" aria-live="off" aria-label={onBreak?(ru?'Текущий перерыв':'Поточна перерва'):(ru?'Чистое время работы':'Чистий час роботи')}><SoftValue value={focusDuration(onBreak?display.currentBreakMs:display.workMs)}/></div>
      <p>{onBreak?(ru?'Текущий перерыв':'Поточна перерва'):(ru?'Чистое время работы':'Чистий час роботи')}</p>
      <div className="focus-metrics">
        <div><small>{ru?'Всего учтено':'Усього враховано'}</small><strong data-metric="total">{focusDuration(display.workMs+display.breakMs+display.awayMs)}</strong></div>
        <div><small>{ru?'Работа':'Робота'}</small><strong data-metric="work">{focusDuration(display.workMs)}</strong></div>
        <div><small>{ru?'Перерывы':'Перерви'} · {display.breaks}</small><strong data-metric="break">{focusDuration(display.breakMs)}</strong></div>
        <div><small>{ru?'Вне таймера':'Поза таймером'}</small><strong data-metric="away">{focusDuration(display.awayMs)}</strong></div>
      </div>
      {!finished&&<>
        <div className="focus-controls">
          {working&&!foreign?<button className="secondary-button" disabled={busy} onClick={()=>void action('pause')}><Pause size={17}/>{ru?'Перерыв':'Перерва'}</button>:<button className="primary-button" disabled={busy||foreign||!available} onClick={()=>void action('resume')}><Play size={17}/>{display.phase==='ready'?(ru?'Начать следующее':'Почати наступне'):(ru?'Продолжить работу':'Продовжити роботу')}</button>}
          <button className={working?'primary-button':'secondary-button'} disabled={busy||foreign||!available} onClick={()=>void action('complete')}><Check size={17}/>{ru?'Задание выполнено':'Завдання виконано'}</button>
          <button className="secondary-button" disabled={busy||foreign} onClick={()=>void action('skip')}><SkipForward size={16}/>{ru?'Пропустить':'Пропустити'}</button>
        </div>
        <p className="focus-policy">{ru?'Таймер работает и при открытии учебника. После сна или остановки браузера — автопауза; неизвестное время не считается работой.':'Таймер працює й під час відкриття підручника. Після сну чи зупинки браузера — автопауза; невідомий час не вважається роботою.'}</p>
        {foreign&&<p className="focus-notice">{ru?'Если предыдущее окно уже закрыто, управление восстановится автоматически в течение 25 секунд. Это защита от двойного отсчёта.':'Якщо попереднє вікно вже закрито, керування відновиться автоматично протягом 25 секунд. Це захист від подвійного відліку.'}</p>}
        {display.phase==='suspended'&&<p className="focus-notice">{display.pauseReason==='clock'?(ru?'Изменилось системное время. Проверьте часы и продолжите вручную.':'Змінився системний час. Перевірте годинник і продовжте вручну.'):(ru?'Продолжите вручную, когда будете готовы. Очередь и уже учтённое время сохранены.':'Продовжте вручну, коли будете готові. Чергу та вже врахований час збережено.')}</p>}
      </>}
      {completion&&<div key={completion.id} className="focus-completion" role="status"><Check size={22}/><div><strong>{ru?'Задание выполнено':'Завдання виконано'}</strong><span>{completion.title}</span></div></div>}
      {error&&<p className="hw-error" role="alert">{error}</p>}
    </section>
    {finished?<section className="focus-summary">
      <h2>{ru?'Ваш результат за сессию':'Ваш результат за сесію'}</h2>
      <div className="focus-metrics"><div><small>{ru?'Выполнено в сессии':'Виконано в сесії'}</small><strong>{completed.length}</strong></div><div><small>{ru?'Пропущено / недоступно':'Пропущено / недоступно'}</small><strong>{skipped}</strong></div><div><small>{ru?'Осталось в очереди':'Залишилося в черзі'}</small><strong>{remaining}</strong></div><div><small>{ru?'Среднее на выполненное':'Середнє на виконане'}</small><strong>{focusDuration(mean)}</strong></div></div>
      <p>{ru?'Незавершённые задания остаются в ДЗ. Итог сохранён; завершение здесь не отправляет работу учителю в Teams.':'Незавершені завдання залишаються в ДЗ. Підсумок збережено; завершення тут не надсилає роботу вчителю в Teams.'}</p>
      <Link to="/homework" className="primary-button">{ru?'Осталось в профиле':'Залишилося в профілі'}: {data.homework.filter(homeworkRemaining).length}<ArrowRight size={16}/></Link>
    </section>:null}
    <div className={'focus-workspace '+(finished?'is-summary':'')}>
      {!finished&&<article className="focus-task-card">
        {item?<>
          <div className="focus-task-meta"><span className="subject-pill">{subjectName(data.subjects.find(s=>s.id===item.subjectId),language)}</span><span>{item.kind==='classwork'?(ru?'Классная работа':'Класна робота'):'ДЗ'}</span><span>{homeworkTimeLabel(item,now,language)}</span></div>
          <h2>{homeworkTitle(item,language)}</h2>
          {!available&&<p className="focus-notice">{ru?'Статус задания изменён вне сессии. Его можно пропустить, не меняя новый статус.':'Статус завдання змінено поза сесією. Його можна пропустити, не змінюючи новий статус.'}</p>}
          <p className="hw-full-text">{ru?item.descriptionRu||item.description:item.description}</p>
          {item.externalInstructions&&<p className="hw-full-text hw-notice">{item.externalInstructions}</p>}
          <div className="hw-reference-grid">{item.paragraphs&&<div><small>{ru?'Параграфы':'Параграфи'}</small><strong>§ {item.paragraphs}</strong></div>}{homeworkPages(item)&&<div><small>{ru?'Страницы':'Сторінки'}</small><strong>{homeworkPages(item)}</strong></div>}{item.exercise&&<div><small>{ru?'Упражнения':'Вправи'}</small><strong>{item.exercise}</strong></div>}</div>
          <section className="hw-resources"><h3><BookOpen size={17}/>{ru?'Материалы к заданию':'Матеріали до завдання'}</h3>
            {book&&<Link to={'/books/'+encodeURIComponent(book.id)+(item.page?'?page='+item.page:'')}><BookOpen size={18}/><span><strong>{ru?book.titleRu||book.titleUk:book.titleUk}</strong><small>{ru?'Открыть учебник — сессия сохранится':'Відкрити підручник — сесія збережеться'}</small></span><ExternalLink size={15}/></Link>}
            {answer&&<Link to={'/answers?answer='+encodeURIComponent(answer.id)}><BookOpen size={18}/><span><strong>{ru?'Связанный ответ':'Пов’язана відповідь'} · {answer.exercise}</strong></span><ExternalLink size={15}/></Link>}
            {(item.links||[]).filter(link=>homeworkSafeUrl(link.url)).map(link=><a href={homeworkSafeUrl(link.url)} key={link.id} target="_blank" rel="noopener noreferrer"><ExternalLink size={17}/><span><strong>{link.title||new URL(link.url).hostname}</strong><small>{new URL(link.url).hostname}</small></span></a>)}
            {!book&&!answer&&!item.links?.length&&!item.attachments?.length&&<p className="focus-policy">{ru?'Пока без материалов. Их можно добавить в карточке задания.':'Поки без матеріалів. Їх можна додати в картці завдання.'}</p>}
            <HomeworkAttachmentGallery attachmentIds={item.attachments||[]} language={language}/>
          </section>
          <HomeworkGdzResources inline item={item} language={language}/>
          {item.personalNote&&<section><h3>{ru?'Моя заметка':'Моя нотатка'}</h3><p className="hw-full-text hw-notice">{item.personalNote}</p></section>}
          <Link className="text-link" to={'/homework?task='+encodeURIComponent(item.id)}>{ru?'Открыть карточку / редактировать':'Відкрити картку / редагувати'}<ArrowRight size={15}/></Link>
          {item.origin==='microsoft-teams'&&<p className="focus-policy">{ru?'«Выполнено» — локальная отметка. Отправка в Teams доступна отдельно в карточке задания.':'«Виконано» — локальна позначка. Надсилання в Teams доступне окремо в картці завдання.'}</p>}
        </>:<><h2>{entry?.title}</h2><p className="focus-notice">{ru?'Задание удалено или недоступно. Пропустите его, чтобы продолжить очередь.':'Завдання видалено або недоступне. Пропустіть його, щоб продовжити чергу.'}</p></>}
      </article>}
      <aside className="focus-queue-card"><header><h2>{ru?'Ваша очередь':'Ваша черга'}</h2><span><SoftValue value={completed.length}/> / <SoftValue value={session.queue.length}/></span></header><progress value={completed.length} max={session.queue.length} aria-label={ru?'Выполнено заданий':'Виконано завдань'}/><small>{ru?'Осталось в очереди':'Залишилося в черзі'}: {remaining} · {ru?'пропущено':'пропущено'}: {skipped}</small>
        <ol>{session.queue.map((task,index)=><li key={task.homeworkId} data-current={!finished&&task.homeworkId===session.currentId} data-result={task.result}><span className="focus-queue-number">{task.result==='done'?<Check size={15}/>:task.result==='skipped'?<SkipForward size={15}/>:index+1}</span><div><strong>{data.homework.find(h=>h.id===task.homeworkId)?homeworkTitle(data.homework.find(h=>h.id===task.homeworkId)!,language):task.title}</strong><small>{task.result==='done'?(ru?'Выполнено':'Виконано'):task.result==='skipped'?(ru?'Пропущено / недоступно':'Пропущено / недоступно'):task.homeworkId===session.currentId&&!finished?(ru?'Сейчас':'Зараз'):(ru?'В очереди':'У черзі')} · {focusDuration(display.queue.find(t=>t.homeworkId===task.homeworkId)?.workMs??task.workMs)}</small></div></li>)}</ol>
      </aside>
    </div>
    {!finished&&<footer className="focus-end">{confirmEnd?<div className="focus-notice"><p>{ru?'Закончить сессию? Итог сохранится, оставшиеся задания не будут отмечены выполненными.':'Закінчити сесію? Підсумок збережеться, решту завдань не буде позначено виконаними.'}</p><div className="focus-controls"><button className="secondary-button" disabled={busy} onClick={()=>setConfirmEnd(false)}>{ru?'Вернуться':'Повернутися'}</button><button className="primary-button" disabled={busy||foreign} onClick={()=>void action('finish')}>{ru?'Сохранить итог':'Зберегти підсумок'}</button></div></div>:<button className="secondary-button" disabled={busy||foreign} onClick={()=>setConfirmEnd(true)}>{ru?'Закончить сессию':'Закінчити сесію'}</button>}</footer>}
  </div>
}
