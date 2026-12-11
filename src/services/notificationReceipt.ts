/** A sent request is not a confirmed banner. Retry only explicit/transient failures,
 * never accepted/unconfirmed requests or a user's deliberate notification pause. */
export function notificationReceiptFinal(result:{shown?:boolean;reason?:string;delivery?:string}|undefined){
 return result?.shown===true||['duplicate','paused','unsupported','permission-denied','disabled','deferred'].includes(result?.reason??'')
}
export function schoolNotificationDue(at:number,now:number,expires=at+90_000){return Number.isFinite(at)&&now>=at&&now-at<90_000&&now<expires}
