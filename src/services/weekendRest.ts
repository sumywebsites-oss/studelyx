export function weekendCountdown(now:Date) {
 if(!Number.isFinite(now.getTime())||![0,6].includes(now.getDay()))return undefined
 const monday=new Date(now);monday.setDate(now.getDate()+(now.getDay()===6?2:1));monday.setHours(0,0,0,0)
 const seconds=Math.max(0,Math.floor((monday.getTime()-now.getTime())/1000))
 return {days:Math.floor(seconds/86400),hours:Math.floor(seconds/3600)%24,minutes:Math.floor(seconds/60)%60,seconds:seconds%60}
}
