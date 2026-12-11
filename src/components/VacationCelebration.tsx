import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarRange, Palmtree, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { db } from "../database/db";
import { vacationEventState } from "../services/dateEvents";
import { dateKey } from "../services/academicYear";
import type { Language, User } from "../types";

const CONFETTI = Array.from({ length: 36 }, (_, index) => ({ id: index, left: (index * 41) % 100, delay: (index % 8) * .1, duration: 2.7 + (index % 5) * .25, rotate: (index * 53) % 360 }));
const dayKey = () => dateKey();

export function VacationCelebration({ userId, user, language }: { userId: string; user?: User; language: Language }) {
  const events = useLiveQuery(() => db.schoolEvents.where("userId").equals(userId).toArray(), [userId], []);
  const settings = useLiveQuery(() => db.settings.where("userId").equals(userId).first(), [userId]);
  const [open, setOpen] = useState(false);
  const today = dayKey();
  const { vacation, key, show } = useMemo(() => vacationEventState(user, settings, events, new Date(today + 'T12:00:00')), [events, today, user, settings]);
  useEffect(() => {
    setOpen(show);
  }, [show]);
  if (!vacation) return null;
  const start = new Date(`${vacation.startDate}T12:00:00`).getTime();
  const end = new Date(`${vacation.endDate}T12:00:00`).getTime();
  const total = Math.max(1, Math.floor((end - start) / 86400000) + 1);
  const remaining = Math.max(1, Math.floor((end - new Date(`${today}T12:00:00`).getTime()) / 86400000) + 1);
  const ru = language === "ru";
  const close = async () => { setOpen(false); if (settings) await db.settings.update(settings.id, { lastVacationCelebratedKey: key }); };
  return <AnimatePresence>{open && <motion.div className="birthday-celebration vacation-celebration" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <div className="birthday-confetti" aria-hidden="true">{CONFETTI.map((piece) => <i key={piece.id} style={{ "--left": `${piece.left}%`, "--delay": `${piece.delay}s`, "--duration": `${piece.duration}s`, "--rotate": `${piece.rotate}deg` } as CSSProperties} />)}</div>
    <motion.section className="birthday-card vacation-card" role="dialog" aria-modal="true" initial={{ scale: .88, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .92, y: 18 }}>
      <button type="button" className="birthday-close" onClick={() => void close()}><X size={19} /></button>
      <span className="birthday-gift"><Palmtree size={35} /></span>
      <span className="eyebrow"><Sparkles size={14} />{ru ? "Каникулы начались" : language === "uk" ? "Канікули почалися" : "Vacation started"}</span>
      <h2>{vacation.title}</h2>
      <p>{ru ? `Впереди ${total} дней отдыха. Осталось ${remaining}.` : language === "uk" ? `Попереду ${total} днів відпочинку. Залишилося ${remaining}.` : `${total} days of rest. ${remaining} remaining.`}</p>
      <div className="vacation-duration"><CalendarRange size={18} /><span>{vacation.startDate} — {vacation.endDate}</span></div>
      <button type="button" className="primary-button" onClick={() => void close()}>{ru ? "Отлично!" : language === "uk" ? "Чудово!" : "Great!"}</button>
    </motion.section>
  </motion.div>}</AnimatePresence>;
}
