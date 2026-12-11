const paths = { overlay:'M3 4h18v16H3z M3 8h18 M7 12h4 M7 15h6', open:'M3 4h18v14H3z M8 22h8 M12 18v4', schedule:'M4 5h16v16H4z M8 2v6 M16 2v6 M4 11h16', homework:'M4 3h13l3 3v15H4z M8 10h8 M8 14h8 M8 18h5', sync:'M20 7a8 8 0 0 0-14-2L3 8 M3 3v5h5 M4 17a8 8 0 0 0 14 2l3-3 M16 16h5v5', mute:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4', updates:'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4', startup:'M12 2v10 M6 5a9 9 0 1 0 12 0', settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2', quit:'M9 3H3v18h6 M8 12h14 M17 7l5 5-5 5' };
function icon(id) { const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('fill','none'); svg.setAttribute('stroke','currentColor'); svg.setAttribute('stroke-width','1.7'); svg.setAttribute('stroke-linecap','round'); svg.setAttribute('stroke-linejoin','round'); const p=document.createElementNS(svg.namespaceURI,'path'); p.setAttribute('d',paths[id] || paths.open);svg.append(p);return svg; }
let signature='',lastState=null;
function countdown(){
 const state=lastState;if(!state)return;const lesson=state.profileReady&&state.lesson&&Date.now()-state.lesson.updatedAt<120000?state.lesson:null,ru=state.language==='ru',uk=state.language==='uk';
 const time=document.querySelector('#countdown'),card=document.querySelector('#lesson-card');card.hidden=!lesson;
 if(!lesson){time.textContent='';document.querySelector('#lesson-title').textContent='';return}
 const until=lesson.phase==='lesson'?lesson.end:lesson.start,seconds=Math.max(0,Math.ceil((until-Date.now())/1000)),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;
 time.textContent=(hours?hours+':':'')+String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 document.querySelector('#lesson-title').textContent=lesson.title;
 document.querySelector('#lesson-caption').textContent=seconds===0?(ru?'Обновляем расписание…':uk?'Оновлюємо розклад…':'Updating schedule…'):lesson.phase==='lesson'?(ru?'до конца урока':uk?'до кінця уроку':'until lesson ends'):(ru?'до следующего урока':uk?'до наступного уроку':'until next lesson');
 const progress=document.querySelector('#lesson-progress');progress.hidden=lesson.phase!=='lesson';progress.value=Math.max(0,Math.min(100,(Date.now()-lesson.start)/(lesson.end-lesson.start)*100));
}
setInterval(countdown,1000);
function render(state) {
  lastState=state;countdown();
  const lang=state.language==='ru'?'ru':state.language==='uk'?'uk':'en', ru=lang==='ru', uk=lang==='uk'; document.documentElement.lang=lang;
  for(const [key,value] of Object.entries(state.palette ?? {})) document.documentElement.style.setProperty('--'+key,value);
  document.querySelector('#status').textContent=state.hidden?(ru?'Работает в фоне':uk?'Працює у фоні':'Running in background'):(ru?'Окно открыто':uk?'Вікно відкрите':'Window open');
  document.querySelector('#hint').textContent=state.profileReady?'':(ru?'Открой профиль для синхронизации и напоминаний':uk?'Відкрий профіль для синхронізації й нагадувань':'Open a profile for sync and reminders');
  document.querySelector('#footer').textContent=state.paused?(ru?'Уведомления на паузе':uk?'Сповіщення на паузі':'Notifications paused'):(ru?'Быстрые действия':uk?'Швидкі дії':'Quick actions');
  const next=JSON.stringify([lang,state.profileReady,state.canSync,state.syncStatus.phase,state.paused,state.startupSupported,state.startAtLogin]);
  if(next===signature)return; signature=next; const container=document.querySelector('#actions'); const focused=document.activeElement?.dataset?.id; container.replaceChildren();
  for(const item of state.items){const button=document.createElement('button');button.dataset.id=item.id;button.append(icon(item.id)); const text=document.createElement('span');text.textContent=item.id==='mute'&&state.paused?item[ru?'resumeRu':uk?'resumeUk':'resumeEn']:item[lang];button.append(text);
    button.disabled=item.id==='sync'?(!state.canSync||state.syncStatus.phase==='syncing'):item.id==='overlay'?!state.profileReady:item.id==='startup'&&!state.startupSupported;
    if(item.id==='startup'){button.setAttribute('aria-pressed',String(state.startAtLogin));if(state.startAtLogin){const check=document.createElement('span');check.className='check';check.textContent='✓';button.append(check)}}
    button.onclick=()=>window.tray.action(item.id).catch(error=>document.querySelector('#error').textContent=error.message);container.append(button);
  }
  if(focused)container.querySelector(`[data-id="${focused}"]`)?.focus();
}
document.querySelector('#dismiss').onclick=()=>window.tray.action('dismiss'); document.addEventListener('keydown',event=>{if(event.key==='Escape')void window.tray.action('dismiss')});
window.tray.onState(render);window.tray.state().then(render).catch(error=>document.querySelector('#error').textContent=error.message);
