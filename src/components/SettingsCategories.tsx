import { CalendarDays, ChevronRight, Clock3, LayoutGrid, Bell, Utensils, ArrowLeftRight, GraduationCap, Radio } from 'lucide-react'
import {androidApp} from '../config/android'
import {SettingsCanvas} from './SettingsCanvas'

export const scheduleCategories = [
  {id:'general',ru:'Учебная неделя',uk:'Навчальний тиждень',ruDetail:'Дни занятий и длительность уроков',ukDetail:'Дні занять і тривалість уроків',icon:CalendarDays},
  {id:'appearance',ru:'Карточки и таймер',uk:'Картки й таймер',ruDetail:'Поля урока, плотность и отсчёт',ukDetail:'Поля уроку, щільність і відлік',icon:LayoutGrid},
  {id:'notifications',ru:'Звонки и напоминания',uk:'Дзвінки й нагадування',ruDetail:'Звуки, громкость и тихие часы',ukDetail:'Звуки, гучність і тихі години',icon:Bell},
  {id:'auto-open',ru:'Автоматизация уроков',uk:'Автоматизація уроків',ruDetail:'Дни, уроки, вход в Teams и настройки устройств',ukDetail:'Дні, уроки, вхід у Teams і налаштування пристроїв',icon:Radio},
  {id:'meals',ru:'Питание',uk:'Харчування',ruDetail:'Время и дни завтрака или обеда',ukDetail:'Час і дні сніданку або обіду',icon:Utensils},
  {id:'year',ru:'Учебный год',uk:'Навчальний рік',ruDetail:'Класс и переход в новый учебный год',ukDetail:'Клас і перехід до нового навчального року',icon:GraduationCap},
  {id:'clock',ru:'Часы и время',uk:'Годинник і час',ruDetail:'Цифры, круглый циферблат, табло и секунды',ukDetail:'Цифри, круглий циферблат, табло й секунди',icon:Clock3},
  {id:'transfer',ru:'Импорт и экспорт расписания',uk:'Імпорт та експорт розкладу',ruDetail:'Локальный файл или серверный код',ukDetail:'Локальний файл або серверний код',icon:ArrowLeftRight},
] as const

export function ScheduleCategories({ru,onSelect,userId}:{ru:boolean;onSelect:(id:string)=>void;userId:string}) {
 return <SettingsCanvas key={userId} userId={userId} scope="schedule-categories" language={ru?'ru':'uk'} className="settings-category-tiles schedule-category-tiles">{scheduleCategories.filter(item=>item.id!=='auto-open'||!androidApp).map(({id,icon:Icon,...item})=><button data-settings-block={id} data-settings-title={ru?item.ru:item.uk} type="button" key={id} onClick={()=>onSelect(id)}><Icon size={23}/><span><strong>{ru?item.ru:item.uk}</strong><small>{ru?item.ruDetail:item.ukDetail}</small></span><ChevronRight size={18}/></button>)}</SettingsCanvas>
}
