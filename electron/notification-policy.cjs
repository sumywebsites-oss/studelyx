const DEFAULT_NOTIFICATION_OPTIONS = Object.freeze({ enabled:true, style:'custom', corner:'bottom-right', display:'primary', maxCount:3, duration:8, gameMode:'defer', manualGameMode:false, respectSystem:true });
function notificationOptions(input){
 const v=input&&typeof input==='object'?input:{};
 const pick=(key,values)=>values.includes(v[key])?v[key]:DEFAULT_NOTIFICATION_OPTIONS[key];
 const number=(key,min,max)=>Number.isFinite(v[key])?Math.max(min,Math.min(max,Math.round(v[key]))):DEFAULT_NOTIFICATION_OPTIONS[key];
 return {enabled:typeof v.enabled==='boolean'?v.enabled:true,style:pick('style',['custom','system']),corner:pick('corner',['top-left','top-right','bottom-left','bottom-right']),display:typeof v.display==='string'&&/^(primary|cursor|-?\d+)$/.test(v.display)?v.display:'primary',maxCount:number('maxCount',1,5),duration:number('duration',3,30),gameMode:pick('gameMode',['defer','silent','important']),manualGameMode:v.manualGameMode===true,respectSystem:v.respectSystem!==false};
}
function notificationDecision(options,state,important=false){
 if(!options.enabled)return {allow:false,reason:'disabled'};
 // Never try to draw over an exclusive Direct3D session or a locked desktop.
 if(state?.locked||state?.exclusive)return {allow:false,reason:'deferred'};
 if(options.respectSystem&&(state?.systemBlocked||state?.unknown))return {allow:false,reason:'deferred'};
 const gaming=options.manualGameMode||state?.fullscreen;
 if(gaming&&(options.gameMode==='defer'||options.gameMode==='important'&&!important))return {allow:false,reason:'deferred'};
 return {allow:true,silent:!!gaming,clickThrough:!!gaming};
}
function toastBounds(area,corner,index,count){
 const gap=10,margin=12,width=Math.max(1,Math.min(380,area.width-margin*2)),height=Math.max(1,Math.min(150,area.height-margin*2));
 const fits=Math.max(1,Math.min(count,Math.floor((area.height-margin*2+gap)/(height+gap))));
 return {capacity:fits,bounds:{width,height,x:Math.round(corner.endsWith('right')?area.x+area.width-margin-width:area.x+margin),y:Math.round(corner.startsWith('bottom')?area.y+area.height-margin-height-index*(height+gap):area.y+margin+index*(height+gap))}};
}
module.exports={DEFAULT_NOTIFICATION_OPTIONS,notificationOptions,notificationDecision,toastBounds};
