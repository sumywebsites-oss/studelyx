import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeStackOptions,relevantStackItem,DEFAULT_CONTEXT_RULES} from '../src/services/dashboardStack.ts'
import {normalizeDashboardCollections} from '../src/services/dashboardCollections.ts'
test('stack options are safe, bounded and preserved in collection documents',()=>{
 assert.deepEqual(normalizeStackOptions(null),{mode:'manual',interval:15,direction:'horizontal',indicators:true,animation:'none',focus:false,rules:DEFAULT_CONTEXT_RULES})
 assert.deepEqual(normalizeStackOptions({mode:'script',interval:-100,direction:'x',indicators:false,animation:'url()'}),{mode:'manual',interval:5,direction:'horizontal',indicators:false,animation:'none',focus:false,rules:DEFAULT_CONTEXT_RULES})
 const stack={mode:'cycle',interval:300,direction:'vertical',indicators:false,animation:'slide',focus:false,rules:DEFAULT_CONTEXT_RULES}
 assert.equal(normalizeStackOptions({interval:Infinity}).interval,15)
 const result=normalizeDashboardCollections([{id:'qa',kind:'stack',items:['date','time'],stack:{...stack,interval:999}}]);assert.deepEqual(result[0].stack,stack);assert.deepEqual(normalizeDashboardCollections(result),result)
})
test('context chooses only included visible cards and respects lesson state',()=>{
 const items=['date','today','lesson','homework','continue']
 assert.equal(relevantStackItem(items,'lesson',true),'lesson');assert.equal(relevantStackItem(items,'before',true),'today');assert.equal(relevantStackItem(items,'break',true),'today');assert.equal(relevantStackItem(items,'finished',true),'homework');assert.equal(relevantStackItem(items,'empty',false),'continue');assert.equal(relevantStackItem(['weather','time'],'lesson',true,'time'),'time');assert.equal(relevantStackItem([],'lesson',true),undefined)
})
