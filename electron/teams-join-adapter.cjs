/** Executed only in the top frame of an owned Teams tab. Never reads credentials,
 * call messages, cookies, or hidden controls. Unknown UI fails closed. */
function teamsJoinStep(request){
 const normalized=value=>(value||'').toLowerCase().replace(/\s+/g,' ').trim();
 const visible=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'&&!el.disabled&&el.getAttribute('aria-disabled')!=='true';
 const names=el=>normalized(el.getAttribute('aria-label')||el.getAttribute('title')||el.textContent);
 const buttons=()=>[...document.querySelectorAll('button,[role="button"],a[role="button"]')].filter(visible);
 const only=items=>items.length===1?items[0]:undefined;
 const byName=pattern=>only(buttons().filter(el=>pattern.test(names(el))));
 const first=selectors=>{for(const selector of selectors){const match=only([...document.querySelectorAll(selector)].filter(visible));if(match)return match}return undefined};
 const allowed=['teams.microsoft.com','teams.live.com','teams.cloud.microsoft'];
 if(!allowed.includes(location.hostname)||location.protocol!=='https:')return {stage:'login',reason:'login-required'};
 const leave=first(['[data-tid="call-hangup"]','[data-tid="hangup-button"]'])||byName(/^(leave|leave call|leave meeting|выйти|покинуть собрание|покинути|залишити|залишити нараду)( \(.*\))?$/);
 if(leave)return {stage:'joined'};
 const body=normalized(document.body?.innerText).slice(0,30000);
 if(/someone .* let you in|waiting for .* let you in|we.ve let .* know you.re waiting|ожидайте.*допуст|ожидание.*допуск|кто-то.*впуст|очікуйте.*дозвол|хтось.*впуст|очікування.*допуск/.test(body))return {stage:'lobby'};
 const join=first(['[data-tid="prejoin-join-button"]'])||byName(/^(join now|join meeting|присоединиться|присоединиться сейчас|приєднатися|приєднатися зараз|долучитися|долучитися зараз)$/);
 if(!join){
  const web=byName(/^(continue on this browser|continue in this browser|join on the web|продолжить в этом браузере|присоединиться в браузере|продовжити в цьому браузері|приєднатися у браузері)$/);
  if(request.action==='configure'&&web){web.click();return {stage:'loading'}}
  if(document.querySelector('input[type="password"],input[type="email"]'))return {stage:'login',reason:'login-required'};
  return {stage:'loading'};
 }
 const device=kind=>{
  const camera=kind==='camera';
  const el=first(camera?['[data-tid="toggle-camera"]','[data-tid="prejoin-camera-toggle"]','input[id="video-button"]']:['[data-tid="toggle-mute"]','[data-tid="prejoin-microphone-toggle"]','[data-tid="microphone-button"]'])||only([...document.querySelectorAll('button,[role="switch"],input[type="checkbox"]')].filter(visible).filter(e=>(camera?/camera|камер/:/microphone|мікрофон|микрофон|\bmute\b|unmute/).test(names(e))));
  if(!el)return {known:false,on:false};
  if(el instanceof HTMLInputElement)return {known:true,on:el.checked,el};
  for(const attr of ['aria-checked','aria-pressed'])if(['true','false'].includes(el.getAttribute(attr)))return {known:true,on:el.getAttribute(attr)==='true',el};
  const name=names(el);
  if(/turn.*off|disable|выключ|отключ|вимкн|вимика|^mute(?: |$)/.test(name))return {known:true,on:true,el};
  if(/turn.*on|enable|включ|увімк|увімкн|^unmute(?: |$)/.test(name))return {known:true,on:false,el};
  return {known:false,on:false,el};
 };
 const camera=device('camera'),microphone=device('microphone');
 for(const [kind,state] of [['camera',camera],['microphone',microphone]]){
  if(!state.known){if(request[kind]||!request.blockedPermissions)return {stage:'attention',reason:'device-state-unknown'};continue}
  if(state.on!==request[kind]){
   if(request.action==='configure'&&state.el){state.el.click();return {stage:'configuring'}}
   return {stage:'attention',reason:'device-state-mismatch'};
  }
 }
 if(request.action==='join'){join.click();return {stage:'joining'}}
 return {stage:'ready'};
}
module.exports={teamsJoinStep};
