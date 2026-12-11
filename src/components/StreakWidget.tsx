import { useLiveQuery } from "dexie-react-hooks";
import { Flame, Snowflake, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {createPortal} from 'react-dom';
import './StreakPopover.css';
import { db } from "../database/db";
import { weekVisitState } from "../services/streaks";
import type { DashboardWidgetSize, Language } from "../types";

const DAYS = {
  uk: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"],
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  es: ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"],
} as const;

export function StreakWidget({ userId, language, now, size = "normal", expanded=false }: { userId: string; language: Language; now: Date; size?: DashboardWidgetSize; expanded?:boolean }) {
  const settings = useLiveQuery(() => db.settings.where("userId").equals(userId).first(), [userId]);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLElement>(null);
  const [position,setPosition]=useState({top:0,left:0});
  useLayoutEffect(()=>{
    if(!open)return;
    const place=()=>{const anchor=rootRef.current?.getBoundingClientRect(),popup=popoverRef.current;if(!anchor||!popup)return;const width=popup.offsetWidth,height=popup.offsetHeight;setPosition({left:Math.max(12,Math.min(innerWidth-width-12,anchor.right-width)),top:Math.max(12,anchor.bottom+height+12>innerHeight?anchor.top-height-8:anchor.bottom+8)});};
    place();window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
    popoverRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true)};
  },[open]);
  const streak = settings?.currentStreak ?? 0;
  const active = streak >= 3;
  const milestone = streak === 7 || (streak > 0 && streak % 10 === 0);
  const tier = streak >= 100 ? 'violet' : streak >= 60 ? 'blue' : streak >= 30 ? 'rose' : streak >= 7 ? 'amber' : active ? 'ember' : 'idle';
  const flame = (size: number) => <Flame key={streak} size={size} className="streak-flame" data-tier={tier} data-milestone={milestone} aria-hidden="true"/>;
  const days = weekVisitState(settings, now);
  const labels = DAYS[language] ?? DAYS.en;
  const title = language === "ru" ? "Серия посещений" : language === "uk" ? "Серія відвідувань" : "Visit streak";
  const note = active
    ? language === "ru" ? `${streak} дней подряд` : language === "uk" ? `${streak} днів поспіль` : `${streak} days in a row`
    : language === "ru" ? `Ещё ${Math.max(0, 3 - streak)} дн. до серии` : language === "uk" ? `Ще ${Math.max(0, 3 - streak)} дн. до серії` : `${Math.max(0, 3 - streak)} days to start`;
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)&&!popoverRef.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") {setOpen(false);rootRef.current?.querySelector('button')?.focus();} };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);

  return <div className={`streak-menu dashboard-widget-size-${size}${active ? " is-active" : ""}${expanded ? " dashboard-streak-expanded" : ""}`} ref={rootRef}>
    <button className="streak-menu-trigger" type="button" aria-label={title} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      {flame(size === "small" ? 16 : size === "large" ? 22 : 19)}
      <strong>{active ? streak : 0}</strong>
    </button>
    {expanded&&size!=='small'&&<p>{note}</p>}
    {expanded&&size==='large'&&<><div className="streak-week">{days.map((day,index)=><div key={day.key} className={day.visited?'visited':''}><small>{labels[index]}</small><i>{day.visited?<Flame size={13}/>:null}</i></div>)}</div><small>{language==='ru'?'Заморозки':'Заморозки'}: {settings?.streakFreezes??0} · {language==='ru'?'Награды: 7 / 30 / 100 дней':'Нагороди: 7 / 30 / 100 днів'}</small></>}
    {open && createPortal(<section ref={popoverRef} className="streak-popover streak-popover-floating card" style={{top:position.top,left:position.left}} role="dialog" aria-label={title}>
      <header><span>{flame(22)}</span><div><strong>{title}</strong><small>{note}</small></div><b>{active ? streak : `${streak}/3`}</b><button type="button" onClick={() => setOpen(false)} aria-label="Close"><X size={15} /></button></header>
      <div className="streak-week">{days.map((day, index) => <div className={`${day.visited ? "visited" : ""}${day.today ? " today" : ""}${day.future ? " future" : ""}`} key={day.key}><small>{labels[index]}</small><i>{day.visited ? <Flame size={13} /> : day.today ? <span /> : null}</i></div>)}</div>
      <div className="streak-freezes"><Snowflake size={14} /><span>{language === "ru" ? "Заморозки" : language === "uk" ? "Заморозки" : "Freezes"}</span><div>{[0, 1, 2].map((index) => <i className={index < (settings?.streakFreezes ?? 0) ? "available" : ""} key={index}><Snowflake size={11} /></i>)}</div><small>{language === "ru" ? "Награды на 7, 30 и 100 днях" : language === "uk" ? "Нагороди на 7, 30 і 100 днях" : "Rewards at 7, 30 and 100 days"}</small></div>
    </section>,document.body)}
  </div>;
}
