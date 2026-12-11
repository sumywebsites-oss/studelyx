const {test}=require('node:test');const assert=require('node:assert/strict');const {updateAvailability}=require('../electron/update-availability.cjs');
test('private packages without updater config never claim updates are available',()=>{
 assert.equal(updateAvailability({packaged:true,variant:'stable',configExists:false}).available,false);
 assert.match(updateAvailability({packaged:true,variant:'stable',configExists:false}).message,/частной/);
 assert.equal(updateAvailability({packaged:true,variant:'stable',configExists:true}).available,true);
 for(const variant of ['legacy','preview'])assert.equal(updateAvailability({packaged:true,variant,configExists:true}).available,false);
 assert.equal(updateAvailability({packaged:false,variant:'stable',configExists:true}).available,false);
});
