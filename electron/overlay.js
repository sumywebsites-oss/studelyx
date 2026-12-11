const $ = id => document.getElementById(id);
let current, pending=false, prevHistory='', selectedEngine='google';
const txt=(ru,uk,en)=>current?.language==='ru'?ru:current?.language==='uk'?uk:en;
function stored(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{/* Session remains usable. */}}
function historyRows(){
  const rows=stored('searches',[]);
  return Array.isArray(rows)?rows.filter(row=>typeof row?.q==='string' && row.t>Date.now()-30*86400000 && row.t<=Date.now()).slice(0,80):[];
}
function historyView(){
  const rows=historyRows();
  const signature=JSON.stringify(rows);
  if(signature===prevHistory)return;prevHistory=signature;save('searches',rows);
  $('history').hidden=!rows.length;
  $('entries').replaceChildren(...rows.map(row=>{
    const b=document.createElement('button');b.type='button';b.textContent=row.q;
    b.onclick=()=>{$('query').value=row.q;chooseEngine(row.engine);$('query').focus()};
    return b;
  }));
}
function list(id,strings){$(id).replaceChildren(...strings.map(text=>{const li=document.createElement('li');li.textContent=text;return li}))}
function clock(){
  if(!current)return;
  const now=new Date(),locale=current.language||'uk';
  $('now').textContent=now.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
  $('date').textContent=now.toLocaleDateString(locale,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const lesson=current.lesson,info=current.overlayData;
  const live=lesson && now-lesson.updatedAt<120000 && now<lesson.end;
  $('lesson').hidden=!live;
  if(!live)return;
  const ongoing=now>=lesson.start,brk=!ongoing && info?.lessonStart===lesson.start && info.breakStart && now>=info.breakStart;
  const end=ongoing?lesson.end:lesson.start, start=ongoing?lesson.start:info?.breakStart;
  const seconds=Math.max(0,Math.ceil((end-now)/1000));
  $('timer').textContent=[Math.floor(seconds/3600)||null,String(Math.floor(seconds/60)%60).padStart(2,'0'),String(seconds%60).padStart(2,'0')].filter(v=>v!==null).join(':');
  $('caption').textContent=ongoing?txt('До конца урока','До кінця уроку','Lesson ends in'):brk?txt('До конца перемены','До кінця перерви','Break ends in'):txt('До начала урока','До початку уроку','Lesson starts in');
  $('subject').textContent=lesson.title;$('progress').hidden=!(ongoing||brk);if(start)$('progress').value=Math.max(0,Math.min(1,(now-start)/(end-start)));
  $('join').hidden=!(info?.lessonStart===lesson.start && info.joinUrl);
}
function render(state){
  current=state;document.documentElement.lang=state.language||'uk';
  for(const key of ['accent','surface','text','line','muted'])document.documentElement.style.setProperty('--'+key,state.palette?.[key]||'');
  const data=state.overlayData||{}, prefs=data.style||{}, root=document.documentElement.style;
  const color=/^#[0-9a-f]{6}$/i.test(prefs.cardColor)?prefs.cardColor:'';
  root.setProperty('--card',color);
  if(color){const [r,g,b]=color.slice(1).match(/../g).map(v=>parseInt(v,16));const light=.2126*r+.7152*g+.0722*b>145;root.setProperty('--text',light?'#101826':'#f1f5fa');root.setProperty('--muted',light?'#394455':'#becbdc')}
  root.setProperty('--dim',Math.min(90,Math.max(20,Number(prefs.dim)||65))+'%');
  document.body.dataset.reduced=String(!!state.reduced);
  $('task-label').textContent=txt('Домашние задания','Домашні завдання','Homework');
  const groups=Array.isArray(data.homework)?data.homework:[], count=groups.reduce((n,g)=>n+g.count,0),late=groups.reduce((n,g)=>n+g.late,0);
  $('tasks').hidden=!!prefs.hideHomework;$('task-count').textContent=count;
  $('tasks').style.setProperty('--debt',late>=3?'#f4757e':count?'#edbc63':'#62bd99');
  list('task-list',groups.length?groups.map(g=>g.name+' · '+g.count):[txt('Всё выполнено','Усе виконано','All done')]);
  $('notices').hidden=!!prefs.hideNotices;$('notice-label').textContent=txt('Уведомления','Сповіщення','Notifications');
  list('notice-list',data.notices?.length?data.notices:[txt('Уведомлений пока нет','Сповіщень поки немає','No notifications yet')]);
  $('custom').replaceChildren(...(Array.isArray(prefs.cards)?prefs.cards:[]).slice(0,6).map(c=>{
    const el=document.createElement('section');el.className='tile';const h=document.createElement('h2'),p=document.createElement('p');
    h.textContent=String(c.title||'').slice(0,60);p.textContent=String(c.text||'').slice(0,500);el.append(h,p);return el;
  }));
  renderEngines(state.providers||[]);
  $('query').placeholder=txt('Найти в интернете','Знайти в інтернеті','Search the web');$('query').setAttribute('aria-label',$('query').placeholder);
  $('windows-voice').textContent=txt('Включить диктовку Windows','Увімкнути диктування Windows','Start Windows voice typing');
  micControl.refresh();
  $('join').textContent=txt('Присоединиться','Приєднатися','Join');
  $('history-label').textContent=txt('История за 30 дней','Історія за 30 днів','Last 30 days');$('clear').textContent=txt('Очистить историю','Очистити історію','Clear history');
  $('dismiss').setAttribute('aria-label',txt('Закрыть оверлей','Закрити оверлей','Close overlay'));
  $('submit').setAttribute('aria-label',txt('Искать','Шукати','Search'));
  $('lens').disabled=!state.lensSupported;clock();historyView();
}
function dismiss(){return window.tray.action('dismiss')}
$('dismiss').onclick=dismiss;document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('engine-list').hidden){closeEngines(true);return}if(!$('results').hidden)void window.tray.browser('close');else void dismiss()}});
function chooseEngine(id,persist=true){
  const provider=current?.providers?.find(item=>item.id===id);
  if(!provider)return;
  selectedEngine=id;
  if(persist)save('engine',id);
  const label=txt('Поисковая система','Пошукова система','Search engine');
  $('engine-name').textContent=provider.name;
  $('engine-logo').src='search-logos/'+id+'.png';
  $('engine').setAttribute('aria-label',label+' · '+provider.name);
  $('engine-list').setAttribute('aria-label',label);
  for(const option of $('engine-list').children)option.setAttribute('aria-pressed',String(option.dataset.id===id));
}
function renderEngines(providers){
  if(!$('engine-list').children.length){
    for(const {id,name} of providers){
      const option=document.createElement('button');
      option.type='button';option.dataset.id=id;
      const icon=document.createElement('img');icon.src='search-logos/'+id+'.png';icon.alt='';icon.width=22;icon.height=22;
      option.append(icon,document.createTextNode(name));
      option.onclick=()=>{chooseEngine(id);closeEngines();$('query').focus()};
      $('engine-list').append(option);
    }
  }
  const saved=stored('engine','google');
  chooseEngine(providers.some(p=>p.id===saved)?saved:'google',false);
}
function closeEngines(focus=false){
  $('engine-list').hidden=true;$('engine').setAttribute('aria-expanded','false');
  if(focus)$('engine').focus();
}
function openEngines(){
  $('engine-list').hidden=false;$('engine').setAttribute('aria-expanded','true');
  $('engine-list').querySelector('[aria-pressed=true]')?.focus();
}
$('engine').onclick=()=>$('engine-list').hidden?openEngines():closeEngines(true);
$('engine').onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();openEngines()}};
$('engine-list').onkeydown=e=>{
  const items=Array.from($('engine-list').children),idx=items.indexOf(document.activeElement);
  const pos={ArrowDown:idx+1,ArrowUp:idx-1,Home:0,End:items.length-1}[e.key];
  if(pos!==undefined){e.preventDefault();items[(pos+items.length)%items.length].focus()}
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.engine-picker'))closeEngines()});
document.addEventListener('focusin',e=>{if(!e.target.closest('.engine-picker'))closeEngines()});
$('clear').onclick=()=>{save('searches',[]);historyView()};
$('join').onclick=()=>window.tray.action('join').catch(()=>{$('feedback').textContent=txt('Ссылка на урок недоступна','Посилання на урок недоступне','Lesson link unavailable')});
$('lens').onclick=()=>window.tray.action('lens');
$('search').onsubmit=async event=>{
  event.preventDefault();const q=$('query').value.trim(),engine=selectedEngine;
  if(!q||pending)return;pending=true;
  showBrowser(true);$('result-host').textContent=$('engine-name').textContent;
  try{await window.tray.search(q,engine,resultBounds());save('searches',[{q,engine,t:Date.now()},...historyRows().filter(h=>h.q!==q||h.engine!==engine)].slice(0,80));historyView()}
  catch{showBrowser(false);$('feedback').textContent=txt('Не удалось открыть браузер','Не вдалося відкрити браузер','Could not open browser')}
  finally{pending=false}
};
const micControl=setupOverlayMicrophone({txt,$});
setInterval(()=>{if(!document.hidden)clock()},1000);
window.tray.onState(render);window.tray.state().then(render);
window.tray.onShown(()=>{
  closeEngines();$('feedback').textContent='';$('windows-voice').hidden=true;clock();historyView();$('query').focus({preventScroll:true});
  if(!current?.reduced && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const main=document.querySelector('main');
    main.getAnimations().forEach(animation=>animation.cancel());
    main.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});
  }
});
function resultBounds(){
  const {x,y,width,height}=$('result-area').getBoundingClientRect();
  return {x,y,width,height};
}
function showBrowser(open){
  $('results').hidden=!open;
  for(const node of $('results').parentElement.children)if(node!==$('results'))node.inert=open;
  if(open){
    micControl.cancel();
    $('result-status').textContent=txt('Загрузка…','Завантаження…','Loading…');
    $('result-retry').hidden=true;
    $('result-back').disabled=true;
    $('result-back').setAttribute('aria-label',txt('Назад','Назад','Back'));
    $('result-close').setAttribute('aria-label',txt('Закрыть поиск','Закрити пошук','Close search'));
    $('result-close').focus();
  }else $('query').focus({preventScroll:true});
}
$('result-back').onclick=()=>window.tray.browser('back');
$('result-close').onclick=()=>window.tray.browser('close');
$('result-retry').onclick=()=>window.tray.browser('retry');
new ResizeObserver(()=>{if(!$('results').hidden)void window.tray.browser('bounds',resultBounds())}).observe($('result-area'));
window.tray.onBrowser(state=>{
  if(state.phase==='closed'){showBrowser(false);return}
  $('result-host').textContent=state.host;
  $('result-back').disabled=!state.back;
  $('result-status').textContent=state.phase==='error'?txt('Не удалось загрузить страницу','Не вдалося завантажити сторінку','Could not load this page'):state.phase==='loading'?txt('Загрузка…','Завантаження…','Loading…'):'';
  $('result-retry').hidden=state.phase!=='error';
  $('result-retry').textContent=txt('Повторить','Повторити','Try again');
});
$('windows-voice').onclick=async()=>{
  $('query').focus();
  try{await window.tray.voice('windows');$('windows-voice').hidden=true;$('feedback').textContent=''}
  catch{$('feedback').textContent=txt('Нажмите Win + H в строке поиска','Натисніть Win + H у полі пошуку','Press Win + H in the search field')}
};
