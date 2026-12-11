import {test} from 'node:test'
import assert from 'node:assert/strict'
import {notificationDeliveryMessage} from '../src/services/notificationDeliveryMessage.ts'
test('messages never confuse dispatch and confirmation; old desktop bridge stays compatible',()=>{
 assert.match(notificationDeliveryMessage({shown:true,delivery:'custom'},true),/без активации/)
 assert.match(notificationDeliveryMessage({shown:false,reason:'deferred'},true),/отложено/)
 assert.match(notificationDeliveryMessage({shown:true,delivery:'shown'},true),/подтвердила/)
 assert.match(notificationDeliveryMessage({shown:true,delivery:'unconfirmed'},true),/подтверждения.*нет/)
 assert.match(notificationDeliveryMessage({shown:true},false),/підтвердження.*немає/)
 assert.match(notificationDeliveryMessage({shown:false,delivery:'failed',error:'denied'},true),/не смогла.*denied/)
 assert.match(notificationDeliveryMessage({shown:false,reason:'locked'},true),/заблокирован/)
 assert.match(notificationDeliveryMessage(undefined,true),/не отправлено/)
})
