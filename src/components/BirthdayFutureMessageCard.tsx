import { AnimatePresence, motion } from 'framer-motion'
import { Cake, Save, Sparkles } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { db } from '../database/db'
import { formatNextBirthday, nextBirthdayYear } from '../services/birthday'
import type { Language, User } from '../types'

export function BirthdayFutureMessageCard({ user, language }: { user?: User; language: Language }) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  if (!user?.birthDate || user.birthdayLetter) return null
  const ru = language === 'ru'
  const openYear = nextBirthdayYear(user.birthDate)
  const openDate = formatNextBirthday(user.birthDate, ru ? 'ru-RU' : 'uk-UA', openYear)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = message.trim()
    if (!value) return
    setSaving(true)
    try {
      await db.users.update(user.id, {
        birthdayLetter: value,
        birthdayLetterCreatedAt: new Date().toISOString(),
        birthdayLetterOpenYear: openYear,
      })
      setMessage('')
    } finally {
      setSaving(false)
    }
  }

  return <AnimatePresence>
    <motion.form className="birthday-future-card card" onSubmit={save} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, height: 0 }}>
      <span className="birthday-future-icon"><Cake size={20} /></span>
      <div className="birthday-future-copy"><strong>{ru ? 'Сообщение себе на день рождения' : 'Повідомлення собі на день народження'}</strong><small>{ru ? `Сохраним до ${openDate}` : `Збережемо до ${openDate}`}</small></div>
      <label><Sparkles size={15} /><textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder={ru ? 'Напиши пожелание, цель или важную мысль для себя…' : 'Напиши побажання, мету або важливу думку для себе…'} maxLength={1200} /></label>
      <button className="primary-button" disabled={saving || !message.trim()}><Save size={15} />{saving ? (ru ? 'Сохраняем…' : 'Зберігаємо…') : (ru ? 'Сохранить' : 'Зберегти')}</button>
    </motion.form>
  </AnimatePresence>
}
