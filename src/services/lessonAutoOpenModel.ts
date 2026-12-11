import type {ResolvedLesson} from '../types/index.ts'
import {automationDateRanges,isAutomationDateExcluded,type AutomationDateRange} from './automationCalendar.ts'
export interface LessonAutomationRule {callNames?:string;raiseOnCue?:boolean;advanceSeconds?:number;warningSeconds?:number;enabled:boolean;camera:boolean;microphone:boolean;meetingTitle?:string;autoLeave?:boolean;leaveOffsetMinutes?:number;leaveDelayMinutes?:number}
export function lessonExitMinute(startTime:string|undefined,endTime:string|undefined,offset=0){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime??'')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime??'')||!Number.isInteger(offset)||Math.abs(offset)>1439)return undefined
 const minutes=(t:string)=>{const [h,m]=t.split(':').map(Number);return h*60+m},start=minutes(startTime!),end=minutes(endTime!),exit=end+offset
 return end>start&&exit>start&&exit<1440?exit:undefined
}
export interface LessonAutoOpenOptions {
 enabled:boolean;advanceSeconds:number;mode?:'open'|'join';program?:'teams-desktop'|'teams-edge';
 days?:number[];selection?:'all'|'selected';rules?:Record<string,LessonAutomationRule>;allowBackground?:boolean;consentToken?:string;excludedDateRanges?:AutomationDateRange[];riskAcknowledgement?:number;riskNoticeHidden?:boolean
}
export const AUTO_OPEN_WARNING_MS=15_000
export const lessonAdvanceChoices=[0,30,60,120] as const
export const lessonWarningChoices=[15,30,60] as const
export function automationTiming(options:LessonAutoOpenOptions,rule:LessonAutomationRule){
 return {advanceSeconds:rule.advanceSeconds??options.advanceSeconds,warningSeconds:rule.warningSeconds??AUTO_OPEN_WARNING_MS/1000}
}
/** Bump when the scope of unattended actions or the risk notice changes. */
export const AUTOMATION_RISK_VERSION=1
export function autoOpenOptions(value:unknown):LessonAutoOpenOptions {
 const v=value&&typeof value==='object'?value as Record<string,unknown>:{}
 const excludedDateRanges=automationDateRanges(v.excludedDateRanges)
 const rules:Record<string,LessonAutomationRule>={}
 if(v.rules&&typeof v.rules==='object'&&!Array.isArray(v.rules))for(const [id,value] of Object.entries(v.rules).slice(0,500)){
  if(!id||id.length>200||['__proto__','constructor','prototype'].includes(id)||!value||typeof value!=='object')continue
  const r=value as Record<string,unknown>,offset=r.leaveOffsetMinutes??r.leaveDelayMinutes??0,validOffset=Number.isInteger(offset)&&Math.abs(Number(offset))<=1439
  rules[id]={
   ...(typeof r.callNames==='string'&&r.callNames.trim()?{callNames:r.callNames.trim().slice(0,150)}:{}),
   ...(r.raiseOnCue===true?{raiseOnCue:true}:{}),
    ...(lessonAdvanceChoices.some(n=>n===r.advanceSeconds)?{advanceSeconds:Number(r.advanceSeconds)}:{}),
    ...(lessonWarningChoices.some(n=>n===r.warningSeconds)?{warningSeconds:Number(r.warningSeconds)}:{}),
    enabled:r.enabled===true,camera:r.camera===true,microphone:r.microphone===true,meetingTitle:typeof r.meetingTitle==='string'?r.meetingTitle.trim().slice(0,200):'',autoLeave:r.autoLeave===true&&validOffset,leaveOffsetMinutes:validOffset?Number(offset):0}
 }
 return {enabled:v.enabled===true&&v.riskAcknowledgement===AUTOMATION_RISK_VERSION,riskAcknowledgement:v.riskAcknowledgement===AUTOMATION_RISK_VERSION?AUTOMATION_RISK_VERSION:undefined,excludedDateRanges,advanceSeconds:[0,30,60,120].includes(Number(v.advanceSeconds))?Number(v.advanceSeconds):0,
  riskNoticeHidden:v.riskNoticeHidden===true&&v.riskAcknowledgement===AUTOMATION_RISK_VERSION,
  mode:v.mode==='join'?'join':'open',program:v.program==='teams-edge'?'teams-edge':'teams-desktop',allowBackground:v.allowBackground===true,
  days:Array.isArray(v.days)?[...new Set(v.days.filter((day):day is number=>Number.isInteger(day)&&Number(day)>=1&&Number(day)<=7))].sort():[1,2,3,4,5,6,7],
  selection:v.selection==='selected'?'selected':'all',rules,consentToken:typeof v.consentToken==='string'&&/^[a-f0-9]{64}$/.test(v.consentToken)?v.consentToken:undefined}
}
export function teamsLessonUrl(value?:string){const safe=autoLessonUrl(value);if(!safe)return undefined;const url=new URL(safe);return safe.length<4096&&['teams.microsoft.com','teams.live.com','teams.cloud.microsoft'].includes(url.hostname)&&/^\/(l\/meetup-join\/|meet\/)\S+/.test(url.pathname)?safe:undefined}
export function automationRule(options:LessonAutoOpenOptions,lessonId:string){return options.rules?.[lessonId]??{enabled:options.mode!=='join'&&options.selection!=='selected',camera:false,microphone:false,autoLeave:false,leaveOffsetMinutes:0}}
/** Automatic launches are narrower than ordinary, user-clicked lesson links. */
export function autoLessonUrl(value?:string){
 try{const url=new URL(value??'');if(url.protocol!=='https:'||url.username||url.password||url.port)return undefined
 const h=url.hostname.toLowerCase(),allowed=['meet.google.com','teams.microsoft.com','teams.live.com','teams.cloud.microsoft','zoom.us'].includes(h)||h.endsWith('.zoom.us')
 return allowed?url.href:undefined}catch{return undefined}
}
export function autoLessonCandidate(userId:string,date:Date,lessons:ResolvedLesson[],options:LessonAutoOpenOptions){
 if(!options.enabled||options.riskAcknowledgement!==AUTOMATION_RISK_VERSION||isAutomationDateExcluded(date,options.excludedDateRanges)||!(options.days??[1,2,3,4,5,6,7]).includes(date.getDay()||7))return []
 return lessons.flatMap(lesson=>{
  const rule=automationRule(options,lesson.id),url=options.mode==='join'?teamsLessonUrl(lesson.onlineUrl):autoLessonUrl(lesson.onlineUrl)
  if(!rule.enabled||!url||lesson.actualRecord?.actualEndConfirmed||lesson.actualRecord?.asynchronous||lesson.exception?.asynchronous||!/^([01]\d|2[0-3]):[0-5]\d$/.test(lesson.startTime))return []
  const start=new Date(date);const [h,m]=lesson.startTime.split(':').map(Number);start.setHours(h,m,0,0)
  if(!Number.isFinite(start.getTime()))return []
  const timing=automationTiming(options,rule),target=start.getTime()-timing.advanceSeconds*1000
  let leaveAt:number|undefined
  if(options.mode==='join'&&rule.autoLeave){
   const minute=lessonExitMinute(lesson.startTime,lesson.endTime,rule.leaveOffsetMinutes??rule.leaveDelayMinutes??0);if(minute===undefined)return []
   const end=new Date(date);end.setHours(0,minute,0,0);leaveAt=end.getTime()
  }
  return [{key:JSON.stringify([userId,lesson.occurrenceDate,lesson.id]),lessonId:lesson.id,url,target,warningAt:target-timing.warningSeconds*1000,leaveAt,lesson,rule,mode:options.mode??'open',program:options.program??'teams-desktop'}]
 }).sort((a,b)=>a.target-b.target)
}
export type AutoLessonCandidate=ReturnType<typeof autoLessonCandidate>[number]
