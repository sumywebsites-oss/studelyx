import { useEffect } from 'react'
import type { Language } from '../types'

const sections: Array<[RegExp, { ru: string; uk: string }]> = [
  [/^\/$/, { ru: 'На главном экране', uk: 'На головному екрані' }],
  [/^\/subjects/, { ru: 'Просматривает предметы', uk: 'Переглядає предмети' }],
  [/^\/books/, { ru: 'Работает с учебниками', uk: 'Працює з підручниками' }],
  [/^\/answers/, { ru: 'Ищет учебные ответы', uk: 'Шукає навчальні відповіді' }],
  [/^\/schedule/, { ru: 'Смотрит расписание', uk: 'Переглядає розклад' }],
  [/^\/homework/, { ru: 'Планирует домашние задания', uk: 'Планує домашні завдання' }],
  [/^\/community/, { ru: 'В сообществе Studelyx', uk: 'У спільноті Studelyx' }],
  [/^\/statistics/, { ru: 'Смотрит учебную статистику', uk: 'Переглядає навчальну статистику' }],
  [/^\/settings/, { ru: 'Настраивает приложение', uk: 'Налаштовує застосунок' }],
]

export function useDiscordPresence(enabled: boolean, privateMode: boolean, pathname: string, language: Language) {
  useEffect(() => {
    const api = window.studyFlowDesktop?.discordPresence
    if (!api) return
    const visible = enabled && !privateMode
    const section = sections.find(([pattern]) => pattern.test(pathname))?.[1]
    void api.update({ enabled: visible, details: section?.[language === 'ru' ? 'ru' : 'uk'] ?? (language === 'ru' ? 'Использует Studelyx' : 'Користується Studelyx'), state: language === 'ru' ? 'Учёба и планирование' : 'Навчання і планування' }).catch(() => undefined)
  }, [enabled, language, pathname, privateMode])
}
