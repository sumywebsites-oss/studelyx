import type {DashboardCollection,DashboardContextRule,DashboardItemId,DashboardSlotTarget,Language} from '../types'
import {DEFAULT_CONTEXT_RULES,normalizeStackOptions} from '../services/dashboardStack'
export function DashboardContextEditor({collection,language,title,onChange}:{collection:DashboardCollection;language:Language;title:(id:DashboardItemId)=>string;onChange:(stack:NonNullable<DashboardCollection['stack']>)=>void}){
 const stack=normalizeStackOptions(collection.stack),rules=stack.rules!,ru=language==='ru',text=(r:string,u:string)=>ru?r:u
 const targets:DashboardSlotTarget[]=[...collection.items,...(stack.focus?['focus' as const]:[])]
 const labels:Record<DashboardContextRule['when'],string>={before:text('До уроков','До уроків'),lesson:text('Идёт урок','Триває урок'),break:text('Перемена','Перерва'),finished:text('После занятий','Після занять'),empty:text('Нет уроков','Немає уроків'),evening:text('Вечером, начиная с','Увечері, починаючи з'),time:text('Свой интервал','Власний інтервал')}
 const update=(i:number,change:Partial<DashboardContextRule>)=>onChange({...stack,rules:rules.map((r,n)=>n===i?{...r,...change}:r)})
 const clock=(n=0)=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`
 const minutes=(s:string)=>{const [h,m]=s.split(':').map(Number);return h*60+m}
 return <fieldset className="dashboard-context-editor"><legend>{text('Контекстные правила','Контекстні правила')}</legend>
  <label className="stack-indicator-option"><input type="checkbox" checked={stack.focus} onChange={e=>onChange({...stack,focus:e.target.checked})}/>{text('Добавить Focus Mode','Додати Focus Mode')}</label>
  <p>{text('Проверяются сверху вниз. Скрытая карточка пропускается. Интервал через полночь поддерживается; равные часы — весь день. Сессия Focus не запускается сама.','Перевіряються згори вниз. Прихована картка пропускається. Інтервал через північ підтримується; однакові години — весь день. Сесія Focus не запускається сама.')}</p>
  {rules.map((r,i)=><div className="dashboard-context-rule" key={i}><label>{text('Условие','Умова')} {i+1}<select aria-label={`${text('Условие','Умова')} ${i+1}`} value={r.when} onChange={e=>update(i,{when:e.target.value as DashboardContextRule['when'],from:1200,to:1380})}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   {(r.when==='time'||r.when==='evening')&&<label>{text('С','З')}<input aria-label={`${text('Начало правила','Початок правила')} ${i+1}`} type="time" value={clock(r.from)} onChange={e=>e.target.value&&update(i,{from:minutes(e.target.value)})}/></label>}
   {r.when==='time'&&<label>{text('До','До')}<input aria-label={`${text('Конец правила','Кінець правила')} ${i+1}`} type="time" value={clock(r.to)} onChange={e=>e.target.value&&update(i,{to:minutes(e.target.value)})}/></label>}
   <label>{text('Карточка','Картка')}<select aria-label={`${text('Карточка правила','Картка правила')} ${i+1}`} value={r.target} onChange={e=>update(i,{target:e.target.value as DashboardSlotTarget})}>{!targets.includes(r.target)&&<option value={r.target}>{text('Не добавлена','Не додана')}: {r.target==='focus'?'Focus':title(r.target)}</option>}{targets.map(id=><option key={id} value={id}>{id==='focus'?'Focus Mode':title(id)}</option>)}</select></label>
   <div><button type="button" disabled={!i} aria-label={`${text('Выше правило','Вище правило')} ${i+1}`} onClick={()=>{const next=[...rules];[next[i-1],next[i]]=[next[i],next[i-1]];onChange({...stack,rules:next})}}>↑</button><button type="button" aria-label={`${text('Удалить правило','Видалити правило')} ${i+1}`} onClick={()=>onChange({...stack,rules:rules.filter((_,n)=>n!==i)})}>×</button></div>
  </div>)}
  <button type="button" disabled={rules.length>=12} onClick={()=>onChange({...stack,rules:[...rules,{when:'time',from:1200,to:1380,target:targets[0]}]})}>{text('Добавить правило','Додати правило')}</button>
  <button type="button" onClick={()=>onChange({...stack,rules:DEFAULT_CONTEXT_RULES.map(r=>({...r}))})}>{text('Типичный учебный день','Типовий навчальний день')}</button>
 </fieldset>
}
