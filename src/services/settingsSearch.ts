import { androidApp } from '../config/android.ts'
export interface SettingSearchTarget {
  id: string
  section: string
  uk: string
  ru: string
  keywords: string
  selector: string
  scheduleSection?: 'general' | 'appearance' | 'notifications' | 'meals' | 'year' | 'clock' | 'transfer' | 'auto-open'
  appearancePanel?: 'colors' | 'fonts' | 'display' | 'media' | 'editor'
}

/** Search destinations point to the owning form, never a second copy of a setting. */
const targets: SettingSearchTarget[] = [
  {id:'shortcuts',section:'general',uk:'Гарячі клавіші',ru:'Горячие клавиши',keywords:'shortcuts hotkeys keyboard сочетания комбінації Lens лінза линза поиск пошук',selector:'[data-settings-block="shortcuts"]'},
  {id:'solar-weather',section:'general',uk:'Погода, Сонце, Місяць і автотема',ru:'Погода, Солнце, Луна и автотема',keywords:'sunset sunrise закат восход захід схід туман гроза фазы фази луна місяць погода погоды weather автоматическая светлая темная день ночь праздники свята halloween пасха',selector:'[data-setting="weather"]'},
  {id:'settings-layout',section:'appearance',uk:'Редактор розташування блоків налаштувань',ru:'Редактор расположения блоков настроек',keywords:'макет редактор настройки налаштування свободное вільне размещение перетаскивание переміщення размер розмір customize layout',selector:'.unified-layout-editor-tabs',appearancePanel:'editor'},
  {id:'lesson-auto-open',section:'schedule',uk:'Автоматизація уроків',ru:'Автоматизация уроков',keywords:'автозаход автоподключение приєднання присоединение meet teams zoom отмена скасування камера микрофон мікрофон дни дні',selector:'.lesson-auto-open-settings',scheduleSection:'auto-open'},
  {id:'lesson-end-reminders',section:'notifications',uk:'Нагадування до кінця уроку: 20, 10, 5 хв',ru:'Напоминания до конца урока: 20, 10, 5 мин',keywords:'окончание завершення конец кінець notification reminder хвилини минуты',selector:'.lesson-end-reminders'},
  {id:'download-location',section:'data',uk:'Папка збереження файлів',ru:'Папка сохранения файлов',keywords:'папка загрузки завантаження downloads folder путь розташування расположение pdf экспорт експорт',selector:'[data-testid="download-location-settings"]'},
  {id:'test-profile',section:'data',uk:'Заповнений тестовий профіль',ru:'Заполненный тестовый профиль',keywords:'демо demo тест пример приклад расписание розклад перевірка проверка',selector:'[data-testid="test-profile-card"]'},
  {id:'season-effects',section:'appearance',uk:'Сезонні частинки, що падають',ru:'Падающие сезонные частицы',keywords:'листья листя сніг снег лепестки пелюстки курсор ефекти эффекты particles',selector:'[data-setting="season-effects"]'},
  {id:'seasons',section:'appearance',uk:'Пори року на головній',ru:'Времена года на главной',keywords:'season seasonal лето літо зима весна осень осінь оформление оформлення',selector:'[data-setting="seasons"]'},
  {id:'sidebar-auto-hide',section:'appearance',uk:'Автоприховування компактного меню',ru:'Автоскрытие компактного меню',keywords:'шторка панель наведення наведение край окна sidebar auto hide',selector:'[data-setting="sidebar-auto-hide"]'},
  {id:'background',section:'general',uk:'Робота у фоні та системний трей',ru:'Работа в фоне и системный трей',keywords:'background close window закрытие окна закриття вікна',selector:'[data-desktop-option="runInBackground"]'},
  {id:'startup',section:'general',uk:'Автозапуск разом із Windows',ru:'Автозапуск вместе с Windows',keywords:'startup запуск вход вході компьютер комп’ютер',selector:'[data-desktop-option="startAtLogin"]'},
  {id:'auto-updates',section:'general',uk:'Фонова перевірка оновлень',ru:'Фоновая проверка обновлений',keywords:'update automatic автоматическое автоматичне',selector:'[data-desktop-option="checkUpdates"]'},
  {id:'profile-name',section:'profile',uk:'Ім’я профілю',ru:'Имя профиля',keywords:'name nickname ник',selector:'.profile-name-field'},
  {id:'grade',section:'profile',uk:'Клас і літера класу',ru:'Класс и буква класса',keywords:'grade школа school',selector:'.profile-class-fields'},
  {id:'age',section:'profile',uk:'Дата народження і вікова група',ru:'Дата рождения и возрастная группа',keywords:'birthday age день рождения вік возраст',selector:'.profile-demographics-grid'},
  {id:'public-profile',section:'profile',uk:'Публічний профіль та ім’я у спільноті',ru:'Публичный профиль и имя в сообществе',keywords:'username public bio о себе про себе',selector:'.profile-cloud-fields'},
  {id:'cover',section:'profile',uk:'Фото, обкладинка та колір профілю',ru:'Фото, обложка и цвет профиля',keywords:'avatar cover фон баннер',selector:'.profile-appearance-editor'},
  {id:'lock',section:'security',uk:'Блокування профілю, PIN і відновлення',ru:'Блокировка профиля, PIN и восстановление',keywords:'lock password pin пароль код защита захист ключ',selector:'.lock-settings-card'},
  {id:'privacy',section:'security',uk:'Приватність, статус і режим привида',ru:'Приватность, статус и режим призрака',keywords:'privacy ghost невидимка online онлайн друзья друзі',selector:'.community-privacy-card'},
  {id:'discord-presence',section:'connections',uk:'Статус у Discord',ru:'Статус в Discord',keywords:'discord rich presence дискорд активность активність интеграция інтеграція',selector:'.discord-settings-card'},
  {id:'language',section:'appearance',uk:'Мова інтерфейсу',ru:'Язык интерфейса',keywords:'language locale перевод переклад',selector:'.appearance-language-select'},
  {id:'themes',section:'appearance',uk:'Теми й полотна: бібліотека та властивості',ru:'Темы и холсты: библиотека и свойства',keywords:'сохранить сохранитьтему зберегти теми themes pixel minecraft майнкрафт холсты полотна',selector:'.design-library-trigger',appearancePanel:'editor'},
  {id:'widget-styles',section:'appearance',uk:'Стилі віджетів: годинник, відлік, книжки',ru:'Стили виджетов: часы, отсчёт, книги',keywords:'clock digital analog style секунды секунди формат времени циферблат кольцо кільце ring 3d книги часы табло анимации анімації',selector:'.dashboard-card-styles-trigger',appearancePanel:'editor'},
  {id:'canvas-menu',section:'appearance',uk:'Меню на полотні: порядок і вигляд',ru:'Меню на холсте: порядок и вид',keywords:'sidebar меню категории категорії навигация навігація позиция положення',selector:'.canvas-menu-trigger',appearancePanel:'editor'},
  {id:'custom-logo',section:'appearance',uk:'Свій логотип',ru:'Свой логотип',keywords:'лого logo изображение зображення',selector:'.appearance-logo-editor',appearancePanel:'media'},
  {id:'sound-sets',section:'appearance',uk:'Звукові набори та свої звуки',ru:'Звуковые наборы и свои звуки',keywords:'sounds sets сеты звуки майнкрафт клик досягнення достижение pixel tactical laboratory minecraft half life cs дз',selector:'.appearance-sound-editor',appearancePanel:'media'},
  {id:'home-music',section:'appearance',uk:'Музика та ембієнт головної',ru:'Музыка и эмбиент главной',keywords:'music ambient музыка музика эмбиент ембієнт mp3 фон аудио аудіо',selector:'.appearance-music-editor',appearancePanel:'media'},
  {id:'colors',section:'appearance',uk:'Кольори й градієнт',ru:'Цвета и градиент',keywords:'color accent акцент фон',selector:'.appearance-unified-colors',appearancePanel:'colors'},
  {id:'font',section:'appearance',uk:'Шрифт і накреслення',ru:'Шрифт и начертание',keywords:'font typeface inter system import импорт імпорт',selector:'.appearance-personalization-block',appearancePanel:'fonts'},
  {id:'readability',section:'appearance',uk:'Якість і читабельність тексту',ru:'Качество и читаемость текста',keywords:'readability rendering сглаживание згладжування качество качество шрифта якість шрифта',selector:'.appearance-font-rendering',appearancePanel:'display'},
  {id:'display',section:'appearance',uk:'Тема, розмір тексту й масштаб',ru:'Тема, размер текста и масштаб',keywords:'theme light dark system size scale светлая тёмная темная темна світла розмір масштаб',selector:'.appearance-popover-display',appearancePanel:'display'},
  {id:'layout',section:'appearance',uk:'Редактор головної сторінки й бічної панелі',ru:'Редактор главной страницы и боковой панели',keywords:'layout sidebar widgets виджеты віджети главная холст полотно шаблон шаблоны макеты макети templates компактный стандартный',selector:'.appearance-personalization-block',appearancePanel:'editor'},
  {id:'editor-animations',section:'appearance',uk:'Анімації та переходи сторінок',ru:'Анимации и переходы страниц',keywords:'скролл прокрутка прокручування переходи эффекты ефекти scroll transitions animation motion',selector:'.editor-motion-trigger',appearancePanel:'editor'},
  {id:'motion',section:'appearance',uk:'Зменшення анімації',ru:'Уменьшение анимации',keywords:'motion animation reduced анимации анімації',selector:'[data-setting="motion"]'},
  {id:'school-year',section:'schedule',uk:'Навчальний рік і перехід до наступного класу',ru:'Учебный год и переход в следующий класс',keywords:'year semester учебный год навчальний семестр',selector:'.profile-school-year',scheduleSection:'year'},
  {id:'schedule-transfer',section:'schedule',uk:'Імпорт та експорт розкладу файлом',ru:'Импорт и экспорт расписания файлом',keywords:'local json обмен локальный локальний файл код',selector:'.schedule-share-workspace',scheduleSection:'transfer'},
  {id:'school-week',section:'schedule',uk:'Навчальні дні й тривалість уроків',ru:'Учебные дни и длительность уроков',keywords:'week saturday суббота субота уроки перерывы перерви',selector:'.schedule-settings-content',scheduleSection:'general'},
  {id:'lesson-cards',section:'schedule',uk:'Вигляд карток уроків',ru:'Вид карточек уроков',keywords:'teacher room учитель кабинет кабінет номер матеріали материалы карточки',selector:'.schedule-settings-content',scheduleSection:'appearance'},
  {id:'countdown',section:'schedule',uk:'Відлік уроку: пройшло й залишилося',ru:'Отсчёт урока: прошло и осталось',keywords:'countdown progress timer таймер секунды секунди отсчет відлік',selector:'.schedule-density-field',scheduleSection:'appearance'},
  {id:'bell-sounds',section:'notifications',uk:'Звуки дзвінків і гучність',ru:'Звуки звонков и громкость',keywords:'bell sound volume дзвінок дзвінки звонок звонки звук громкость гучність собственный файл власний',selector:'.lesson-sound-settings'},
  {id:'quiet-hours',section:'notifications',uk:'Тихі години й «Не турбувати»',ru:'Тихие часы и «Не беспокоить»',keywords:'quiet hours dnd ночной ночное нічний тишина тиша',selector:'.lesson-sound-settings'},
  {id:'lesson-reminders',section:'notifications',uk:'Нагадування перед уроком і на перерві',ru:'Напоминания перед уроком и на перемене',keywords:'notification reminder lesson minute хвилин минут начало початок',selector:'[data-settings-block="lesson-reminders"] .schedule-switch-list'},
  {id:'meals',section:'schedule',uk:'Харчування: час і дні',ru:'Питание: время и дни',keywords:'meal lunch food обед сніданок завтрак обід еда',selector:'.schedule-settings-content',scheduleSection:'meals'},
  {id:'desktop-notices',section:'notifications',uk:'Картки робочого столу й ігровий режим',ru:'Карточки рабочего стола и игровой режим',keywords:'notification monitor game fullscreen фокус игра игры монитор угол трей уведомления сповіщення',selector:'.desktop-notice-settings'},
  {id:'homework-reminders',section:'notifications',uk:'Сповіщення про домашні завдання',ru:'Уведомления о домашних заданиях',keywords:'homework дз deadline срок термін',selector:'[data-setting="homework-reminders"]'},
  {id:'debts',section:'notifications',uk:'Нагадування про борги й прострочені ДЗ',ru:'Напоминания о долгах и просроченных ДЗ',keywords:'debts overdue долги борги прострочені просроченные',selector:'.hw-debt-settings'},
  {id:'interface-sounds',section:'notifications',uk:'Звуки натискання та їхня гучність',ru:'Звуки нажатий и их громкость',keywords:'click interface volume клики кликов интерфейс інтерфейс гучність',selector:'.interface-sound-setting'},
  {id:'news-notifications',section:'notifications',uk:'Сповіщення про новини',ru:'Уведомления о новостях',keywords:'news announcements новости новини уведомления сповіщення',selector:'[data-setting="news-notifications"]'},
  {id:'email',section:'connections',uk:'Email і відновлення облікового запису',ru:'Email и восстановление аккаунта',keywords:'почта пошта recovery password пароль email google аккаунт акаунт',selector:'.account-email-panel'},
  {id:'sync',section:'connections',uk:'Обліковий запис і синхронізація',ru:'Учётная запись и синхронизация',keywords:'sync cloud login google firebase подключение підключення хмара облако',selector:'.cloud-sync-card'},
  {id:'teams',section:'connections',uk:'Шкільний акаунт Microsoft Teams',ru:'Школьный аккаунт Microsoft Teams',keywords:'teams microsoft homework импорт завдань заданий школа',selector:'.teams-connection-card'},
  {id:'telegram',section:'connections',uk:'Telegram: бот і шкільні новини',ru:'Telegram: бот и школьные новости',keywords:'telegram token bot токен телеграм новости новини подключение підключення',selector:'.telegram-news-card'},
  {id:'sources',section:'sources',uk:'Джерела готових відповідей',ru:'Источники готовых ответов',keywords:'gdz гдз answers сайты сайти ответы відповіді',selector:'.gdz-settings-card'},
  {id:'backup',section:'data',uk:'Єдиний імпорт і вибір налаштувань',ru:'Единый импорт и выбор настроек',keywords:'backup data restore json файл данные дані восстановление відновлення резервная копия резервна копія экспорт експорт',selector:'.universal-import'},
  {id:'cache',section:'data',uk:'Офлайн-файли й очищення даних',ru:'Офлайн-файлы и очистка данных',keywords:'cache offline storage кеш кэш файлы файли память пам’ять очистить',selector:'.compact-data-card'},
  {id:'updates',section:'about',uk:'Версія й оновлення застосунку',ru:'Версия и обновления приложения',keywords:'version update changelog обновления журнал release',selector:'.studyflow-update-center'},
  {id:'support',section:'about',uk:'Допомога та зворотний зв’язок',ru:'Помощь и обратная связь',keywords:'support help faq bug ошибка помилка поддержка підтримка',selector:'.about-support'},
]

const desktopSettings = new Set(['shortcuts','lesson-auto-open','download-location','sidebar-auto-hide','background','startup','auto-updates','discord-presence','desktop-notices','teams','updates'])
export const settingSearchTargets = androidApp ? targets.filter(target => !desktopSettings.has(target.id)) : targets

const normalize = (value:string) => value.toLocaleLowerCase().replace(/[’'`]/g,'').replace(/ё/g,'е').trim()
export function searchSettings(query:string) {
  const words=normalize(query).split(/\s+/).filter(Boolean)
  if(!words.length)return []
  return settingSearchTargets.filter(target=>{
    const text=normalize(`${target.uk} ${target.ru} ${target.keywords}`)
    return words.every(word=>text.includes(word))
  }).sort((a,b)=>Number(normalize(`${b.uk} ${b.ru}`).includes(normalize(query)))-Number(normalize(`${a.uk} ${a.ru}`).includes(normalize(query))))
}

export function settingTargetUrl(target:SettingSearchTarget) {
  const query=new URLSearchParams({section:target.section,setting:target.id})
  if(target.scheduleSection)query.set('scheduleSection',target.scheduleSection)
  if(target.appearancePanel)query.set('appearancePanel',target.appearancePanel)
  if(target.section==='connections')query.set('connection',target.id==='discord-presence'?'discord':target.id==='telegram'?'telegram':target.id==='teams'?'teams':'account')
  if(target.id==='support')query.set('support','1')
  return '/settings?'+query.toString()
}
