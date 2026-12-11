export interface AutomationLessonPermission {callNames?:string;raiseOnCue?:boolean;advanceSeconds?:number;lessonId:string;url:string;meetingTitle:string;camera:boolean;microphone:boolean;dayOfWeek:number;startTime:string;endTime?:string;autoLeave?:boolean;leaveOffsetMinutes?:number}
export interface AutomationPermission {userId:string;days:number[];advanceSeconds:number;allowBackground:boolean;lessons:AutomationLessonPermission[];excludedDateRanges?:import('../services/automationCalendar').AutomationDateRange[];riskAcknowledgement:number}
export interface AutomationState {userId?:string;key?:string;stage:string;reason?:string;leaveAt?:number;monitorUntil?:number;captionsAvailable?:boolean;at?:number;saved?:boolean;previousRun?:boolean}
export interface LessonAutomationBridge {
 status(options?:{userId:string}):Promise<{available:boolean;program:string;lastAttempt?:AutomationState&{at:number}}>
 inspect(options:{meetingTitle:string;scope?:'participation'}):Promise<AutomationState&{camera?:boolean;microphone?:boolean;handRaised?:boolean|null;visibleRaisedHands?:number|null}>
 authorize(options:AutomationPermission):Promise<{ok:boolean;token?:string}>
 context(options:{userId:string;enabled:boolean;visible:boolean}):Promise<{ok:boolean}>
 begin(options:{userId:string;key:string;lessonId:string;url:string;target:number;token:string;endTime?:string}):Promise<AutomationState>
 cancel():Promise<{ok:boolean}>
 onState(callback:(state:AutomationState)=>void):()=>void
 onTick?(callback:()=>void):()=>void
}
