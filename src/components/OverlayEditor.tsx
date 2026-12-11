import {useOptimistic,useState,useTransition, type FormEvent} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db} from '../database/db'
import type {Language, OverlayStyle} from '../types'
import './OverlayEditor.css'

const emptyStyle:OverlayStyle={}

export function OverlayEditor({userId,language}:{userId:string;language:Language}){
  const settings=useLiveQuery(()=>db.settings.where('userId').equals(userId).first(),[userId])
  const [error,setError]=useState('')
  const t=(ru:string,uk:string,en:string)=>language==='ru'?ru:language==='uk'?uk:en
  const [,startTransition]=useTransition()
  const [style,preview]=useOptimistic(settings?.overlayStyle??emptyStyle,(old:OverlayStyle,value:Partial<OverlayStyle>)=>({...old,...value}))
  async function change(edit:(old:OverlayStyle)=>OverlayStyle){
    if(!settings)return false
    try{
      await db.transaction('rw',db.settings,async()=>{
        const current=await db.settings.get(settings.id)
        if(current?.userId!==userId)throw Error('profile')
        await db.settings.update(settings.id,{overlayStyle:edit(current.overlayStyle??{})})
      })
      setError('');return true
    }catch{setError(t('Не удалось сохранить','Не вдалося зберегти','Could not save'));return false}
  }
  function patch(value:Partial<OverlayStyle>){
    startTransition(async()=>{
      preview(value)
      await change(old=>({...old,...value}))
    })
  }
  async function add(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const form=event.currentTarget,values=new FormData(form)
    const title=String(values.get('title')||'').trim(),text=String(values.get('text')||'').trim()
    if(!title)return
    const card={id:crypto.randomUUID(),title,text}
    if(await change(old=>({...old,cards:[...(old.cards??[]),card].slice(0,6)})))form.reset()
  }
  return <section className="overlay-editor">
    <div className="overlay-sample" style={{backgroundColor:`rgb(9 15 24 / ${style.dim??65}%)`}}>
      <strong>Studelyx</strong><time style={{background:style.cardColor||'var(--surface)',color:style.cardColor?'contrast-color('+style.cardColor+')':'var(--text)'}}>11:07:41</time>
    </div>
    <label>{t('Затемнение экрана','Затемнення екрана','Screen dimming')} · {style.dim??65}%
      <input type="range" min={20} max={90} value={style.dim??65} onChange={e=>patch({dim:Number(e.target.value)})}/>
    </label>
    <div className="overlay-editor-colors"><label>{t('Цвет карточек','Колір карток','Card colour')}<input type="color" value={style.cardColor||'#1c2634'} onChange={e=>patch({cardColor:e.target.value})}/></label>
      <button type="button" className="secondary-button" disabled={!style.cardColor} onClick={()=>patch({cardColor:undefined})}>{t('Цвет из темы','Колір із теми','Use theme colour')}</button></div>
    <label><input type="checkbox" checked={!style.hideHomework} onChange={e=>patch({hideHomework:!e.target.checked})}/>{t('Домашние задания','Домашні завдання','Homework')}</label>
    <label><input type="checkbox" checked={!style.hideNotices} onChange={e=>patch({hideNotices:!e.target.checked})}/>{t('Уведомления','Сповіщення','Notifications')}</label>
    <h3>{t('Свои карточки','Власні картки','Custom cards')}</h3>
    {(style.cards??[]).map(c=><div key={c.id} className="overlay-editor-card"><div><strong>{c.title}</strong><p>{c.text}</p></div><button type="button" className="secondary-button" onClick={()=>void change(old=>({...old,cards:old.cards?.filter(item=>item.id!==c.id)}))}>{t('Удалить','Видалити','Remove')}</button></div>)}
    {(style.cards?.length??0)<6 && <form onSubmit={add}>
      <label>{t('Название','Назва','Title')}<input name="title" required maxLength={60}/></label>
      <label>{t('Текст карточки','Текст картки','Card text')}<textarea name="text" maxLength={500}/></label>
      <button className="secondary-button">{t('Добавить карточку','Додати картку','Add card')}</button>
    </form>}
    {error&&<p role="alert">{error}</p>}
  </section>
}
