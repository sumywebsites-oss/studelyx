export interface AutomationDateRange {start:string;end:string}
export function validAutomationDate(value:unknown):value is string {
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false
 const date=new Date(value+'T12:00:00Z')
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value
}
/** Strict and all-or-nothing: dropping a malformed exclusion could launch a call. */
export function automationDateRanges(value:unknown):AutomationDateRange[] {
 if(value===undefined)return []
 if(!Array.isArray(value)||value.length>100)throw Error('invalid-date-ranges')
 const ranges=value.map(r=>{
  if(!r||!validAutomationDate(r.start)||!validAutomationDate(r.end)||r.start>r.end)throw Error('invalid-date-range')
  return {start:r.start as string,end:r.end as string}
 }).sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end))
 const merged:AutomationDateRange[]=[]
 for(const range of ranges){const last=merged.at(-1);if(last&&range.start<=last.end)last.end=last.end>range.end?last.end:range.end;else merged.push({...range})}
 return merged
}
export function isAutomationDateExcluded(date:Date,ranges:AutomationDateRange[]=[]){
 const key=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
 return ranges.some(r=>key>=r.start&&key<=r.end)
}
export function shiftAutomationDate(key:string,days:number){
 if(!validAutomationDate(key)||!Number.isInteger(days))throw Error('invalid-date')
 const date=new Date(key+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10)
}
export function automationWeek(key:string):AutomationDateRange {
 if(!validAutomationDate(key))throw Error('invalid-date')
 const start=shiftAutomationDate(key,-((new Date(key+'T12:00:00Z').getUTCDay()+6)%7))
 return {start,end:shiftAutomationDate(start,6)}
}
export function setAutomationWeek(ranges:AutomationDateRange[],week:AutomationDateRange,enabled:boolean){
 const clean=automationDateRanges(ranges),[period]=automationDateRanges([week])
 if(!enabled)return automationDateRanges([...clean,period])
 // Restoring one week must not restore the rest of a larger paused interval.
 return automationDateRanges(clean.flatMap(r=>r.end<period.start||r.start>period.end?[r]:[
  ...(r.start<period.start?[{start:r.start,end:shiftAutomationDate(period.start,-1)}]:[]),
  ...(r.end>period.end?[{start:shiftAutomationDate(period.end,1),end:r.end}]:[]),
 ]))
}
