export type ChangelogLocale = "uk" | "ru" | "en";

interface ChangelogRelease {
  id: string;
  version: string;
  code: string;
  date: string;
  current?: boolean;
  releasedAt?: string;
  routes?: string[];
  fixes?: Record<ChangelogLocale,string[]>;
  content: Record<ChangelogLocale, { title: string; changes: string[] }>;
}

export const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    "id": "v105ui11",
    "version": "1.0.5 RC3 UI11",
    "code": "1.0.5-RC3-UI11",
    "date": "26.12.2026",
    "current": true,
    "releasedAt": "2026-12-26T00:04:08Z",
    "routes": [
      "/settings?section=connections",
      "/settings?section=connections",
      "/settings?section=general",
      "/settings?section=data",
      "/books",
      "/answers",
      "/schedule",
      "/settings?section=appearance",
      "/settings?section=connections",
      "/settings?section=about",
      "/settings?section=about"
    ],
    "content": {
      "uk": {
        "title": "Windows, бібліотека та автозбереження",
        "changes": [
          "Відновлюй профіль із хмари на екрані привітання. Обери ручне або автоматичне збереження й додавання нових PDF.",
          "Перевіряй дату змін, останню перевірку й кількість матеріалів. Видалення хмарної копії лишає локальні записи.",
          "Windows працює на Rust і WebView2. Доступні перенесення бібліотеки, оверлей, віджети, трей та швидкі дії на панелі завдань.",
          "Обери папку для файлів або перенеси розклад, зошити, завдання й книжки між профілями з попереднім переглядом.",
          "Додавай підручники з архівів. Перевір розпізнані назви, авторів і рік перед імпортом сканів.",
          "Переходь до вправ за номером, повертайся на сторінку PDF і відкривай матеріали зі списку уроків.",
          "Створюй власні дзвінки й перевіряй розклад із фото. Статус і фактичний час уроку змінюються в одній картці.",
          "Налаштуй годинник, відлік уроку, бічне меню, тему та плавність переходів. Узимку склади сніговика з трьох сніжок.",
          "Вхід Google у Windows підтверджується в браузері. Спільний доступ до звітів про помилки потребує згоди.",
          "Майстер встановлення має світлу й темну теми, знімки програми, короткі умови та окремий вибір ярликів.",
          "На сайті доступні вікно акаунта, новини, огляд функцій і вебверсія Studelyx."
        ]
      },
      "ru": {
        "title": "Windows, библиотека и автосохранение",
        "changes": [
          "Восстанавливай профиль из облака на экране приветствия. Выбирай ручное или автоматическое сохранение и добавление новых PDF.",
          "Сверяй дату изменений, последнюю проверку и число материалов. Удаление облачной копии сохраняет локальные записи.",
          "Версия Windows работает на Rust и WebView2. Доступны перенос библиотеки, оверлей, виджеты, трей и быстрые действия панели задач.",
          "Выбирай папку для файлов или переноси расписание, тетради, задания и книги между профилями с предварительным просмотром.",
          "Добавляй учебники из архивов. Проверяй распознанные названия, авторов и год перед импортом сканов.",
          "Находи упражнения по номеру, возвращайся на страницу PDF и открывай материалы из списка уроков.",
          "Создавай свои звонки и проверяй расписание с фотографии. Статус и фактическое время урока меняются в одной карточке.",
          "Настрой часы, отсчёт урока, боковое меню, тему и плавность переходов. Зимой собери снеговика из трёх снежков.",
          "Вход Google в Windows подтверждается в браузере. Отправка отчёта об ошибке требует согласия.",
          "В мастере установки есть светлая и тёмная темы, снимки приложения, краткие условия и отдельный выбор ярлыков.",
          "На сайте доступны окно аккаунта, новости, обзор функций и веб-версия Studelyx."
        ]
      },
      "en": {
        "title": "Windows, library and cloud saves",
        "changes": [
          "Restore a cloud profile on the welcome screen and choose manual or automatic saves and PDF sync.",
          "Check the last edit, verification time and item count. Removing a cloud save preserves local data.",
          "Windows uses Rust and WebView2 with library migration, overlay, widgets, tray and taskbar actions.",
          "Choose a storage folder or preview a transfer of lessons, notebooks, homework and books between profiles.",
          "Import textbooks from archives and review detected titles, authors and publication years before adding scans.",
          "Find exercises by number, resume a PDF and open materials from the lesson list.",
          "Set custom bells, review timetables from photos and edit lesson status and time together.",
          "Customize clocks, lesson countdowns, the sidebar, theme and motion. Stack three snowballs in winter.",
          "Confirm Google sign-in in a browser on Windows. Crash reports require consent.",
          "The setup wizard offers light and dark themes, screenshots, installation terms and shortcut options.",
          "The website includes an account dialog, news, a feature tour and access to the web app."
        ]
      }
    },
    "fixes": {
      "uk": [
        "Після відновлення зв’язку синхронізація продовжується.",
        "Оновлення очищає застарілі файли та зберігає вибрану бібліотеку."
      ],
      "ru": [
        "Синхронизация продолжается после восстановления сети.",
        "Обновление очищает устаревшие файлы и сохраняет выбранную библиотеку."
      ],
      "en": [
        "Synchronization resumes when connectivity returns.",
        "Updates clean up obsolete files and keep the selected library."
      ]
    }
  },
  {
    id:'v105rc3', version:'1.0.5 RC3', code:'1.0.5-rc.3', date:'13.12.2026',
    routes:['/books','/settings?section=notifications','/settings?section=appearance&appearancePanel=editor&setting=editor-animations','/answers?tab=dictionary','/answers?tab=calculator','/homework'],
    content:{
      uk:{title:'Читання, сповіщення та рух', changes:['Гортай PDF у стрічці та переходь за мініатюрами','Вибери вигляд карток сповіщень','Зміни швидкість переходів або ввімкни легкий режим','Повторюй слова у словнику','Розв’язуй приклади у Studelyx Math','Перевір прогрес домашніх завдань']},
      ru:{title:'Чтение, уведомления и анимации', changes:['Листай PDF в ленте и переходи по миниатюрам','Выбери вид карточек уведомлений','Настрой скорость переходов или включи лёгкий режим','Повтори слова в словаре','Решай примеры в Studelyx Math','Проверь прогресс домашних заданий']},
      en:{title:'Reading, notifications and motion', changes:['Scroll through PDFs and jump using thumbnails','Customize notification cards','Adjust transition speed or enable light performance mode','Review vocabulary','Solve problems in Studelyx Math','Check homework progress']},
    },
    fixes:{
      uk:['Відкритий центр сповіщень більше не дублює повідомлення поверх історії.','Масштаб фото не змінює налаштування PDF.'],
      ru:['При открытой истории уведомления больше не дублируются поверх неё.','Масштаб фото не меняет настройки PDF.'],
      en:['New messages no longer pop up over the open inbox.','Photo zoom leaves PDF preferences unchanged.'],
    },
  },
  {
    id:'v105rc2', version:'1.0.5 RC2', code:'1.0.5-rc.2', date:'12.12.2026',
    routes:['/homework','/favorites','/answers?tab=calculator','/achievements','/settings?section=general','/schedule?tab=bells'],
    content:{
      uk:{title:'Підсумки уроків і навчання', changes:['Переглянь домашні завдання й оцінки Teams','Знайди матеріали в обраному','Відкрий калькулятор з конвертерами','Перевір нові досягнення','Налаштуй прогноз погоди','Створи власний розклад дзвінків']},
      ru:{title:'Итоги уроков и учёба', changes:['Проверь домашние задания и оценки Teams','Найди материалы в избранном','Открой калькулятор с конвертерами','Посмотри новые достижения','Настрой прогноз погоды','Создай своё расписание звонков']},
      en:{title:'Lesson reviews and study tools', changes:['Check homework and Teams grades','Search your favorites','Try the calculator and converters','Explore achievements','Set up weather','Create your own bell schedule']},
    },
    fixes:{
      uk:['Вогник серії з’являється з першого дня.','Прогноз зберігається під час коротких перебоїв зв’язку.','Шпаргалки показують смужку завантаження.'],
      ru:['Огонёк серии виден с первого дня.','Прогноз сохраняется при коротких сбоях связи.','При открытии шпаргалок видна полоса загрузки.'],
      en:['Streaks light up on day one.','Brief outages no longer clear the forecast.','Cheat sheets show a loading bar.'],
    },
  },
  {
    id: "v105rc1", version: "1.0.5 RC1", code: "01.09a26_1.0.5_RC1", date: "01.09.2026",
    content: {
      uk: { title: "Studelyx 1.0.5 RC1 — Privacy, Friends & Background", changes: ["Об’єднано захист і приватність, додано налаштовуваний режим привида та локальний батьківський контроль до 13 років", "Додано статус мережі на аватарі з урахуванням приватності та режиму «Не турбувати»", "@ім’я стало необов’язковим і змінюється не частіше одного разу на 30 днів; пошук працює також за постійним ST-ID", "Перероблено центр друзів: друзі, запити, додавання, групи та чорний список в одному вікні", "Додано скарги на користувачів, дописи й коментарі, правила перед першою публікацією та вхідні адміністратора", "Додано попередження, обмеження й журнал соціальних подій у панелі адміністратора", "Спільні дописи, коментарі, групи й членство підключено до серверної корзини з відновленням і журналом дій", "Додано безкоштовний сервер спільноти Cloudflare Worker з перевіркою прав, лімітами та стабільними ID", "Додано вхід через GitHub і Discord; недоступні платні або незавершені способи приховано", "Додано системний трей, автозапуск, фонові перевірки та окреме тестове вікно другого акаунта", "Додано добровільний Discord Rich Presence без передавання приватних навчальних даних", "Оновлено шпаргалки, досягнення, розклад, картки вчителів/однокласників, кольорову палітру та інші елементи інтерфейсу"] },
      ru: { title: "Studelyx 1.0.5 RC1 — Privacy, Friends & Background", changes: ["Объединены защита и приватность, добавлены настраиваемый режим призрака и локальный родительский контроль до 13 лет", "Добавлен сетевой статус на аватаре с учётом приватности и режима «Не беспокоить»", "@имя стало необязательным и меняется не чаще одного раза в 30 дней; поиск работает также по постоянному ST-ID", "Переработан центр друзей: друзья, запросы, добавление, группы и чёрный список в одном окне", "Добавлены жалобы на пользователей, посты и комментарии, правила перед первой публикацией и входящие администратора", "Добавлены предупреждения, ограничения и журнал социальных событий в панели администратора", "Общие посты, комментарии, группы и членство подключены к серверной корзине с восстановлением и журналом действий", "Добавлен бесплатный сервер сообщества Cloudflare Worker с проверкой прав, лимитами и стабильными ID", "Добавлены вход через GitHub и Discord; недоступные платные или незавершённые способы скрыты", "Добавлены системный трей, автозапуск, фоновые проверки и отдельное тестовое окно второго аккаунта", "Добавлен добровольный Discord Rich Presence без передачи личных учебных данных", "Обновлены шпаргалки, достижения, расписание, карточки учителей/одноклассников, цветовая палитра и другие элементы интерфейса"] },
      en: { title: "Studelyx 1.0.5 RC1 — Privacy, Friends & Background", changes: ["Unified privacy and protection with configurable ghost mode and local parental controls until age 13", "Added privacy-aware presence badges and Do Not Disturb state", "Made @username optional and changeable every 30 days, with permanent ST-ID search", "Rebuilt the friends hub with friends, requests, discovery, groups and blocked users", "Added user/post/comment reports, first-publish rules and an admin inbox", "Added warnings, restrictions and social event auditing for administrators", "Connected shared posts, comments, groups and memberships to recoverable server trash", "Added a free Cloudflare Worker community service with rights checks, limits and stable IDs", "Added GitHub and Discord login while hiding unfinished or paid providers", "Added system tray, startup, background checks and an isolated second-account test window", "Added opt-in Discord Rich Presence without private learning data", "Polished cheat sheets, achievements, schedules, people cards, color controls and other interface areas"] },
    },
  },
  {
    id: "v104", version: "1.0.4_1", code: "29.08a26_1.0.4_1", date: "29.08.2026",
    content: {
      uk: { title: "Studelyx 1.0.4 — Community & Reliability", changes: ["Виправлено калькулятор дат, наукові операції, графіки, системи числення та точність конвертерів", "Виправлено отримання коду входу Microsoft Teams", "Збереження токенів і захисту зроблено стійким до перезапуску", "Додано повні картки вчителів і однокласників із приватністю контактів", "Додано відповіді на коментарі та модерацію публікацій", "Додано вхід через Google, Microsoft, Facebook, відновлення через email і прив’язаний номер телефону", "Додано публічні @username, пошук користувачів, друзів і відкриту навчальну статистику", "Додано призначення адміністраторів за @username та статистику хмарних профілів", "Telegram-бот може публікувати повідомлення у вибраний спільний клас Studelyx", "Посилено правила Firebase для профілів, ролей, коментарів і підтримки", "Виправлено фото звітів, очищення форм, аватари перемикання профілю, переповнення налаштувань і повторювані звуки"] },
      ru: { title: "Studelyx 1.0.4 — Community & Reliability", changes: ["Исправлены калькулятор дат, научные операции, графики, системы счисления и точность конвертеров", "Исправлено получение кода входа Microsoft Teams", "Сохранение токенов и защиты сделано устойчивым к перезапуску", "Добавлены полные карточки учителей и одноклассников с приватностью контактов", "Добавлены ответы на комментарии и модерация публикаций", "Добавлены вход через Google, Microsoft, Facebook, восстановление по email и привязанному номеру телефона", "Добавлены публичные @username, поиск пользователей, друзья и открытая учебная статистика", "Добавлены назначение администраторов по @username и статистика облачных профилей", "Telegram-бот может публиковать сообщения в выбранный общий класс Studelyx", "Усилены правила Firebase для профилей, ролей, комментариев и поддержки", "Исправлены фото отчётов, очистка форм, аватары переключения профиля, переполнение настроек и повторяющиеся звуки"] },
      en: { title: "Studelyx 1.0.4 — Community & Reliability", changes: ["Fixed date, scientific, graphing and programmer calculators and converter precision", "Fixed Microsoft Teams device-code delivery", "Made protected token and lock settings persistent across restarts", "Added detailed teacher and classmate cards with contact privacy", "Added comment replies and content moderation", "Added Google, Microsoft and Facebook sign-in plus email and linked-phone recovery", "Added public @usernames, user search, friends and public learning statistics", "Added admin grants by @username and cloud profile metrics", "Telegram can publish messages into a selected shared Studelyx class", "Hardened Firebase rules for profiles, roles, comments and support", "Fixed report photos, form clearing, profile chooser avatars, settings overflow and looping sounds"] },
    },
  },
  {
    id: "v103", version: "1.0.3", code: "25.08a26_1.0.3C", date: "25.08.2026",
    content: {
      uk: { title: "Studelyx 1.0.3 — Stability & Profiles", changes: ["Завершено ребрендинг Studelyx і оновлено основну іконку", "Додано профілі Google/Firebase, основний профіль і швидке перемикання", "Розширено картки вчителів, однокласників, оцінок та імпорт підручників", "Додано хронологію активності, покращений пошук і відкладення оновлень", "Оновлено PDF.js та інші залежності безпеки", "Виправлено зламане компонування головного екрана після експериментального редактора", "Повне видалення профілю очищає всі локальні дані та повертає до привітання, якщо профілів не залишилося"] },
      ru: { title: "Studelyx 1.0.3 — Stability & Profiles", changes: ["Завершён ребрендинг Studelyx и обновлена основная иконка", "Добавлены профили Google/Firebase, основной профиль и быстрое переключение", "Расширены карточки учителей, одноклассников, оценок и импорт учебников", "Добавлены хронология активности, улучшенный поиск и отсрочка обновлений", "Обновлены PDF.js и другие компоненты безопасности", "Исправлена сломанная компоновка главного экрана после экспериментального редактора", "Полное удаление профиля очищает все локальные данные и возвращает к приветствию, если профилей не осталось"] },
      en: { title: "Studelyx 1.0.3 — Stability & Profiles", changes: ["Completed the Studelyx rebrand and refreshed the primary icon", "Added Google/Firebase profiles, a primary profile and quick switching", "Expanded teachers, classmates, grades and textbook import", "Added activity timeline, improved search and update deferral", "Updated PDF.js and other security dependencies", "Fixed broken Home layouts left by the experimental editor", "Full profile deletion now clears all local data and returns to onboarding when no profiles remain"] },
    },
  },
  {
    id: "v102", version: "1.0.2", code: "19.08a26_1.0.2", date: "19.08.2026",
    content: {
      uk: { title: "Protection & Interface Polish", changes: ["Виправлено збереження захисту з ключами або файлом без обов’язкових контрольних запитань", "Додано застосування змін безпосередньо в єдиному редакторі інтерфейсу", "Категорії бічного меню тепер можна видаляти без втрати пунктів", "Виправлено постійне відображення фото профілю та літери-заповнювача", "Прибрано зайвий блок фону карток у палітрі інтерфейсу", "Додано досягнення для планувальника, щоденника настрою, вчителів, захисту й власної навігації"] },
      ru: { title: "Protection & Interface Polish", changes: ["Исправлено сохранение защиты с ключами или файлом без обязательных контрольных вопросов", "Добавлено применение изменений прямо в едином редакторе интерфейса", "Категории бокового меню теперь можно удалять без потери пунктов", "Исправлено постоянное отображение фото профиля и буквы-заполнителя", "Убран лишний блок фона карточек в палитре интерфейса", "Добавлены достижения для планировщика, дневника настроения, учителей, защиты и своей навигации"] },
      en: { title: "Protection & Interface Polish", changes: ["Fixed lock setup with recovery keys or a file without mandatory security questions", "Added applying changes directly inside the unified interface editor", "Sidebar categories can now be deleted without losing navigation items", "Fixed persistent profile photo and initial fallback rendering", "Removed the redundant card-background block from the interface palette", "Added achievements for planning, mood tracking, teachers, security and custom navigation"] },
    },
  },
  {
    id: "v101", version: "1.0.1", code: "17.08a26_1.0.1", date: "17.08.2026",
    content: {
      uk: { title: "Windows Welcome Input Hotfix", changes: ["Виправлено введення імені та літери класу на екрані першого запуску", "Після запуску й оновлення Windows-вікно тепер гарантовано отримує фокус клавіатури", "Поля профілю автоматично повертають фокус після анімації переходу", "Декоративні шари більше не можуть перекривати елементи введення", "Екран налаштування профілю можна прокручувати на невеликих дисплеях"] },
      ru: { title: "Windows Welcome Input Hotfix", changes: ["Исправлен ввод имени и буквы класса на экране первого запуска", "После запуска и обновления Windows-окно теперь гарантированно получает фокус клавиатуры", "Поля профиля автоматически возвращают фокус после анимации перехода", "Декоративные слои больше не могут перекрывать элементы ввода", "Экран настройки профиля можно прокручивать на небольших дисплеях"] },
      en: { title: "Windows Welcome Input Hotfix", changes: ["Fixed name and class-letter input during first-run setup", "The Windows window now reliably receives keyboard focus after launch and update", "Profile fields restore focus after the transition animation", "Decorative layers can no longer cover form controls", "The profile setup screen can scroll on smaller displays"] },
    },
  },
  {
    id: "v100", version: "1.0.0", code: "17.08a26_1.0.0", date: "17.08.2026",
    content: {
      uk: { title: "Smart Answers & Creator Tools", changes: ["Додано багатофункціональний калькулятор зі звичайним і докладним режимами", "Калькулятор підтримує клавіатуру й NumPad, прибрано початковий приклад і розтягнуту кнопку дорівнює", "Відновлено вбудований журнал оновлень з усіма версіями та окремим вікном подробиць", "Міні-адмінка публікує спільні новини через Firebase", "Новини класу та новини застосунку розділено на вкладки", "Редактор головного екрана тимчасово позначено як функцію в розробці", "Додано змінювану форму та розмір області кадрування аватара", "Пошук GIF переведено на офіційний GIPHY Web SDK", "Додано вибір іконки Studelyx: Classic, Cloud, Pixel і Light", "Виправлено застосування заокруглення до карток і елементів керування"] },
      ru: { title: "Smart Answers & Creator Tools", changes: ["Добавлен многофункциональный калькулятор с обычным и подробным режимами", "Калькулятор поддерживает клавиатуру и NumPad, убраны начальный пример и растянутая кнопка равно", "Восстановлен встроенный журнал обновлений со всеми версиями и отдельным окном подробностей", "Мини-админка публикует общие новости через Firebase", "Новости класса и новости приложения разделены на вкладки", "Редактор главного экрана временно отмечен как функция в разработке", "Добавлены изменяемая форма и размер области кадрирования аватара", "Поиск GIF переведён на официальный GIPHY Web SDK", "Добавлен выбор иконки Studelyx: Classic, Cloud, Pixel и Light", "Исправлено применение закругления к карточкам и элементам управления"] },
      en: { title: "Smart Answers & Creator Tools", changes: ["Added a multifunction calculator with normal and detailed modes", "Added keyboard and NumPad control and removed the initial example and stretched equals key", "Restored the built-in release journal with every version and a dedicated details window", "The mini admin now publishes shared news through Firebase", "Class news and app news now have separate tabs", "The Home editor is temporarily marked as in development", "Added resizable square and circular avatar crop areas", "Moved GIF search to the official GIPHY Web SDK", "Added Classic, Cloud, Pixel and Light Studelyx icons", "Fixed corner-radius application across cards and controls"] },
    },
  },
  {
    id: "v096", version: "0.9.6", code: "17.08a26_0.9.6", date: "17.08.2026",
    content: {
      uk: { title: "Compact Home & Profile Safety", changes: ["Серію перенесено в компактний вогник у правому верхньому куті з тижневою панеллю", "Додано конструктор головного екрана: порядок, розмір і приховування дати, часу, погоди та серії", "Ущільнено палітру кольорів і список мов", "Оновлено студію аватара без темної круглої маски", "Додано завантаження власних GIF, нещодавні аватари та пошук GIPHY", "Після трьох неправильних ключів вмикається тимчасове блокування з таймером", "Повторні блокування стають довшими, а правильний ключ скидає лічильник"] },
      ru: { title: "Compact Home & Profile Safety", changes: ["Серия перенесена в компактный огонёк в правом верхнем углу с недельной панелью", "Добавлен конструктор главного экрана: порядок, размер и скрытие даты, времени, погоды и серии", "Уплотнены палитра цветов и список языков", "Обновлена студия аватара без дешёвой тёмной круглой маски", "Добавлены загрузка своих GIF, недавние аватары и поиск GIPHY", "После трёх неправильных ключей включается временная блокировка с таймером", "Повторные блокировки становятся длиннее, а правильный ключ сбрасывает счётчик"] },
      en: { title: "Compact Home & Profile Safety", changes: ["Moved streaks into a compact top-right fire menu with a weekly panel", "Added a Home builder for ordering, resizing and hiding date, time, weather and streak widgets", "Made the color palette and language list denser", "Redesigned the avatar studio without the dark circular mask", "Added local GIF upload, recent avatars and GIPHY search", "Three wrong keys now trigger a timed lockout", "Repeated lockouts grow longer and a correct key resets the counter"] },
    },
  },
  {
    id: "v095", version: "0.9.5", code: "17.08a26_0.9.5", date: "17.08.2026",
    content: {
      uk: { title: "Streaks & Academic Polish", changes: ["Літні канікули тепер повністю приховують семестр, а майстер нового року автоматично з’являється після їх завершення", "Ущільнено картки навчального року, подій, вигляду та оновлень", "Персоналізація тепер завжди відкрита в налаштуваннях без зайвої кнопки", "Виправлено прапори мов, незалежні зразки шрифтів, курсивне й нахилене накреслення", "Додано анімовану перевірку оновлень і різні кольори станів", "Додано поточні дату й час на головну", "Додано серію відвідувань із тижнем, анімацією, трьома заморозками та нагородами", "Додано досягнення серії від 3 до 1000 днів і відображення серії у профілі"] },
      ru: { title: "Streaks & Academic Polish", changes: ["Летние каникулы теперь полностью скрывают семестр, а мастер нового года автоматически появляется после их окончания", "Уплотнены карточки учебного года, событий, внешнего вида и обновлений", "Персонализация теперь всегда открыта в настройках без лишней кнопки", "Исправлены флаги языков, независимые примеры шрифтов, курсивное и наклонное начертания", "Добавлена анимированная проверка обновлений и разные цвета состояний", "Добавлены текущие дата и время на главную", "Добавлена серия посещений с неделей, анимацией, тремя заморозками и наградами", "Добавлены достижения серии от 3 до 1000 дней и отображение серии в профиле"] },
      en: { title: "Streaks & Academic Polish", changes: ["Summer vacation now hides semester status and the new-year wizard appears automatically after it ends", "Made academic, event, appearance and update cards denser", "Personalization is now always visible without an extra launcher button", "Fixed language flags, isolated font previews, italic and oblique variants", "Added animated update checks with distinct status colors", "Added live date and time to Home", "Added weekly visit streaks, animations, three freezes and freeze rewards", "Added streak achievements from 3 to 1,000 days and profile streak status"] },
    },
  },
  {
    id: "v090", version: "0.9.0", code: "17.08a26_0.9.0", date: "17.08.2026",
    content: {
      uk: { title: "Academic Year Update", changes: ["Додано події з датою початку й завершення та живими лічильниками", "Studelyx автоматично визначає перший і другий семестр", "Додано святкову анімацію початку другого семестру", "На головній показується поточний семестр і відлік до найближчих канікул", "Додано анімований майстер переходу до наступного класу", "Під час переходу можна окремо залишити або очистити підручники, ГДЗ, матеріали, завдання та розклад", "Події навчального року додано до резервних копій і синхронізації"] },
      ru: { title: "Academic Year Update", changes: ["Добавлены события с датой начала и окончания и живыми счётчиками", "Studelyx автоматически определяет первый и второй семестр", "Добавлена праздничная анимация начала второго семестра", "На главной показываются текущий семестр и отсчёт до ближайших каникул", "Добавлен анимированный мастер перехода в следующий класс", "При переходе можно отдельно оставить или очистить учебники, ГДЗ, материалы, задания и расписание", "События учебного года добавлены в резервные копии и синхронизацию"] },
      en: { title: "Academic Year Update", changes: ["Added ranged events with live start, elapsed and remaining-day counters", "Studelyx now detects the first and second semester automatically", "Added a celebration when the second semester starts", "Home now shows the current semester and the countdown to the next vacation", "Added an animated next-grade setup wizard", "Books, answer sources, materials, homework and schedule can be kept or cleared separately", "Academic events are included in backups and synchronization"] },
    },
  },
  {
    id: "v085", version: "0.8.5", code: "17.08a26_0.8.5", date: "17.08.2026",
    content: {
      uk: { title: "Windows Gray Screen Hotfix", changes: ["Виправлено сірий екран після оновлення поверх попередньої версії", "PWA Service Worker більше не додається до Windows-збірки", "Під час першого запуску очищається лише застаріла реєстрація Service Worker без втрати профілю, підручників і розкладу", "Якщо інтерфейс не запуститься, Studelyx покаже аварійний екран замість порожнього вікна", "До журналу запуску додано помилки preload та інтерфейсу"] },
      ru: { title: "Windows Gray Screen Hotfix", changes: ["Исправлен серый экран после обновления поверх предыдущей версии", "PWA Service Worker больше не добавляется в Windows-сборку", "При первом запуске очищается только устаревшая регистрация Service Worker без потери профиля, учебников и расписания", "Если интерфейс не запустится, Studelyx покажет аварийный экран вместо пустого окна", "В журнал запуска добавлены ошибки preload и интерфейса"] },
      en: { title: "Windows Gray Screen Hotfix", changes: ["Fixed the gray screen after updating an existing Windows installation", "The PWA Service Worker is no longer included in Windows builds", "The first launch removes only the stale Service Worker registration without touching profiles, books or schedules", "Studelyx now shows a recovery screen instead of an endless empty window", "Startup logs now include preload and renderer errors"] },
    },
  },
  {
    id: "v084", version: "0.8.4", code: "17.08a26_0.8.4", date: "17.08.2026",
    content: {
      uk: { title: "Unified Personalization", changes: ["Прибрано спливний мініпрофіль — картка користувача одразу відкриває налаштування профілю", "Вік, медаль рангу та прогрес досягнень перенесено до компактної картки профілю без порожніх колонок", "Колір, градієнт, вбудовані та власні шрифти зібрано в одному меню персоналізації", "Окремий рядок акцентного кольору замінено компактною кнопкою персоналізації", "Додано звичайне, жирне, курсивне та нахилене накреслення шрифту", "До меню додано вкладку екрана з темою, розміром тексту та масштабом інтерфейсу", "Підготовлено ручну перевірку, завантаження та встановлення оновлень із прогресом"] },
      ru: { title: "Unified Personalization", changes: ["Удалён всплывающий мини-профиль — карточка пользователя сразу открывает настройки профиля", "Возраст, медаль ранга и прогресс достижений перенесены в компактную карточку профиля без пустых колонок", "Цвет, градиент, встроенные и свои шрифты собраны в одном меню персонализации", "Отдельная строка акцентного цвета заменена компактной кнопкой персонализации", "Добавлены обычное, жирное, курсивное и наклонное начертания шрифта", "В меню добавлена вкладка экрана с темой, размером текста и масштабом интерфейса", "Подготовлена ручная проверка, загрузка и установка обновлений с прогрессом"] },
      en: { title: "Unified Personalization", changes: ["Removed the mini-profile popover; the user card now opens Profile settings directly", "Moved age, rank medal and achievement progress into a compact Profile card without empty columns", "Combined color, gradient, built-in fonts and custom fonts into one personalization menu", "Replaced the separate accent-color row with one compact personalization button", "Added regular, bold, italic and oblique font variants", "Added a Display tab with theme, text size and interface scale", "Prepared manual update checks, downloads, progress and confirmed installation"] },
    },
  },
  {
    id: "v083", version: "0.8.3", code: "17.08a26_0.8.3", date: "17.08.2026",
    content: {
      uk: { title: "Stability & Recovery Patch", changes: ["Виправлено причини сірого вікна під час запуску та додано зрозумілий аварійний екран", "Додано локальний журнал помилок запуску без видалення даних", "Відновлено стабільну адресу локального сховища та пошук попередніх даних IndexedDB", "Повторний запуск підіймає вже відкрите вікно Studelyx замість створення другого", "Повністю відновлено історію оновлень від перших етапів розробки", "Ущільнено профіль, мініпрофіль і екран першого запуску", "Керування даними перенесено до розділу «Про застосунок»", "Додано святкування дня народження, конфеті й повідомлення собі в майбутнє на головній", "Додано ручну перевірку оновлень з описом змін і прогресом встановлення", "Розширено персоналізацію: картки шрифтів Aa, власні шрифти, швидкі та нещодавні кольори, масштаб інтерфейсу"] },
      ru: { title: "Stability & Recovery Patch", changes: ["Исправлены причины серого окна при запуске и добавлен понятный аварийный экран", "Добавлен локальный журнал ошибок запуска без удаления данных", "Восстановлены стабильный адрес локального хранилища и поиск прежних данных IndexedDB", "Повторный запуск поднимает уже открытое окно Studelyx вместо создания второго", "Полностью восстановлена история обновлений от первых этапов разработки", "Уплотнены профиль, мини-профиль и экран первого запуска", "Управление данными перенесено в раздел «О приложении»", "Добавлены празднование дня рождения, конфетти и сообщение себе в будущее на главной", "Добавлена ручная проверка обновлений с описанием изменений и прогрессом установки", "Расширена персонализация: карточки шрифтов Aa, свои шрифты, быстрые и недавние цвета, масштаб интерфейса"] },
      en: { title: "Stability & Recovery Patch", changes: ["Fixed gray-window startup causes and added a readable recovery screen", "Added a local startup log without deleting user data", "Restored a stable local-storage origin and legacy IndexedDB recovery", "A second launch now focuses the existing Studelyx window", "Restored the complete update history from the earliest development stages", "Made profile, mini profile and first-run screens more compact", "Moved data management into About", "Added birthday celebration, confetti and a future-self message on Home", "Added manual update checks with release notes and installation progress", "Expanded personalization with Aa font cards, custom fonts, quick and recent colors, and interface scaling"] },
    },
  },
  {
    id: "v082", version: "0.8.2", code: "0.8.2-alpha", date: "08.2026",
    content: {
      uk: { title: "Profile & Personalization Patch", changes: ["Додано дату народження та обчислення віку в мініпрофілі", "Додано GIF-аватари з файлу або прямого посилання", "Додано вбудовані шрифти Roboto, Inter, Montserrat і Comic Sans MS", "Зроблено компактнішим мініпрофіль та виправлено його верстку", "Додано основу автоматичного календаря канікул і захист переходу до наступного класу"] },
      ru: { title: "Profile & Personalization Patch", changes: ["Добавлены дата рождения и расчёт возраста в мини-профиле", "Добавлены GIF-аватары из файла или по прямой ссылке", "Добавлены встроенные шрифты Roboto, Inter, Montserrat и Comic Sans MS", "Мини-профиль стал компактнее, исправлена его вёрстка", "Добавлена основа автоматического календаря каникул и защита перехода в следующий класс"] },
      en: { title: "Profile & Personalization Patch", changes: ["Added birth date and calculated age in the mini profile", "Added GIF avatars from files and direct links", "Added Roboto, Inter, Montserrat and Comic Sans MS", "Made the mini profile compact and fixed its layout", "Added the foundation for automatic vacations and safe grade promotion"] },
    },
  },
  {
    id: "v081", version: "0.8.1", code: "0.8.1-alpha", date: "08.2026",
    content: {
      uk: { title: "Library & School Tools", changes: ["Додано редагування, створення та видалення предметів і підручників", "Виправлено визначення предметів під час імпорту ZIP-архівів", "ГДЗ фільтруються за класом і доступними предметами", "Покращено обрізання, масштаб і позиціонування аватарів", "Додано медалі за тривалість користування Studelyx"] },
      ru: { title: "Library & School Tools", changes: ["Добавлены редактирование, создание и удаление предметов и учебников", "Исправлено определение предметов при импорте ZIP-архивов", "ГДЗ фильтруются по классу и доступным предметам", "Улучшены обрезка, масштаб и позиционирование аватаров", "Добавлены медали за продолжительность использования Studelyx"] },
      en: { title: "Library & School Tools", changes: ["Added editing, creation and deletion of subjects and textbooks", "Fixed subject detection for ZIP imports", "Filtered answer sources by grade and available subjects", "Improved avatar crop, zoom and positioning", "Added medals based on time spent with Studelyx"] },
    },
  },
  {
    id: "v080", version: "0.8.0", code: "0.8.0-alpha", date: "08.2026",
    content: {
      uk: { title: "Customization Update", changes: ["Перебудовано налаштування на компактні тематичні розділи з пошуком", "Додано власний акцентний колір, градієнт, шрифт із файлу та розмір тексту", "Додано перетягування пунктів бічного меню та окрему кнопку збереження", "Додано українську, російську, англійську, німецьку та іспанську мови", "Покращено екран привітання, системну тему, анімації й мініпрофіль", "Додано захист PIN-кодом, паролем або рисунком із контрольними запитаннями"] },
      ru: { title: "Customization Update", changes: ["Настройки перестроены в компактные тематические разделы с поиском", "Добавлены собственный акцентный цвет, градиент, шрифт из файла и размер текста", "Добавлены перетаскивание пунктов бокового меню и отдельная кнопка сохранения", "Добавлены украинский, русский, английский, немецкий и испанский языки", "Улучшены экран приветствия, системная тема, анимации и мини-профиль", "Добавлена защита PIN-кодом, паролем или рисунком с контрольными вопросами"] },
      en: { title: "Customization Update", changes: ["Rebuilt settings as compact searchable categories", "Added custom accent colors, gradients, file-based fonts and text sizes", "Added drag-and-drop sidebar ordering with explicit saving", "Added Ukrainian, Russian, English, German and Spanish", "Improved onboarding, system theme, animations and mini profile", "Added PIN, password or pattern protection with recovery questions"] },
    },
  },
  {
    id: "v072", version: "0.7.2", code: "04.08a26_0.7.2", date: "04.08.2026",
    content: {
      uk: { title: "UX & Stability Patch", changes: ["Додано інсталятор Windows в один клік зі збереженням даних користувача", "Додано архівування, відновлення та видалення домашніх завдань", "Покращено читач підручників і компактну панель закладок", "Додано першу картку перевірки оновлень у розділі про застосунок"] },
      ru: { title: "UX & Stability Patch", changes: ["Добавлен установщик Windows в один клик с сохранением пользовательских данных", "Добавлены архивирование, восстановление и удаление домашних заданий", "Улучшены читалка учебников и компактная панель закладок", "Добавлена первая карточка проверки обновлений в разделе о приложении"] },
      en: { title: "UX & Stability Patch", changes: ["Added a one-click Windows installer that preserves user data", "Added homework archiving, restoration and deletion", "Improved the textbook reader and compact bookmarks panel", "Added the first update-check card to About"] },
    },
  },
  {
    id: "v071", version: "0.7.1", code: "04.08a26_0.7.1", date: "04.08.2026",
    content: {
      uk: { title: "Persistence Fix", changes: ["Виправлено скидання профілю після перезапуску", "Прибрано передчасний вихід під час ініціалізації бази або PIN-блокування", "Зафіксовано локальний origin для стабільної роботи IndexedDB", "Додано захист від дублювання вікон у вебрежимі та Electron"] },
      ru: { title: "Persistence Fix", changes: ["Исправлен сброс профиля после перезапуска", "Убран преждевременный выход во время инициализации базы или PIN-блокировки", "Зафиксирован локальный origin для стабильной работы IndexedDB", "Добавлена защита от дублирования окон в веб-режиме и Electron"] },
      en: { title: "Persistence Fix", changes: ["Fixed profile reset after restart", "Removed premature logout during database or PIN initialization", "Pinned a stable local origin for IndexedDB", "Added duplicate-window protection for web and Electron"] },
    },
  },
  {
    id: "v070", version: "0.7.0", code: "04.08a26_0.7.0", date: "04.08.2026",
    content: {
      uk: { title: "Achievements Update", changes: ["Додано досягнення з рівнями: легке, звичайне, складне, легендарне та неможливе", "Додано прогрес, сортування й звукові сигнали отримання нагород", "В Обраному з’явилось групування збережених закладок за підручниками", "До домашніх завдань можна прикріплювати фото, PDF, документи та архіви", "Додано основу підключення Microsoft Teams; повна шкільна інтеграція залишилась прототипом"] },
      ru: { title: "Achievements Update", changes: ["Добавлены достижения с уровнями: лёгкое, обычное, сложное, легендарное и невозможное", "Добавлены прогресс, сортировка и звуковые сигналы получения наград", "В Избранном появилось группирование сохранённых закладок по учебникам", "К домашним заданиям можно прикреплять фото, PDF, документы и архивы", "Добавлена основа подключения Microsoft Teams; полная школьная интеграция осталась прототипом"] },
      en: { title: "Achievements Update", changes: ["Added easy, normal, hard, legendary and impossible achievements", "Added progress, sorting and achievement sounds", "Grouped saved bookmarks by textbook in Favorites", "Added photos, PDFs, documents and archives to homework", "Added the Microsoft Teams connection foundation; full school integration remained a prototype"] },
    },
  },
  {
    id: "v060", version: "0.6.0", code: "03.08a26_V6", date: "03.08.2026",
    content: {
      uk: { title: "Settings & Desktop Polish", changes: ["Налаштування зібрано в єдине компактне меню з категоріями", "Додано акцентні кольори, градієнти, власні шрифти та порядок бічного меню", "Історію, завантаження й налаштування перенесено до компактної системної панелі", "Додано екран блокування, таймер автоблокування та відновлення через три запитання", "Виправлено розтягнуті поля, переповнення карток і зайві проміжки"] },
      ru: { title: "Settings & Desktop Polish", changes: ["Настройки собраны в единое компактное меню с категориями", "Добавлены акцентные цвета, градиенты, собственные шрифты и порядок бокового меню", "История, загрузки и настройки перенесены в компактную системную панель", "Добавлены экран блокировки, таймер автоблокировки и восстановление через три вопроса", "Исправлены растянутые поля, переполнение карточек и лишние пустые места"] },
      en: { title: "Settings & Desktop Polish", changes: ["Unified settings into compact categories", "Added accent colors, gradients, custom fonts and sidebar ordering", "Moved History, Downloads and Settings to a compact system panel", "Added auto-lock timing and three recovery questions", "Fixed stretched controls, card overflow and excess empty space"] },
    },
  },
  {
    id: "v050", version: "0.5.0", code: "legacy-stage-5", date: "03.08.2026",
    content: {
      uk: { title: "Workshop & Downloads", changes: ["Додано майстерню підручників із кількома інтернет-каталогами", "Додано вбудований браузер із навігацією та безпечним режимом перегляду", "Завантажені PDF з’являються в менеджері завантажень і можуть бути додані до Підручників", "Покращено розпізнавання прямих PDF-посилань на сайтах підручників", "Застосунок перейменовано на Studelyx та оновлено логотип Windows і Android"] },
      ru: { title: "Workshop & Downloads", changes: ["Добавлена мастерская учебников с несколькими интернет-каталогами", "Добавлен встроенный браузер с навигацией и безопасным режимом просмотра", "Загруженные PDF появляются в менеджере загрузок и могут быть добавлены в Учебники", "Улучшено распознавание прямых PDF-ссылок на сайтах учебников", "Приложение переименовано в Studelyx, обновлены логотипы Windows и Android"] },
      en: { title: "Workshop & Downloads", changes: ["Added a textbook workshop with multiple web catalogs", "Added an embedded browser with navigation and safe viewing", "Downloaded PDFs appear in Downloads and can be added to Textbooks", "Improved direct PDF-link recognition on textbook sites", "Renamed the app to Studelyx and refreshed Windows and Android branding"] },
    },
  },
  {
    id: "v040", version: "0.4.0", code: "legacy-stage-4", date: "07–08.2026",
    content: {
      uk: { title: "Organization & Connections", changes: ["Розклад отримав дві зміни, окремі дзвінки, редаговані перерви та підгрупи", "Додано домашні завдання з фото й локальними вкладеннями", "Додано новини, сповіщення про уроки та основу Telegram-бота; читання шкільної групи залишилось експериментальним", "Додано Google/Firebase-профіль і основу синхронізації між ПК та телефоном", "Створено перші Android-збірки та адаптивний мобільний інтерфейс"] },
      ru: { title: "Organization & Connections", changes: ["Расписание получило две смены, отдельные звонки, редактируемые перемены и подгруппы", "Добавлены домашние задания с фотографиями и локальными вложениями", "Добавлены новости, уведомления об уроках и основа Telegram-бота; чтение школьной группы осталось экспериментальным", "Добавлены Google/Firebase-профиль и основа синхронизации между ПК и телефоном", "Созданы первые Android-сборки и адаптивный мобильный интерфейс"] },
      en: { title: "Organization & Connections", changes: ["Added two shifts, separate bells, editable breaks and subgroups", "Added homework photos and local attachments", "Added news, lesson notifications and a Telegram-bot foundation; school-group reading remained experimental", "Added Google/Firebase profile and cross-device sync foundations", "Created the first Android builds and responsive mobile UI"] },
    },
  },
  {
    id: "v030", version: "0.3.0", code: "legacy-stage-3", date: "07.2026",
    content: {
      uk: { title: "Textbook Reader", changes: ["Вбудований переглядач переведено на PDF.js для локальних і завантажених книжок", "Додано одну сторінку та двосторінковий книжковий режим", "Додано масштаб, повний екран, перехід за номером сторінки й анімацію перегортання", "Додано нотатки, жовті закладки, Обране та покращене виділення тексту", "Обкладинки створюються з PDF; виправлялись пропорції нестандартних підручників"] },
      ru: { title: "Textbook Reader", changes: ["Встроенный просмотрщик переведён на PDF.js для локальных и загруженных книг", "Добавлены одностраничный и двухстраничный книжный режимы", "Добавлены масштаб, полный экран, переход по номеру страницы и анимация перелистывания", "Добавлены заметки, жёлтые закладки, Избранное и улучшенное выделение текста", "Обложки создаются из PDF; исправлялись пропорции нестандартных учебников"] },
      en: { title: "Textbook Reader", changes: ["Moved the built-in reader to PDF.js for local and downloaded books", "Added single-page and two-page book modes", "Added zoom, fullscreen, page navigation and page-turn animation", "Added notes, yellow bookmarks, Favorites and improved text selection", "Generated covers from PDFs and improved unusual book proportions"] },
    },
  },
  {
    id: "v020", version: "0.2.0", code: "legacy-stage-2", date: "07.2026",
    content: {
      uk: { title: "Library & Answer Sources", changes: ["Додано бібліотеку PDF-підручників з обкладинками, предметами й авторами", "Додано імпорт власного PDF, ZIP і RAR-архівів", "За замовчуванням додано GDZ Online, Вшколе, Школа.in.ua та Моя школа з можливістю вибору джерела", "Додано всі шкільні предмети з фільтрацією за класом", "Виправлено помилкові позначки про відсутні підручники"] },
      ru: { title: "Library & Answer Sources", changes: ["Добавлена библиотека PDF-учебников с обложками, предметами и авторами", "Добавлен импорт собственных PDF, ZIP и RAR-архивов", "По умолчанию добавлены GDZ Online, Вшколе, Школа.in.ua и Моя школа с выбором источника", "Добавлены все школьные предметы с фильтрацией по классу", "Исправлены ошибочные отметки об отсутствии учебников"] },
      en: { title: "Library & Answer Sources", changes: ["Added a PDF textbook library with covers, subjects and authors", "Added personal PDF, ZIP and RAR imports", "Added selectable default answer sources", "Added school subjects filtered by grade", "Fixed incorrect missing-textbook indicators"] },
    },
  },
  {
    id: "v010", version: "0.1.0", code: "legacy-stage-1", date: "07.2026",
    content: {
      uk: { title: "Studelyx Foundation", changes: ["Створено локальний навчальний застосунок для Windows", "Додано екран привітання з ім’ям, класом і темою", "Додано Головну, Предмети, Підручники, ГДЗ, Розклад і Домашні завдання", "Додано українську та російську мови й темне/світле оформлення", "Профіль, розклад, книжки й нотатки зберігаються локально на пристрої"] },
      ru: { title: "Studelyx Foundation", changes: ["Создано локальное учебное приложение для Windows", "Добавлен экран приветствия с именем, классом и темой", "Добавлены Главная, Предметы, Учебники, ГДЗ, Расписание и Домашние задания", "Добавлены украинский и русский языки, тёмное и светлое оформление", "Профиль, расписание, книги и заметки сохраняются локально на устройстве"] },
      en: { title: "Studelyx Foundation", changes: ["Created the local Windows learning app", "Added onboarding with name, grade and theme", "Added Home, Subjects, Textbooks, Answers, Schedule and Homework", "Added Ukrainian and Russian plus light and dark themes", "Stored profile, schedule, books and notes locally on the device"] },
    },
  },
];


export const upcoming={
  "uk": [
    "Новий вигляд адмінпанелі, пошук і робота зі зверненнями.",
    "Візуалізації фокусу, виправлення стратегії й таймера.",
    "Швидке додавання канікул і подій з обраної дати.",
    "Окремий пошук відповідей і форма підтримки, підказки підключень та зручніші повзунки.",
    "Попередній перегляд виділення в Lens і оновлені звуки дій та досягнень.",
    "Об’ємна книга на сайті та посилання на підтримку розробника."
  ],
  "ru": [
    "Обновлённая панель администратора, поиск и работа с обращениями.",
    "Новые виды прогресса в фокусе, исправления стратегии и таймера.",
    "Быстрое добавление каникул и событий с выбранной даты.",
    "Отдельный поиск ответов и форма поддержки, подсказки подключений и удобные ползунки.",
    "Предпросмотр выделения в Lens и новые звуки действий и достижений.",
    "Объёмная книга на сайте и ссылка для поддержки разработчика."
  ],
  "en": [
    "Redesigned admin dashboard, search and support inbox.",
    "New focus views, strategy and timer fixes.",
    "Quick creation of vacations and events on a selected date.",
    "Separate FAQ and support views, connection hints and updated sliders.",
    "Lens selection preview and updated action and achievement sounds.",
    "An interactive 3D book on the website and a developer support link."
  ]
}
