import { AnimatePresence, motion } from 'framer-motion'
import { Cake, Gift, MailOpen, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { db } from '../database/db'
import { birthdayEventState } from '../services/birthday'
import { useTranslation } from '../i18n'
import type { User } from '../types'

const CONFETTI = Array.from({ length: 42 }, (_, index) => ({
  id: index,
  left: (index * 37) % 100,
  delay: (index % 9) * 0.12,
  duration: 2.8 + (index % 6) * 0.22,
  rotate: (index * 47) % 360,
}))

export function BirthdayCelebration({ user, now = new Date(), preview = false, onPreviewClose }: { user?: User; now?: Date; preview?: boolean; onPreviewClose?: () => void }) {
  const { language } = useTranslation()
  const { year, show, age, letterReady } = birthdayEventState(user, now)
  const [open, setOpen] = useState(false)
  const [letterOpen, setLetterOpen] = useState(false)

  useEffect(() => {
    setOpen(show)
  }, [show, user, year])

  const copy = useMemo(() => language === 'ru' ? {
    eyebrow: 'Сегодня твой день', title: `С днём рождения, ${user?.name ?? ''}!`,
    lead: age === undefined ? 'Пусть этот учебный год принесёт больше приятных открытий.' : `Тебе исполнилось ${age}. Пусть впереди будет много открытий и поводов гордиться собой!`,
    letter: 'Прочитать сообщение из прошлого', close: 'Спасибо!', fromPast: 'Сообщение от тебя из прошлого',
  } : language === 'uk' ? {
    eyebrow: 'Сьогодні твій день', title: `З днем народження, ${user?.name ?? ''}!`,
    lead: age === undefined ? 'Нехай цей навчальний рік принесе більше приємних відкриттів.' : `Тобі виповнилося ${age}. Нехай попереду буде багато відкриттів і приводів пишатися собою!`,
    letter: 'Прочитати повідомлення з минулого', close: 'Дякую!', fromPast: 'Повідомлення від тебе з минулого',
  } : {
    eyebrow: 'Today is your day', title: `Happy birthday, ${user?.name ?? ''}!`,
    lead: age === undefined ? 'May this school year bring you many happy discoveries.' : `You are ${age} today. Here is to new discoveries and reasons to be proud of yourself!`,
    letter: 'Read a message from the past', close: 'Thank you!', fromPast: 'A message from your past self',
  }, [age, language, user?.name])

  const close = async () => {
    setOpen(false)
    setLetterOpen(false)
    if (preview) onPreviewClose?.()
    else if (user) await db.users.update(user.id, { lastBirthdayCelebratedYear: year })
  }

  return <AnimatePresence>
    {open && <motion.div className="birthday-celebration" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="birthday-confetti" aria-hidden="true">
        {CONFETTI.map((piece) => <i key={piece.id} style={{ '--left': `${piece.left}%`, '--delay': `${piece.delay}s`, '--duration': `${piece.duration}s`, '--rotate': `${piece.rotate}deg` } as CSSProperties} />)}
      </div>
      <motion.section className="birthday-card" role="dialog" aria-modal="true" aria-label={copy.title} initial={{ scale: .88, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .92, y: 18 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
        <button type="button" className="birthday-close" onClick={() => void close()} aria-label="Close"><X size={19} /></button>
        <motion.span className="birthday-gift" animate={{ rotate: [-4, 5, -3, 0], scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 2.1 }}><Cake size={34} /></motion.span>
        <span className="eyebrow"><Sparkles size={14} />{preview ? (language === 'ru' ? 'Предпросмотр · без сохранения' : 'Попередній перегляд · без збереження') : copy.eyebrow}</span>
        <h2>{copy.title}</h2>
        <p>{copy.lead}</p>
        {letterReady && !letterOpen && <button type="button" className="birthday-letter-button" onClick={() => setLetterOpen(true)}><MailOpen size={18} />{copy.letter}</button>}
        {letterReady && letterOpen && <motion.div className="birthday-letter" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><span><Gift size={16} />{copy.fromPast}</span><p>{user?.birthdayLetter}</p></motion.div>}
        <button type="button" className="primary-button" onClick={() => void close()}>{copy.close}</button>
      </motion.section>
    </motion.div>}
  </AnimatePresence>
}
