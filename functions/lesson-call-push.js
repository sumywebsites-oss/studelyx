import {onDocumentCreated} from 'firebase-functions/v2/firestore'
import {getFirestore} from 'firebase-admin/firestore'
import {getMessaging} from 'firebase-admin/messaging'

export function lessonSignalMessage(event,device,now){
  if(event.kind!=='called-on'||!Number.isSafeInteger(event.at)||event.at>now+3000||now-event.at>=90000)return null
  if(typeof device.token!=='string'||device.token.length<20||device.token.length>4096||!/^[-\w]{1,128}$/.test(event.uid)||!/^[-\da-f]{36}$/i.test(device.id)||!/^[a-f\d]{64}$/.test(event.id))return null
  return {token:device.token,data:{kind:'called-on',uid:event.uid,binding:device.id,id:event.id,at:String(event.at)},android:{priority:'high',ttl:Math.max(1,90000-(now-event.at))}}
}

export const sendLessonCallAlert=onDocumentCreated({document:'users/{uid}/lessonCallAlerts/{id}',region:'europe-central2'},async event=>{
  const snap=event.data
  if(!snap)return
  const signal={...snap.data(),uid:event.params.uid,id:event.params.id}
  if(signal.kind!=='called-on'||!Number.isSafeInteger(signal.at)||Math.abs(Date.now()-signal.at)>90000)return
  const db=getFirestore(), devices=await db.collection('users').doc(signal.uid).collection('lessonCallDevices').orderBy('updatedAt','desc').limit(12).get()
  await Promise.all(devices.docs.map(async row=>{
    const msg=lessonSignalMessage(signal,{...row.data(),id:row.id},Date.now())
    if(!msg)return
    try{await getMessaging().send(msg)}
    catch(error){
      if(error.code!=='messaging/registration-token-not-registered')throw error
      await db.runTransaction(async tx=>{const current=await tx.get(row.ref);if(current.data()?.token===msg.token)tx.delete(row.ref)})
    }
  }))
})

