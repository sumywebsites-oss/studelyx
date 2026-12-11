import {useState} from 'react'
import {Settings2,LayoutGrid} from 'lucide-react'
import type {Language} from '../types'
import {SettingsCanvas} from './SettingsCanvas'
import './SettingsLayoutStudio.css'

// These IDs address the same logical blocks rendered by the normal settings forms.
// Preview cards contain no account data and cannot trigger form actions.
const sections = [
 ['overview','Все настройки','Усі налаштування',[
  ['general','Общее','Загальне'],['profile','Профиль','Профіль'],['security','Защита и приватность','Захист і приватність'],['appearance','Внешний вид','Вигляд'],['schedule','Расписание','Розклад'],['notifications','Уведомления','Сповіщення'],['connections','Подключения','Підключення'],['sources','Источники ГДЗ','Джерела ГДЗ'],['data','Данные и импорт','Дані й імпорт'],['about','О приложении','Про застосунок']]],
 ['general','Общее','Загальне', [['weather','Погода','Погода'],['desktop','Фоновая работа','Фонова робота'],['readability','Язык и читаемость','Мова й читабельність']]],
 ['profile','Профиль','Профіль', [['avatar','Фото профиля','Фото профілю'],['name','Имя','Ім’я'],['class','Класс','Клас'],['age','Возраст и пол','Вік і стать'],['public','Публичный профиль','Публічний профіль'],['profile-appearance','Оформление профиля','Оформлення профілю']]],
 ['lock','Блокировка','Блокування', [['lock','Блокировка','Блокування'],['recovery','Восстановление доступа','Відновлення доступу']]],
 ['privacy','Приватность','Приватність', [['privacy-help','Хранение данных','Зберігання даних'],['ghost-mode','Режим невидимки','Режим невидимки'],['presence','Статус','Статус'],['profile-visibility','Кто видит профиль','Хто бачить профіль'],['statistics-visibility','Статистика','Статистика'],['last-seen-visibility','Последнее посещение','Останнє відвідування'],['friend-request-visibility','Запросы в друзья','Запити в друзі'],['reputation-visibility','Репутация','Репутація'],['comment-visibility','Комментарии','Коментарі']]],
 ['appearance','Внешний вид','Вигляд', [['language','Язык','Мова'],['seasons','Времена года','Пори року'],['season-effects','Сезонные эффекты','Сезонні ефекти'],['motion','Уменьшение движения','Зменшення руху'],['sidebar-auto-hide','Автоскрытие меню','Автоприховування меню'],['personalization','Редактор и оформление','Редактор та оформлення']]],
 ['notifications','Уведомления','Сповіщення', [['lesson-reminders','Уроки','Уроки'],['notification-sound','Звук уведомлений','Звук сповіщень'],['interface-sounds','Звуки интерфейса','Звуки інтерфейсу'],['homework-reminders','Домашние задания','Домашні завдання'],['debts','Долги','Борги'],['news-notifications','Новости','Новини']]],
 ['data','Данные и импорт','Дані й імпорт', [['transfer','Импорт и резервные копии','Імпорт і резервні копії'],['downloads','Папка сохранения','Папка збереження'],['test-profile','Тестовый профиль','Тестовий профіль'],['maintenance','Обслуживание хранилища','Обслуговування сховища'],['deletion','Удаление данных','Видалення даних']]],
 ['sources','Источники ГДЗ','Джерела ГДЗ', [['source-list','Источники','Джерела'],['add-source','Добавление источника','Додавання джерела']]],
 ['connections','Подключения','Підключення', [['account','Аккаунт и почта','Акаунт і пошта'],['teams','Microsoft Teams','Microsoft Teams'],['telegram','Telegram','Telegram'],['discord','Discord','Discord']]],
 ['about','О приложении','Про застосунок', [['updates','Обновления','Оновлення'],['policy','Условия и политика','Умови й політика'],['support','Поддержка','Підтримка']]],
 ['schedule-categories','Разделы расписания','Розділи розкладу', [['general','Учебная неделя','Навчальний тиждень'],['appearance','Карточки и таймер','Картки й таймер'],['notifications','Звонки и напоминания','Дзвінки й нагадування'],['auto-open','Автоматизация уроков','Автоматизація уроків'],['meals','Питание','Харчування'],['year','Учебный год','Навчальний рік'],['clock','Часы','Годинник'],['transfer','Обмен расписанием','Обмін розкладом']]],
 ['schedule-general','Расписание · учебная неделя','Розклад · навчальний тиждень', [['days','Учебные дни','Навчальні дні'],['duration','Длительность и порядок','Тривалість і порядок']]],
 ['schedule-appearance','Расписание · карточки','Розклад · картки', [['timer','Таймер','Таймер'],['density','Плотность','Щільність'],['fields','Поля карточки','Поля картки']]],
 ['schedule-notifications','Расписание · звонки','Розклад · дзвінки', [['events','События и сигналы','Події й сигнали'],['end-reminders','До завершения урока','До завершення уроку'],['sounds','Звуки звонков','Звуки дзвінків'],['before-lesson','До начала урока','До початку уроку'],['help','Разрешения уведомлений','Дозволи сповіщень']]],
 ['schedule-meals','Расписание · питание','Розклад · харчування', [['meals','Время и дни питания','Час і дні харчування']]],
 ['schedule-clock','Расписание · часы','Розклад · годинник', [['style','Стиль часов','Стиль годинника'],['format','Формат времени','Формат часу'],['seconds','Секунды','Секунди'],['bells','Шаблон звонков','Шаблон дзвінків']]],
] as const

const descriptions:Record<string,[string,string]>={
 general:['Погода, язык и работа приложения','Погода, мова й робота застосунку'],profile:['Имя, фото и оформление профиля','Ім’я, фото й оформлення профілю'],security:['Блокировка и видимость данных','Блокування й видимість даних'],appearance:['Тема, оформление и редактор','Тема, оформлення й редактор'],schedule:['Учебная неделя, уроки и звонки','Навчальний тиждень, уроки й дзвінки'],notifications:['Напоминания и звуки','Нагадування й звуки'],connections:['Аккаунты и подключённые сервисы','Акаунти й підключені сервіси'],sources:['Список источников и добавление','Список джерел і додавання'],data:['Файлы, резервные копии и импорт','Файли, резервні копії й імпорт'],about:['Версия, условия и поддержка','Версія, умови й підтримка'],
 weather:['Текущая погода и источник прогноза','Поточна погода й джерело прогнозу'],desktop:['Трей, автозапуск и работа в фоне','Трей, автозапуск і робота у фоні'],readability:['Язык приложения и размер текста','Мова застосунку й розмір тексту'],name:['Отображаемое имя пользователя','Відображуване ім’я користувача'],avatar:['Фото и редактор аватара','Фото й редактор аватара'],class:['Класс и учебный год','Клас і навчальний рік'],deletion:['Удаление профилей и данных','Видалення профілів і даних'],transfer:['Импорт, экспорт и восстановление','Імпорт, експорт і відновлення'],downloads:['Расположение сохранённых файлов','Розташування збережених файлів'],
}
const sectionGroups=[
 ['Приложение','Застосунок',['overview','general','appearance','notifications','data','sources','connections','about']],
 ['Профиль и защита','Профіль і захист',['profile','lock','privacy']],
 ['Расписание','Розклад',['schedule-categories','schedule-general','schedule-appearance','schedule-notifications','schedule-meals','schedule-clock']],
] as const

export function SettingsLayoutStudio({userId,language}:{userId:string;language:Language}){
 const [scope,setScope]=useState<string>('overview'),ru=language==='ru'
 const section=sections.find(item=>item[0]===scope)??sections[1]
 return <div className="settings-layout-studio settings-center">
  <div className="settings-studio-section-bar"><LayoutGrid size={19}/><label className="settings-studio-section"><span>{ru?'Раздел настроек':'Розділ налаштувань'}</span><select aria-label={ru?'Раздел настроек':'Розділ налаштувань'} value={scope} onChange={e=>setScope(e.target.value)}>{sectionGroups.map(group=><optgroup key={group[0]} label={group[ru?0:1]}>{group[2].map(id=>{const item=sections.find(s=>s[0]===id)!;return <option key={id} value={id}>{item[ru?1:2]}</option>})}</optgroup>)}</select></label><span className="settings-studio-count">{section[3].length} {ru?'блоков':'блоків'}</span></div>
  <SettingsCanvas key={scope} studio userId={userId} scope={scope} language={language} className="settings-studio-blocks">
   {section[3].map((item,index)=><section className="settings-studio-preview" data-settings-block={item[0]} data-settings-title={item[ru?1:2]} key={item[0]}>
    <header><Settings2 size={22}/><strong>{item[ru?1:2]}</strong></header><p>{descriptions[item[0]]?.[ru?0:1]??section[ru?1:2]}</p><span className="settings-studio-card-index">{String(index+1).padStart(2,'0')}</span>
   </section>)}
  </SettingsCanvas>
 </div>
}
