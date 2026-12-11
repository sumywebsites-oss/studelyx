import type {Language} from '../types/index.ts'
export type CalendarSeason = 'winter' | 'spring' | 'summer' | 'autumn'
export function dashboardGreetingKey(now:Date,_night?:boolean): 'home.goodMorning' | 'home.goodDay' | 'home.goodEvening' | 'home.goodNight' {
 const hour=now.getHours()
 return hour>=22||hour<6?'home.goodNight':hour<11?'home.goodMorning':hour<18?'home.goodDay':'home.goodEvening'
}
/** Calendar seasons for the app's northern-hemisphere school calendar; not weather. */
export function calendarSeason(date: Date): CalendarSeason {
  const month = date.getMonth()
  return month < 2 || month === 11 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn'
}
export function seasonLabel(season: CalendarSeason, language: Language) {
  const labels = {uk: {winter:'Зима',spring:'Весна',summer:'Літо',autumn:'Осінь'},ru: {winter:'Зима',spring:'Весна',summer:'Лето',autumn:'Осень'},en: {winter:'Winter',spring:'Spring',summer:'Summer',autumn:'Autumn'},de: {winter:'Winter',spring:'Frühling',summer:'Sommer',autumn:'Herbst'},es: {winter:'Invierno',spring:'Primavera',summer:'Verano',autumn:'Otoño'}}
  return labels[language][season]
}
