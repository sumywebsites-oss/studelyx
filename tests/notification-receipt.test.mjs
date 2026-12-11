import {test} from 'node:test'
import assert from 'node:assert/strict'
import {notificationReceiptFinal,schoolNotificationDue} from '../src/services/notificationReceipt.ts'
test('transient native failures stay retryable, accepted deliveries and explicit suppression do not replay',()=>{
 for(const reason of ['disabled','deferred'])assert.equal(notificationReceiptFinal({shown:false,reason}),true)
 for(const result of [undefined,{shown:false,reason:'locked'},{shown:false,reason:'failed'},{shown:false,reason:'profile-changed'}])assert.equal(notificationReceiptFinal(result),false)
 for(const result of [{shown:true,delivery:'shown'},{shown:true,delivery:'unconfirmed'},{shown:false,reason:'duplicate'},{shown:false,reason:'paused'},{shown:false,reason:'unsupported'},{shown:false,reason:'permission-denied'}])assert.equal(notificationReceiptFinal(result),true)
})
test('short background delay is tolerated, but old, future and expired notices are not replayed',()=>{
 for(const delay of [0,20000,40000,60000,89999])assert.equal(schoolNotificationDue(100000,100000+delay),true)
 for(const delay of [-1,90000,3600000])assert.equal(schoolNotificationDue(100000,100000+delay),false)
 assert.equal(schoolNotificationDue(NaN,100000),false)
 assert.equal(schoolNotificationDue(100000,140000,130000),false)
})
