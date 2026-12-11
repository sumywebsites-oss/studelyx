import {androidApp} from '../config/android'
import {useEffect} from 'react'
import {useLocation} from 'react-router-dom'
import {useAppStore} from '../store/useAppStore'
import {useTranslation} from '../i18n'
import {Modal} from './Modal'
import {SearchPage} from '../pages/SearchPage'
import './CommandSearch.css'

/** One search implementation, opened over the current page without changing its URL. */
export function CommandSearch() {
 const open=useAppStore(state=>state.commandOpen),setOpen=useAppStore(state=>state.setCommandOpen)
 const userId=useAppStore(state=>state.userId),location=useLocation(),{t,language}=useTranslation()
 useEffect(()=>{setOpen(false)},[location.key,location.pathname,location.search,location.hash,userId,setOpen])
 useEffect(()=>{
  if(!open)return
  const frame=requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.command-search-dialog input[name=query]')?.focus())
  return()=>cancelAnimationFrame(frame)
 },[open])
 return <Modal open={open&&!!userId} onClose={()=>setOpen(false)} wide className="command-search-dialog" title={t('search.title')}>
  {open&&userId&&<SearchPage key={userId} overlay onNavigate={()=>setOpen(false)}/>}
  <footer className="command-search-hint"><span>{language==='ru'?'По книгам, урокам, заданиям и заметкам':'За книжками, уроками, завданнями й нотатками'}</span>{!androidApp && <span><kbd>Esc</kbd> {language==='ru'?'закрыть':'закрити'}</span>}</footer>
 </Modal>
}
