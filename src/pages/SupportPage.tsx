import { Bug, CheckCircle2, ChevronDown, Clipboard, HelpCircle, ImagePlus, Mail, MessageSquareText, Send, ShieldCheck, Trash2, Wrench } from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { PageHeader } from "../components/PageHeader";
import { useTranslation } from "../i18n";
import { firebaseAuth } from "../services/firebase";
import { prepareAttachedImage } from "../services/imageAttachments";
import { submitSupportReport } from "../services/supportReports";

const developerEmail = "sumywebsites@gmail.com";

const faqRu = [
  ["Где хранятся мои данные?", "По умолчанию профиль, расписание, задания, заметки и учебники хранятся локально на этом устройстве. Облачная копия создаётся только после включения синхронизации."],
  ["Почему PDF иногда открывается не сразу?", "Большие учебники сначала подготавливаются для просмотра. Если файл повреждён, попробуй открыть его системным просмотрщиком или загрузить заново."],
  ["Как перенести данные на другой компьютер?", "Используй полную резервную копию в настройках или подключи личную синхронизацию и подтверди новое устройство."],
  ["Можно ли восстановить забытый пароль?", "Да. Доступны контрольные вопросы, одноразовый резервный код и файл восстановления. Секреты хранятся локально в защищённом виде."],
  ["Почему не появляются новости из Telegram или Teams?", "Проверь подключение в настройках, права бота или школьного аккаунта и наличие доступа к интернету. В карточке подключения показывается точная причина ошибки."],
  ["Как добавить свою книгу?", "Открой «Учебники» → «Мастерская» и выбери PDF, архив или ссылку. После импорта книга появится в библиотеке."],
];
const faqUk = [
  ["Де зберігаються мої дані?", "За замовчуванням профіль, розклад, завдання, нотатки й підручники зберігаються локально на цьому пристрої. Хмарна копія створюється лише після ввімкнення синхронізації."],
  ["Чому PDF іноді відкривається не відразу?", "Великі підручники спочатку готуються до перегляду. Якщо файл пошкоджено, спробуй відкрити його системним переглядачем або завантажити знову."],
  ["Як перенести дані на інший комп'ютер?", "Скористайся повною резервною копією в налаштуваннях або підключи особисту синхронізацію та підтвердь новий пристрій."],
  ["Чи можна відновити забутий пароль?", "Так. Доступні контрольні запитання, одноразовий резервний код і файл відновлення. Секрети зберігаються локально в захищеному вигляді."],
  ["Чому не з'являються новини з Telegram або Teams?", "Перевір підключення в налаштуваннях, права бота або шкільного акаунта та доступ до інтернету. У картці підключення показується точна причина помилки."],
  ["Як додати власну книжку?", "Відкрий «Підручники» → «Майстерня» та вибери PDF, архів або посилання. Після імпорту книжка з'явиться в бібліотеці."],
];

export function SupportPage({ embedded = false }: { embedded?: boolean }) {
  const { language } = useTranslation(); const ru = language === "ru";
  const faq = ru ? faqRu : faqUk; const [query, setQuery] = useState(""); const [sent, setSent] = useState(false); const [copied, setCopied] = useState(false);
  const [imageData, setImageData] = useState(""); const [imageName, setImageName] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const filtered = useMemo(() => faq.filter(([question, answer]) => `${question} ${answer}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())), [faq, query]);
  const reportText = (form: HTMLFormElement) => { const data = new FormData(form); return `${ru ? "Категория" : "Категорія"}: ${data.get("category")}\n${ru ? "Важность" : "Важливість"}: ${data.get("severity")}\n${ru ? "Как часто" : "Як часто"}: ${data.get("frequency")}\n${ru ? "Тема" : "Тема"}: ${data.get("title")}\n\n${ru ? "Что произошло" : "Що сталося"}:\n${data.get("description")}\n\n${ru ? "Как повторить" : "Як повторити"}:\n${data.get("steps") || "—"}\n\n${ru ? "Ожидаемое поведение" : "Очікувана поведінка"}:\n${data.get("expected") || "—"}\n\n---\nStudelyx 1.0.5 RC1\n${navigator.userAgent}`; };
  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
    setError("");
    try { setImageData(await prepareAttachedImage(file)); setImageName(file.name); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setSent(false);
    const formElement = event.currentTarget; const form = new FormData(formElement); const title = String(form.get("title"));
    if (!firebaseAuth.currentUser) {
      if (imageData) { setError(ru ? "Чтобы отправить отчёт вместе с фото, сначала войди через Google в настройках синхронизации." : "Щоб надіслати звіт разом із фото, спочатку увійди через Google у налаштуваннях синхронізації."); return; }
      window.location.href = `mailto:${developerEmail}?subject=${encodeURIComponent(`[Studelyx Support] ${title}`)}&body=${encodeURIComponent(reportText(formElement))}`; formElement.reset(); setImageData(""); setImageName(""); setSent(true); return;
    }
    setBusy(true);
    try {
      await submitSupportReport({ category: String(form.get("category")), severity: "medium", frequency: "sometimes", title, description: String(form.get("description")), steps: String(form.get("steps") || ""), expected: String(form.get("expected") || ""), imageData: imageData || undefined, appVersion: "1.0.5 RC1", userAgent: navigator.userAgent });
      formElement.reset(); setImageData(""); setImageName(""); setSent(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };
  const copy = async () => { const form = document.querySelector<HTMLFormElement>(".bug-report-form"); if (!form) return; await navigator.clipboard.writeText(reportText(form)); setCopied(true); window.setTimeout(() => setCopied(false), 1800); };
  return <div className={`support-page${embedded ? " support-page-embedded" : ""}`}>{!embedded && <PageHeader title={ru ? "Помощь и обратная связь" : "Допомога та зворотний зв'язок"} subtitle={ru ? "Быстрые ответы и сообщение разработчику" : "Швидкі відповіді та повідомлення розробнику"} />}
    <section className="support-hero card"><span><HelpCircle size={27} /></span><div><h2>{ru ? "Как можем помочь?" : "Як можемо допомогти?"}</h2><p>{ru ? "Найди ответ или подробно опиши проблему — отчёт уже содержит версию и данные системы." : "Знайди відповідь або докладно опиши проблему — звіт уже містить версію та дані системи."}</p><label><HelpCircle size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ru ? "Поиск по частым вопросам" : "Пошук у частих запитаннях"} /></label></div></section>
    <div className="support-layout"><section className="faq-card card"><header><MessageSquareText size={19} /><div><h2>FAQ</h2><p>{ru ? "Частые вопросы" : "Часті запитання"}</p></div><span>{filtered.length}</span></header><div className="faq-list">{filtered.map(([question, answer], index) => <details key={question} open={index === 0 && !query}><summary>{question}<ChevronDown size={17} /></summary><p>{answer}</p></details>)}{!filtered.length && <p className="support-empty">{ru ? "По этому запросу ответа пока нет." : "За цим запитом відповіді поки немає."}</p>}</div></section>
      <section className="bug-card card"><header><Bug size={19} /><div><h2>{ru ? "Написать в поддержку" : "Написати в підтримку"}</h2><p>{firebaseAuth.currentUser ? (ru ? "Сообщение появится во входящих администратора Studelyx" : "Повідомлення з’явиться у вхідних адміністратора Studelyx") : (ru ? "Без входа сообщение откроется в почтовом приложении" : "Без входу повідомлення відкриється у поштовій програмі")}</p></div></header><form className="bug-report-form" onSubmit={(event) => void submit(event)}><label><span>{ru ? "Тема обращения" : "Тема звернення"}</span><select name="category"><option>{ru ? "Ошибка интерфейса" : "Помилка інтерфейсу"}</option><option>{ru ? "PDF и учебники" : "PDF і підручники"}</option><option>{ru ? "Синхронизация и вход" : "Синхронізація та вхід"}</option><option>{ru ? "Расписание и задания" : "Розклад і завдання"}</option><option>{ru ? "Предложить идею" : "Запропонувати ідею"}</option><option>{ru ? "Вопрос" : "Запитання"}</option><option>{ru ? "Помощь с приложением" : "Допомога із застосунком"}</option><option>{ru ? "Обжаловать решение модерации" : "Оскаржити рішення модерації"}</option><option>{ru ? "Другое" : "Інше"}</option></select></label><label><span>{ru ? "Короткое название" : "Коротка назва"}</span><input name="title" required maxLength={100} placeholder={ru ? "Например: не сохраняется расписание" : "Наприклад: не зберігається розклад"} /></label><label><span>{ru ? "Сообщение" : "Повідомлення"}</span><textarea name="description" required rows={4} placeholder={ru ? "Опиши вопрос, идею или проблему" : "Опиши запитання, ідею або проблему"} /></label><label><span>{ru ? "Как повторить · если это ошибка" : "Як повторити · якщо це помилка"}</span><textarea name="steps" rows={3} placeholder={ru ? "1. Открыл…  2. Нажал…" : "1. Відкрив…  2. Натиснув…"} /></label><label><span>{ru ? "Как должно было работать" : "Як мало працювати"}</span><textarea name="expected" rows={2} /></label><div className="bug-image-field"><input ref={imageInput} type="file" accept="image/*" hidden onChange={(event) => void chooseImage(event)} />{imageData ? <><img src={imageData} alt="" /><div><strong>{imageName}</strong><small>{ru ? "Фото будет прикреплено к сообщению" : "Фото буде додано до повідомлення"}</small></div><button type="button" className="icon-button danger-soft" onClick={() => { setImageData(""); setImageName(""); }}><Trash2 size={16} /></button></> : <button type="button" className="secondary-button" onClick={() => imageInput.current?.click()}><ImagePlus size={16} />{ru ? "Прикрепить фото" : "Додати фото"}</button>}</div><div className="bug-privacy"><ShieldCheck size={16} /><span>{ru ? "Пароли, книги и личные файлы не прикрепляются." : "Паролі, книжки й особисті файли не додаються."}</span></div>{error && <p className="bug-error">{error}</p>}<div className="bug-actions"><button type="button" className="secondary-button" onClick={() => void copy()}><Clipboard size={15} />{copied ? (ru ? "Скопировано" : "Скопійовано") : (ru ? "Скопировать" : "Скопіювати")}</button><button className="primary-button" disabled={busy}><Send size={15} />{firebaseAuth.currentUser ? (ru ? "Отправить" : "Надіслати") : (ru ? "Открыть письмо" : "Відкрити лист")}</button></div>{sent && <p className="bug-sent"><CheckCircle2 size={15} />{firebaseAuth.currentUser ? (ru ? "Сообщение отправлено разработчику." : "Повідомлення надіслано розробнику.") : (ru ? "Сообщение подготовлено. Осталось отправить письмо." : "Повідомлення підготовлено. Залишилося надіслати лист.")}</p>}</form></section></div>
    <section className="support-contact card"><Wrench size={18} /><div><strong>{ru ? "Не нашёл ответ?" : "Не знайшов відповідь?"}</strong><span>{developerEmail}</span></div><a className="secondary-button" href={`mailto:${developerEmail}`}><Mail size={15} />{ru ? "Написать разработчику" : "Написати розробнику"}</a></section>
  </div>;
}
