import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { NotificationHistoryEntry } from "../types";
import { useTranslation } from '../i18n';
import { notificationIconByType, notificationToastLabel } from "./notificationPresentation";
import './NotificationPresentation.css';

const soundedNotifications = new Set<string>();

function playNotificationSound() {
  // `sound` was already checked by the caller (quiet/background/privacy rules).
  window.dispatchEvent(new CustomEvent('studelyx:sound', { detail: { tone: 'notification', force: true } }));
}

export function NotificationToast({ entry, sound, privateContent, onClose, onOpen }: { entry?: NotificationHistoryEntry; sound: boolean; privateContent?: boolean; onClose: () => void; onOpen: () => void }) {
  const { language } = useTranslation();
  const ru = language === 'ru';
  const [hover,setHover]=useState(false),[focused,setFocused]=useState(false),[hidden,setHidden]=useState(document.hidden);
  const remaining=useRef(0),progress=useRef<HTMLElement>(null),paused=hover||focused||hidden;
  const duration=Math.min(18000,Math.max(7500,((entry?.title.length??0)+(privateContent?0:entry?.body?.length??0))*45));
  const closeRef = useRef(onClose);
  const soundRef = useRef(sound);
  closeRef.current = onClose;
  soundRef.current = sound;
  const entryId = entry?.id;
  useEffect(() => {
    if (!entryId) return;
    setHover(false);setFocused(false);
    if (soundRef.current && !soundedNotifications.has(entryId)) {
      if(soundedNotifications.size>500)soundedNotifications.clear();
      soundedNotifications.add(entryId);
      playNotificationSound();
    }
    remaining.current=duration;
  }, [entryId,duration]);
  useEffect(()=>{const update=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update)},[]);
  useEffect(()=>{
    if(!entryId||paused)return;
    let previous=performance.now();
    const timer=window.setInterval(()=>{const now=performance.now();remaining.current-=now-previous;previous=now;if(progress.current)progress.current.style.transform=`scaleX(${Math.max(0,remaining.current/duration)})`;if(remaining.current<=0){clearInterval(timer);closeRef.current()}},100);
    return()=>clearInterval(timer);
  },[entryId,paused,duration]);
  const Icon = entry ? notificationIconByType[entry.type]??notificationIconByType.system : notificationIconByType.system;
  const reduced=document.documentElement.dataset.reduceMotion==='true'||matchMedia('(prefers-reduced-motion:reduce)').matches;
  return <AnimatePresence>{entry && <motion.aside key={entry.id} className="telegram-notification-toast notification-toast-readable" data-paused={paused} style={{'--toast-duration':duration+'ms'} as CSSProperties} initial={reduced?false:{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{duration:reduced?0:.18}} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}}>
    <button type="button" className="notification-toast-open" onClick={onOpen}>
      <span className={`notification-history-icon type-${entry.type}`} aria-hidden="true"><Icon size={20}/></span>
      <span role="status" aria-live="polite" aria-atomic="true"><small>Studelyx · {privateContent ? (ru ? 'Приватное уведомление' : 'Приватне сповіщення') : notificationToastLabel(entry.type, language)}</small><strong>{privateContent ? (ru ? 'Открой приложение для просмотра' : 'Відкрий застосунок для перегляду') : entry.title}</strong>{!privateContent && entry.body && <span className="notification-toast-body">{entry.body}</span>}</span>
    </button>
    <button type="button" className="notification-toast-close" aria-label={ru?'Закрыть уведомление':'Закрити сповіщення'} onClick={onClose}><X size={18}/></button>
    <i ref={progress} aria-hidden="true"/>
  </motion.aside>}</AnimatePresence>;
}
