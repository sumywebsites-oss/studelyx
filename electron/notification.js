const api=window.studelyxNotice;
function render(value){
 for(const [key,color]of Object.entries(value.palette||{}))if(['bg','surface','text','muted','accent','line'].includes(key))document.documentElement.style.setProperty('--'+key,color);
 document.documentElement.lang=value.language||'uk';
 document.getElementById('title').textContent=value.title;document.getElementById('body').textContent=value.body;
 document.getElementById('label').textContent='Studelyx';document.getElementById('close').ariaLabel=value.language==='ru'?'Закрыть':value.language==='uk'?'Закрити':'Close';
 const icon=document.getElementById('icon');if(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value.icon||''))icon.src=value.icon;else icon.removeAttribute('src');
 document.documentElement.style.setProperty('--duration',value.duration+'s');document.body.dataset.passive=String(!!value.clickThrough);
}
api.subscribe(render);api.get().then(render).catch(()=>{});
document.getElementById('open').onclick=()=>api.action('open').catch(()=>{});
document.getElementById('close').onclick=()=>api.action('dismiss').catch(()=>{});
