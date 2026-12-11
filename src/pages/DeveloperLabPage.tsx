import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  Cloud,
  CloudOff,
  Download,
  GraduationCap,
  Info,
  LoaderCircle,
  Megaphone,
  Newspaper,
  PartyPopper,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  UsersRound,
  Volume2,
  WifiOff,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { TraySandbox } from "../components/DesktopBackgroundCard";
import { NotificationTestBench } from "../components/NotificationTestBench";
import { INTERFACE_SOUND_PREVIEWS } from "../services/interfaceSounds";
import { PageHeader } from "../components/PageHeader";
import { useTranslation } from "../i18n";
import { checkFirebaseConnection, type FirebaseConnectionReport } from "../services/firebase";

type PreviewId = "update" | "news" | "notification" | "birthday" | "vacation" | "semester" | "offline" | "empty";
type UpdateStage = "available" | "downloading" | "downloaded" | "error";

const previewIcons: Record<PreviewId, typeof Rocket> = {
  update: Rocket,
  news: Newspaper,
  notification: Bell,
  birthday: PartyPopper,
  vacation: Sparkles,
  semester: GraduationCap,
  offline: WifiOff,
  empty: CloudOff,
};

export function DeveloperLabPage({ embedded = false }: { embedded?: boolean }) {
  const { language } = useTranslation();
  const ru = language === "ru";
  const [preview, setPreview] = useState<PreviewId | null>(null);
  const [updateStage, setUpdateStage] = useState<UpdateStage>("available");
  const [firebaseReport, setFirebaseReport] = useState<FirebaseConnectionReport>();
  const [firebaseBusy, setFirebaseBusy] = useState(false);
  const [desktopTestBusy, setDesktopTestBusy] = useState(false);
  const [desktopTestMessage, setDesktopTestMessage] = useState("");

  const cards = useMemo(() => [
    { id: "update" as const, title: ru ? "Окно обновления" : "Вікно оновлення", detail: ru ? "Доступно, загрузка, готово и ошибка" : "Доступно, завантаження, готово й помилка" },
    { id: "news" as const, title: ru ? "Новости и объявления" : "Новини й оголошення", detail: ru ? "Карточка новости приложения" : "Картка новини застосунку" },
    { id: "notification" as const, title: ru ? "Плашка уведомления" : "Плашка сповіщення", detail: ru ? "Урок, задание, новость и система" : "Урок, завдання, новина й система" },
    { id: "birthday" as const, title: ru ? "День рождения" : "День народження", detail: ru ? "Праздничное окно" : "Святкове вікно" },
    { id: "vacation" as const, title: ru ? "Начало каникул" : "Початок канікул", detail: ru ? "Продолжительность и оставшиеся дни" : "Тривалість і дні, що залишилися" },
    { id: "semester" as const, title: ru ? "Новый семестр" : "Новий семестр", detail: ru ? "Переход во второй семестр" : "Перехід до другого семестру" },
    { id: "offline" as const, title: ru ? "Нет подключения" : "Немає підключення", detail: ru ? "Состояние сети и повтор" : "Стан мережі й повтор" },
    { id: "empty" as const, title: ru ? "Пустой раздел" : "Порожній розділ", detail: ru ? "Проверка пустого состояния" : "Перевірка порожнього стану" },
  ], [ru]);

  const runFirebaseCheck = async () => {
    setFirebaseBusy(true);
    try { setFirebaseReport(await checkFirebaseConnection()); }
    finally { setFirebaseBusy(false); }
  };

  const openSecondAccount = async () => {
    setDesktopTestBusy(true);
    setDesktopTestMessage("");
    try {
      const api = window.studyFlowDesktop?.developer;
      if (!api) throw new Error(ru ? "Доступно только в Windows-приложении" : "Доступно лише у Windows-застосунку");
      await api.openTestAccount();
      setDesktopTestMessage(ru ? "Открыто отдельное окно. Его вход и локальные данные изолированы." : "Відкрито окреме вікно. Його вхід і локальні дані ізольовані.");
    } catch (reason) { setDesktopTestMessage(reason instanceof Error ? reason.message : String(reason)); }
    finally { setDesktopTestBusy(false); }
  };

  return <div className={`developer-lab-page${embedded ? " embedded" : ""}`}>
    {!embedded && <PageHeader eyebrow="Developer Tools" title={ru ? "Окно отладки" : "Вікно налагодження"} subtitle={ru ? "Проверяй редкие окна и состояния без изменения личных данных" : "Перевіряй рідкісні вікна й стани без зміни особистих даних"} />}

    <section className="developer-lab-intro card">
      <span><TerminalSquare size={22} /></span>
      <div><strong>{ru ? "Безопасная песочница интерфейса" : "Безпечна пісочниця інтерфейсу"}</strong><p>{ru ? "Предпросмотр ничего не публикует и не отмечает события просмотренными." : "Попередній перегляд нічого не публікує й не позначає події переглянутими."}</p></div>
      <code>UI LAB · 0.1</code>
    </section>

    <section className="developer-preview-grid">
      <TraySandbox language={language} />
      {cards.map((item) => { const Icon = previewIcons[item.id]; return <button type="button" className="developer-preview-card card" onClick={() => { if (item.id === "update") setUpdateStage("available"); setPreview(item.id); }} key={item.id}><span><Icon size={20} /></span><div><strong>{item.title}</strong><small>{item.detail}</small></div><Check size={15} /></button>; })}
    </section>

    <section className="developer-desktop-test card">
      <span><UsersRound size={21} /></span>
      <div><h2>{ru ? "Два аккаунта одновременно" : "Два акаунти одночасно"}</h2><p>{ru ? "Открой второе изолированное окно и проверь запросы в друзья, профили, жалобы и блокировки между двумя реальными тестовыми аккаунтами." : "Відкрий друге ізольоване вікно й перевір запити в друзі, профілі, скарги та блокування між двома реальними тестовими акаунтами."}</p>{desktopTestMessage && <small>{desktopTestMessage}</small>}</div>
      <button type="button" className="primary-button" disabled={desktopTestBusy || !window.studyFlowDesktop?.developer} onClick={() => void openSecondAccount()}><UsersRound size={16} />{desktopTestBusy ? (ru ? "Открываю…" : "Відкриваю…") : (ru ? "Открыть второй аккаунт" : "Відкрити другий акаунт")}</button>
    </section>

    <section className="developer-sound-library card">
      <header><span><Volume2 size={21} /></span><div><h2>{ru ? "Звуки интерфейса" : "Звуки інтерфейсу"}</h2><p>{ru ? "Прослушивание всех звуков, которые использует Studelyx" : "Прослуховування всіх звуків, які використовує Studelyx"}</p></div></header>
      <div>{INTERFACE_SOUND_PREVIEWS.map((item) => <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("studelyx:sound", { detail: { tone: item.tone, force: true } }))} key={item.tone}><Volume2 size={15} /><span>{ru ? item.ru : item.uk}</span><small>{item.tone}</small></button>)}</div>
    </section>

    <section className="developer-firebase card">
      <header><span><Cloud size={21} /></span><div><h2>Firebase</h2><p>{ru ? "Авторизация, синхронизация и общие новости приложения" : "Авторизація, синхронізація та спільні новини застосунку"}</p></div><button type="button" className="secondary-button" disabled={firebaseBusy} onClick={() => void runFirebaseCheck()}>{firebaseBusy ? <LoaderCircle className="update-check-spin" size={16} /> : <RefreshCw size={16} />}{ru ? "Проверить" : "Перевірити"}</button></header>
      <div className="firebase-status-grid">
        <FirebaseState label={ru ? "Конфигурация" : "Конфігурація"} ok detail="study8-503812" />
        <FirebaseState label={ru ? "Google-аккаунт" : "Google-акаунт"} ok={firebaseReport?.authReady} pending={!firebaseReport} detail={firebaseReport?.userEmail || (ru ? "Не выполнен вход через Google" : "Не виконано вхід через Google")} />
        <FirebaseState label="Firestore" ok={firebaseReport?.firestoreReady} pending={!firebaseReport} detail={firebaseReport?.firestoreMessage || (ru ? "Нажми «Проверить»" : "Натисни «Перевірити»")} />
      </div>
      {firebaseReport && !firebaseReport.firestoreReady && <div className="developer-firebase-warning"><AlertTriangle size={17} /><div><strong>{ru ? "Нужно опубликовать правила Firestore" : "Потрібно опублікувати правила Firestore"}</strong><small>{ru ? "Код Firebase уже подключён. Осталось войти в Firebase CLI и применить правила проекта." : "Код Firebase вже підключено. Залишилося увійти у Firebase CLI та застосувати правила проєкту."}</small></div></div>}
      <footer><Link className="secondary-button" to="/settings"><ShieldCheck size={16} />{ru ? "Настройки подключения" : "Налаштування підключення"}</Link>{!embedded && <Link className="primary-button" to="/admin"><Megaphone size={16} />{ru ? "Центр разработчика" : "Центр розробника"}</Link>}</footer>
    </section>

    <Modal open={preview === "update"} onClose={() => setPreview(null)} title={ru ? "Доступно обновление" : "Доступне оновлення"} className={`update-dialog update-dialog--${updateStage}`}>
      <div className="update-dialog-version"><span><Rocket size={25} /></span><div><small>{ru ? "Новая версия Studelyx" : "Нова версія Studelyx"}</small><div className="update-dialog-version-row"><strong>1.0.4</strong><em>{ru ? "Установлена 1.0.3" : "Встановлена 1.0.3"}</em></div></div></div>
      <div className="update-dialog-steps" aria-label={ru ? "Состояние обновления" : "Стан оновлення"}><span className="done"><Check size={13} />{ru ? "Найдено" : "Знайдено"}</span><i /><span className={updateStage === "downloading" || updateStage === "downloaded" ? "done" : ""}><Download size={13} />{ru ? "Загрузка" : "Завантаження"}</span><i /><span className={updateStage === "downloaded" ? "done" : ""}><Rocket size={13} />{ru ? "Готово" : "Готово"}</span></div>
      <div className="update-dialog-notes"><div className="update-dialog-notes-title"><Info size={15} /><strong>{ru ? "Что изменилось" : "Що змінилося"}</strong></div><ul><li>{ru ? "Окно отладки интерфейса" : "Вікно налагодження інтерфейсу"}</li><li>{ru ? "Диагностика Firebase" : "Діагностика Firebase"}</li><li>{ru ? "Исправления стабильности" : "Виправлення стабільності"}</li></ul></div>
      {(updateStage === "downloading" || updateStage === "downloaded") && <div className="update-dialog-progress"><div><span style={{ width: updateStage === "downloaded" ? "100%" : "58%" }} /></div><small>{updateStage === "downloaded" ? (ru ? "Готово к установке" : "Готово до встановлення") : "58%"}</small></div>}
      {updateStage === "error" && <p className="update-message update-message--error">{ru ? "Не удалось проверить обновление. Проверь подключение." : "Не вдалося перевірити оновлення. Перевір підключення."}</p>}
      <div className="update-dialog-actions"><button type="button" className="secondary-button" onClick={() => setPreview(null)}>{ru ? "Позже" : "Пізніше"}</button><button type="button" className="primary-button"><Download size={16} />{updateStage === "downloaded" ? (ru ? "Перезапустить" : "Перезапустити") : (ru ? "Установить" : "Встановити")}</button></div>
      <details className="developer-update-state-tool"><summary>{ru ? "Проверить другое состояние" : "Перевірити інший стан"}</summary><select value={updateStage} onChange={(event) => setUpdateStage(event.target.value as UpdateStage)}><option value="available">{ru ? "Обновление доступно" : "Оновлення доступне"}</option><option value="downloading">{ru ? "Загружается" : "Завантажується"}</option><option value="downloaded">{ru ? "Готово к установке" : "Готово до встановлення"}</option><option value="error">{ru ? "Ошибка" : "Помилка"}</option></select></details>
    </Modal>

    <Modal open={preview === "news"} onClose={() => setPreview(null)} title={ru ? "Предпросмотр новости" : "Попередній перегляд новини"}>
      <article className="news-card card type-lesson-change"><header><span><Newspaper size={18} /></span><div><small>{ru ? "Новость приложения" : "Новина застосунку"}</small><strong>Studelyx</strong></div><time>{ru ? "сегодня, 18:30" : "сьогодні, 18:30"}</time></header><h2>{ru ? "Большое обновление уже доступно" : "Велике оновлення вже доступне"}</h2><p>{ru ? "Мы улучшили расписание, поиск и синхронизацию. Открой журнал обновлений, чтобы посмотреть подробности." : "Ми покращили розклад, пошук і синхронізацію. Відкрий журнал оновлень, щоб переглянути подробиці."}</p><div className="news-change-meta"><span><Rocket size={14} />1.0.4</span><span>{ru ? "Важно" : "Важливо"}</span></div></article>
    </Modal>

    <Modal open={preview === "notification"} onClose={() => setPreview(null)} title={ru ? "Проверка уведомления" : "Перевірка сповіщення"} wide><NotificationTestBench language={language} compact /></Modal>

    <CelebrationPreview open={preview === "birthday"} onClose={() => setPreview(null)} icon={<PartyPopper size={34} />} eyebrow={ru ? "Сегодня твой день" : "Сьогодні твій день"} title={ru ? "С днём рождения!" : "З днем народження!"} body={ru ? "Желаем яркого года, новых открытий и поводов гордиться собой." : "Бажаємо яскравого року, нових відкриттів і приводів пишатися собою."} />
    <CelebrationPreview open={preview === "vacation"} onClose={() => setPreview(null)} icon={<Sparkles size={34} />} eyebrow={ru ? "Каникулы начались" : "Канікули почалися"} title={ru ? "Летние каникулы" : "Літні канікули"} body={ru ? "Впереди 92 дня отдыха. До нового учебного года осталось 15 дней." : "Попереду 92 дні відпочинку. До нового навчального року залишилося 15 днів."} />
    <CelebrationPreview open={preview === "semester"} onClose={() => setPreview(null)} icon={<GraduationCap size={34} />} eyebrow={ru ? "Новый этап" : "Новий етап"} title={ru ? "Начался второй семестр" : "Розпочався другий семестр"} body={ru ? "Расписание и учебные цели готовы. Удачи в новом семестре!" : "Розклад і навчальні цілі готові. Успіхів у новому семестрі!"} />

    <Modal open={preview === "offline"} onClose={() => setPreview(null)} title={ru ? "Нет подключения" : "Немає підключення"}><div className="developer-state-preview"><span><WifiOff size={28} /></span><h3>{ru ? "Интернет недоступен" : "Інтернет недоступний"}</h3><p>{ru ? "Локальные книги и расписание продолжат работать. Синхронизация возобновится автоматически." : "Локальні книги й розклад продовжать працювати. Синхронізація відновиться автоматично."}</p><button type="button" className="primary-button"><RefreshCw size={16} />{ru ? "Повторить" : "Повторити"}</button></div></Modal>
    <Modal open={preview === "empty"} onClose={() => setPreview(null)} title={ru ? "Пустое состояние" : "Порожній стан"}><EmptyState title={ru ? "Здесь пока пусто" : "Тут поки порожньо"} detail={ru ? "Добавь первый материал, и он появится в этом разделе." : "Додай перший матеріал, і він з’явиться в цьому розділі."} action={<button className="primary-button"><BookOpen size={16} />{ru ? "Добавить материал" : "Додати матеріал"}</button>} /></Modal>
  </div>;
}

function FirebaseState({ label, ok, pending, detail }: { label: string; ok?: boolean; pending?: boolean; detail: string }) {
  return <article className={pending ? "pending" : ok ? "success" : "error"}><span>{pending ? <LoaderCircle size={18} /> : ok ? <Check size={18} /> : <AlertTriangle size={18} />}</span><div><strong>{label}</strong><small>{detail}</small></div></article>;
}

function CelebrationPreview({ open, onClose, icon, eyebrow, title, body }: { open: boolean; onClose: () => void; icon: ReactNode; eyebrow: string; title: string; body: string }) {
  return <Modal open={open} onClose={onClose} title={title} className="developer-celebration-dialog"><div className="developer-celebration"><span className="birthday-gift">{icon}</span><small><Sparkles size={13} />{eyebrow}</small><h2>{title}</h2><p>{body}</p><button type="button" className="primary-button" onClick={onClose}>OK</button></div></Modal>;
}
