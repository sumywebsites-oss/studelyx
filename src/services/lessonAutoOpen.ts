import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {resolveLessonsForDate,localDateKey,getDayOfWeek} from './schedule'
import type {ScheduleLesson,ResolvedLesson} from '../types'
import {autoLessonCandidate,autoLessonUrl,autoOpenOptions,type AutoLessonCandidate,type LessonAutoOpenOptions} from './lessonAutoOpenModel'
import {isDesktopWindowHidden} from './desktopBackground'
import type {AutomationState} from '../types/lessonAutomation'
import {notifyLessonCall} from './lessonCallAlerts'
import {hasVisibleAutomationDialog} from './automationDialog'

const prefix='studelyx-lesson-auto-open-v1:',event='studelyx:auto-open-settings'
export const autoOpenSettingsKey=(userId:string)=>prefix+'settings:'+userId
export function readAutoOpenSettings(userId:string){try{return autoOpenOptions(JSON.parse(localStorage.getItem(autoOpenSettingsKey(userId))||'{}'))}catch{return autoOpenOptions({})}}
export function saveAutoOpenSettings(userId:string,value:LessonAutoOpenOptions){localStorage.setItem(autoOpenSettingsKey(userId),JSON.stringify(autoOpenOptions(value)));window.dispatchEvent(new Event(event))}
const ledgerKey=(userId:string)=>prefix+'handled:'+userId
function ledger(userId:string):Record<string,number>{try{return JSON.parse(localStorage.getItem(ledgerKey(userId))||'{}')}catch{return {}}}
function mark(userId:string,key:string){const now=Date.now(),saved=Object.fromEntries(Object.entries(ledger(userId)).filter(([,time])=>time>now-14*86400000).slice(-199));saved[key]=now;localStorage.setItem(ledgerKey(userId),JSON.stringify(saved))}
export function markManualLessonOpen(userId:string,lessonId:string,date:string){
 const key=JSON.stringify([userId,date,lessonId]);try{mark(userId,key);window.dispatchEvent(new CustomEvent('studelyx:auto-open-manual',{detail:{key}}))}catch{/* A storage failure must not block a user-clicked link. */}
}
export function markManualScheduleLessonOpen(lesson:ScheduleLesson|ResolvedLesson){
 const now=new Date(),date=('occurrenceDate' in lesson?lesson.occurrenceDate:undefined)??(lesson.dayOfWeek===getDayOfWeek(now)?localDateKey(now):undefined)
 if(date)markManualLessonOpen(lesson.userId,lesson.id,date)
}
async function claim(userId:string,key:string){const action=()=>{if(ledger(userId)[key])return false;mark(userId,key);return true};return navigator.locks?navigator.locks.request(prefix+userId,action):action()}
export interface LessonAutoOpenNotice {candidate:AutoLessonCandidate;seconds:number;blocked?:boolean;automation?:AutomationState}

async function schedule(userId:string,now:Date){
 const [settings,lessons,periods,subjects,exceptions,calendar,events]=await Promise.all([db.settings.where('userId').equals(userId).first(),db.scheduleLessons.where('userId').equals(userId).toArray(),db.bellPeriods.where('userId').equals(userId).toArray(),db.subjects.toArray(),db.scheduleExceptions.where('userId').equals(userId).toArray(),db.schoolCalendar.where('userId').equals(userId).toArray(),db.schoolEvents.where('userId').equals(userId).toArray()])
 return resolveLessonsForDate(now,lessons,periods,subjects,exceptions,calendar,events,settings?.activeBellScheduleId)
}
export function openAutoLessonLink(url:string){
 if(!autoLessonUrl(url))return false
 // Electron already intercepts window.open and delegates HTTPS to the system
 // browser. Its denied child window is not a browser popup-blocker signal.
 if(window.studyFlowDesktop?.isDesktop){window.open(url,'_blank','noopener,noreferrer');return true}
 const tab=window.open('about:blank','_blank')
 if(!tab)return false
 tab.opener=null;tab.location.replace(url);return true
}

/** Device-local opt-in. No catch-up, no actions while locked/hidden, and no
 * replay on reload or after a second tab claims the same occurrence. */
export function startLessonAutoOpen(userId:string,show:(notice:LessonAutoOpenNotice|null)=>void){
 let stopped=false,running=false,pending:AutoLessonCandidate|undefined,blocked=false,lastTick=Date.now(),armedAt=Date.now(),wasEnabled=false,joining=false,generation=0,fingerprint=''
 let automation:AutomationState|undefined,automationAt=0
 const bridge=window.studyFlowDesktop?.lessonAutomation
 const clear=()=>{generation++;if(joining)void bridge?.cancel().catch(()=>{});joining=false;automation=undefined;pending=undefined;blocked=false;show(null)}
 const unsubscribe=bridge?.onState(state=>{if(!stopped&&joining&&pending&&state.userId===userId&&state.key===pending.key){if(state.stage==='called-on'){void notifyLessonCall(userId,state.key!,state.at??Date.now()).catch(()=>{});return}automation=state;automationAt=Date.now();show({candidate:pending,seconds:0,automation:state})}})
 const check=async()=>{
  if(stopped||running)return;running=true
  try{
   const now=Date.now(),gap=now-lastTick;lastTick=now
   const options=readAutoOpenSettings(userId),visible=document.visibilityState!=='hidden'&&!isDesktopWindowHidden()
   const native=options.mode==='join',usable=!!(bridge&&options.consentToken&&options.program==='teams-desktop'),foreground=visible||(native&&usable&&options.allowBackground)
   const newFingerprint=JSON.stringify(options)
   if(fingerprint&&fingerprint!==newFingerprint){clear();armedAt=now}fingerprint=newFingerprint
   if(bridge)await bridge.context({userId,enabled:options.enabled&&native&&usable,visible})
   if(!options.enabled||!foreground||native&&!usable||useAppStore.getState().userId!==userId){clear();armedAt=now;wasEnabled=options.enabled;return}
   if(!wasEnabled||gap>5000||gap<0){clear();armedAt=now}wasEnabled=true
   const lessons=await schedule(userId,new Date(now))
   if(stopped||useAppStore.getState().userId!==userId)return
   if(Date.now()-now>3000){clear();armedAt=Date.now();return}
   const currentOptions=readAutoOpenSettings(userId)
   if(JSON.stringify(currentOptions)!==newFingerprint){clear();return}
   const candidates=autoLessonCandidate(userId,new Date(now),lessons,options)
   if(pending){
    // A timetable status edit must not revoke a previously authorized exit.
    // The native runner keeps its original deadline and verifies the exact call.
    // Explicit Stop/disable, lock, profile switch and policy changes still cancel.
    const ownsCall=joining&&automation&&['joined','lobby','leave-warning','leaving'].includes(automation.stage)
    const fresh=candidates.find(c=>c.key===pending!.key&&c.target===pending!.target&&c.url===pending!.url&&c.leaveAt===pending!.leaveAt&&JSON.stringify(c.rule)===JSON.stringify(pending!.rule))
    if((!fresh&&!ownsCall)||now>(pending.leaveAt??automation?.monitorUntil??pending.target)+(native?180_000:60_000)){clear();return}
    if(joining){
     if(automation&&['left','attention','cancelled'].includes(automation.stage)&&now-automationAt>10000){clear();return}
     // Keep ownership in the native runner, not a large toast for the whole lesson.
     if((automation?.leaveAt||automation?.monitorUntil)&&['joined','lobby'].includes(automation.stage)&&now-automationAt>10000)show(null)
     else show({candidate:pending,seconds:0,automation})
     return
    }
    if(blocked){show({candidate:pending,seconds:0,blocked:true});return}
    if(now>=pending.target){
     if(now>pending.target+3000||!foreground||hasVisibleAutomationDialog()){clear();return}
     if(native&&bridge&&options.consentToken){
      joining=true;automation={stage:'opening'};show({candidate:pending,seconds:0,automation});const run=generation
      void bridge.begin({userId,key:pending.key,lessonId:pending.lessonId,url:pending.url,target:pending.target,token:options.consentToken,endTime:pending.lesson.endTime}).then(state=>{if(!stopped&&run===generation&&pending){automation=state;automationAt=Date.now();show({candidate:pending,seconds:0,automation:state})}}).catch(()=>{if(!stopped&&run===generation&&pending){automation={stage:'attention',reason:'unavailable'};automationAt=Date.now();show({candidate:pending,seconds:0,automation})}})
      return
     }
     blocked=!openAutoLessonLink(pending.url)
     if(blocked)show({candidate:pending,seconds:0,blocked:true});else clear()
    }else show({candidate:pending,seconds:Math.ceil((pending.target-now)/1000)})
    return
   }
   // Enter only at the start of the warning window; never a shortened warning
   // after enabling, refresh, sleep or returning to the app midway through it.
   const candidate=candidates.find(c=>c.warningAt>=armedAt&&now>=c.warningAt&&now<c.warningAt+1500)
   if(!candidate||hasVisibleAutomationDialog()||!await claim(userId,candidate.key))return
   if(stopped)return
   pending=candidate;show({candidate,seconds:Math.ceil((candidate.target-now)/1000)})
  }catch{clear()}finally{running=false}
 }
 const timer=window.setInterval(()=>void check(),1000),tick=()=>void check()
 const unsubscribeTick=bridge?.onTick?.(tick)
 const manual=(e:Event)=>{if((e as CustomEvent<{key:string}>).detail.key===pending?.key)clear()}
 window.addEventListener('studelyx:background-tick',tick);window.addEventListener('studelyx:schedule-changed',tick);window.addEventListener(event,tick);document.addEventListener('visibilitychange',tick);window.addEventListener('studelyx:desktop-visibility',tick);window.addEventListener('studelyx:auto-open-manual',manual)
 void check()
 return {cancel:clear,stop:()=>{stopped=true;clear();unsubscribe?.();unsubscribeTick?.();void bridge?.cancel().catch(()=>{});clearInterval(timer);window.removeEventListener('studelyx:background-tick',tick);window.removeEventListener('studelyx:schedule-changed',tick);window.removeEventListener(event,tick);document.removeEventListener('visibilitychange',tick);window.removeEventListener('studelyx:desktop-visibility',tick);window.removeEventListener('studelyx:auto-open-manual',manual)}}
}
