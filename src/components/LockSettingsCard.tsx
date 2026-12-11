import { Switch } from './Switch'
import {SettingsCanvas} from './SettingsCanvas'
import { ParentalControls } from './ParentalControls';
import {
  ChevronDown,
  ClipboardCopy,
  Download,
  Eye,
  EyeOff,
  Grid3X3,
  Hash,
  KeyRound,
  LockKeyhole,
  ShieldQuestion,
  Unlock,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { db } from "../database/db";
import {
  clearUnlockedUser,
  createRecoveryCodes,
  createLockSalt,
  createSecurityQuestions,
  hashLockValue,
  hasAppLock,
  markUserUnlocked,
  validateCredential,
} from "../services/appLock";
import { useAppStore } from "../store/useAppStore";
import type { Language, LockTimeout, LockType, RecoveryMethod, User } from "../types";
import { SECURITY_QUESTIONS } from "../services/securityQuestions";
import { PatternLockInput } from "./PatternLockInput";

export function LockSettingsCard({
  user,
  language,
  onMessage,
}: {
  user: User;
  language: Language;
  onMessage: (message: string) => void;
}) {
  const ru = language === "ru";
  const logout = useAppStore((state) => state.logout);
  const [type, setType] = useState<LockType>(user.lockType ?? "pin");
  const [timeout, setTimeoutValue] = useState<LockTimeout>(
    user.lockTimeout ?? "launch",
  );
  const [customTimeoutMinutes, setCustomTimeoutMinutes] = useState(
    user.lockTimeoutMinutes ?? 15,
  );
  const [autoUnlockOnComplete, setAutoUnlockOnComplete] = useState(
    user.autoUnlockOnComplete ?? false,
  );
  const [credential, setCredential] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showCredential, setShowCredential] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [questions, setQuestions] = useState<string[]>(
    user.securityQuestions?.map((item) => item.question) ??
      SECURITY_QUESTIONS.slice(0, 3).map((item) => item.id),
  );
  const [answers, setAnswers] = useState(["", "", ""]);
  const [error, setError] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [recoveryFileToken, setRecoveryFileToken] = useState("");
  const [defaultRecoveryMethod, setDefaultRecoveryMethod] = useState<RecoveryMethod>(user.defaultRecoveryMethod ?? "questions");
  const typeMenuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    setType(user.lockType ?? "pin");
    setTimeoutValue(user.lockTimeout ?? "launch");
    setCustomTimeoutMinutes(user.lockTimeoutMinutes ?? 15);
    setAutoUnlockOnComplete(user.autoUnlockOnComplete ?? false);
    setDefaultRecoveryMethod(user.defaultRecoveryMethod ?? "questions");
  }, [user.autoUnlockOnComplete, user.defaultRecoveryMethod, user.lockTimeout, user.lockTimeoutMinutes, user.lockType]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!validateCredential(type, credential)) {
      setError(
        type === "pin"
          ? ru
            ? "PIN должен содержать 4–8 цифр."
            : "PIN має містити 4–8 цифр."
          : type === "password"
            ? ru
              ? "Пароль должен содержать минимум 6 символов."
              : "Пароль має містити щонайменше 6 символів."
            : ru
              ? "Выберите минимум 4 разные точки."
              : "Оберіть щонайменше 4 різні точки.",
      );
      return;
    }
    if (credential !== confirmation) {
      setError(
        ru ? "Подтверждение не совпадает." : "Підтвердження не збігається.",
      );
      return;
    }
    const invalidQuestions =
      new Set(questions).size !== 3 ||
      questions.some((question) => !question.trim() || question === "custom:") ||
      answers.some((answer) => !answer.trim());
    if (defaultRecoveryMethod === "questions" && invalidQuestions) {
      setError(
        ru
          ? "Выберите три разных вопроса и ответьте на каждый."
          : "Оберіть три різні запитання й дайте відповідь на кожне.",
      );
      return;
    }
    const salt = createLockSalt();
    const codes = defaultRecoveryMethod === "code" ? createRecoveryCodes() : [];
    const fileToken = defaultRecoveryMethod === "file"
      ? crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "")
      : "";
    await db.users.update(user.id, {
      lockType: type,
      lockTimeout: timeout,
      lockTimeoutMinutes:
        timeout === "custom"
          ? Math.min(240, Math.max(1, customTimeoutMinutes))
          : undefined,
      autoUnlockOnComplete,
      lockSalt: salt,
      lockCredentialHash: await hashLockValue(credential, salt),
      securityQuestions: defaultRecoveryMethod === "questions"
        ? await createSecurityQuestions(
            questions.map((question, index) => ({
              question,
              answer: answers[index],
            })),
            salt,
          )
        : [],
      recoveryCodeHash: codes[0] ? await hashLockValue(codes[0], salt, "recovery-code") : "",
      recoveryCodeHashes: await Promise.all(codes.map((code) => hashLockValue(code, salt, "recovery-code"))),
      recoveryFileHash: fileToken ? await hashLockValue(fileToken, salt, "recovery-file") : "",
      defaultRecoveryMethod,
      pinHash: undefined,
    });
    markUserUnlocked(user.id);
    setCredential("");
    setConfirmation("");
    setAnswers(["", "", ""]);
    setRecoveryCodes(codes);
    setRecoveryFileToken(fileToken);
    onMessage(ru ? "Блокировка настроена" : "Блокування налаштовано");
  };

  const disable = async () => {
    if (
      !confirm(
        ru ? "Отключить защиту приложения?" : "Вимкнути захист застосунку?",
      )
    )
      return;
    await db.users.update(user.id, {
      lockCredentialHash: undefined,
      lockSalt: undefined,
      lockType: undefined,
      lockTimeout: undefined,
      lockTimeoutMinutes: undefined,
      autoUnlockOnComplete: undefined,
      securityQuestions: undefined,
      recoveryCodeHash: undefined,
      recoveryCodeHashes: undefined,
      recoveryFileHash: undefined,
      defaultRecoveryMethod: undefined,
      pinHash: undefined,
    });
    clearUnlockedUser();
    onMessage(ru ? "Блокировка отключена" : "Блокування вимкнено");
  };

  const credentialControl = (
    value: string,
    setValue: (value: string) => void,
    confirmField = false,
  ) =>
    type === "pattern" ? (
      <PatternLockInput
        value={value}
        onChange={setValue}
        language={ru ? "ru" : "uk"}
      />
    ) : (() => {
      const visible = confirmField ? showConfirmation : showCredential;
      const toggle = confirmField ? setShowConfirmation : setShowCredential;
      return (
        <div className="secret-input">
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            type={visible ? "text" : "password"}
            inputMode={type === "pin" ? "numeric" : undefined}
            autoComplete="new-password"
            placeholder={
              confirmField
                ? ru
                  ? "Повторите"
                  : "Повторіть"
                : type === "pin"
                  ? "••••"
                  : ru
                    ? "Минимум 6 символов"
                    : "Щонайменше 6 символів"
            }
          />
          <button
            type="button"
            className="secret-input-toggle"
            onClick={() => toggle((current) => !current)}
            aria-label={visible ? (ru ? "Скрыть ключ" : "Приховати ключ") : (ru ? "Показать ключ" : "Показати ключ")}
            title={visible ? (ru ? "Скрыть" : "Приховати") : (ru ? "Показать" : "Показати")}
          >
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      );
    })();

  const lockTypes: Array<{
    value: LockType;
    label: string;
    detail: string;
    icon: typeof KeyRound;
  }> = [
    {
      value: "pin",
      label: "PIN-код",
      detail: ru ? "4–8 цифр" : "4–8 цифр",
      icon: Hash,
    },
    {
      value: "password",
      label: ru ? "Пароль" : "Пароль",
      detail: ru ? "Буквы, цифры и символы" : "Літери, цифри й символи",
      icon: KeyRound,
    },
    {
      value: "pattern",
      label: ru ? "Графический ключ" : "Графічний ключ",
      detail: ru ? "Рисунок из точек" : "Рисунок із точок",
      icon: Grid3X3,
    },
  ];
  const selectedLockType =
    lockTypes.find((item) => item.value === type) ?? lockTypes[0];
  const SelectedLockIcon = selectedLockType.icon;
  const downloadRecoveryFile = (token = recoveryFileToken) => {
    if (!token) return;
    const payload = JSON.stringify({ format: "studyflow-recovery", version: 1, userId: user.id, token }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Studelyx-recovery-${user.name.replace(/[^a-zа-яіїєґ0-9]+/gi, "-") || "profile"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const generateRecoveryCodes = async () => {
    if (!user.lockSalt || !hasAppLock(user)) {
      onMessage(ru ? "Сначала сохраните защиту" : "Спочатку збережіть захист");
      return;
    }
    const codes = createRecoveryCodes();
    const hashes = await Promise.all(
      codes.map((code) => hashLockValue(code, user.lockSalt!, "recovery-code")),
    );
    await db.users.update(user.id, {
      recoveryCodeHash: hashes[0],
      recoveryCodeHashes: hashes,
    });
    setRecoveryCodes(codes);
    onMessage(ru ? "Созданы пять новых ключей" : "Створено п’ять нових ключів");
  };

  const generateRecoveryFile = async () => {
    if (!user.lockSalt || !hasAppLock(user)) {
      onMessage(ru ? "Сначала сохраните защиту" : "Спочатку збережіть захист");
      return;
    }
    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    await db.users.update(user.id, {
      recoveryFileHash: await hashLockValue(token, user.lockSalt, "recovery-file"),
    });
    setRecoveryFileToken(token);
    downloadRecoveryFile(token);
    onMessage(ru ? "Новый файл восстановления скачан" : "Новий файл відновлення завантажено");
  };

  return (
    <section className="settings-card card lock-settings-card">
      <header>
        <span>
          <LockKeyhole size={19} />
        </span>
        <div>
          <h2>{ru ? "Экран блокировки" : "Екран блокування"}</h2>
          <p>
            {ru
              ? "Защита локальных книг, заданий и заметок"
              : "Захист локальних книжок, завдань і нотаток"}
          </p>
        </div>
      </header>
      <form className="lock-settings-form" onSubmit={save}>
        <SettingsCanvas key={user.id} userId={user.id} scope="lock" language={language} className="lock-settings-columns">
          <div className="lock-settings-primary" data-settings-block="lock" data-settings-title={ru?'Блокировка':'Блокування'}>
            <div className="setting-block lock-type-block">
              <label>{ru ? "Тип блокировки" : "Тип блокування"}</label>
              <details className="lock-type-dropdown" ref={typeMenuRef}>
                <summary>
                  <span className={`lock-type-icon type-${type}`}>
                    <SelectedLockIcon size={18} />
                  </span>
                  <span>
                    <strong>{selectedLockType.label}</strong>
                    <small>{selectedLockType.detail}</small>
                  </span>
                  <ChevronDown size={17} />
                </summary>
                <div
                  className="lock-type-menu"
                  role="listbox"
                  aria-label={ru ? "Тип блокировки" : "Тип блокування"}
                >
                  {lockTypes.map(({ value, label, detail, icon: Icon }) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={type === value}
                      className={type === value ? "active" : ""}
                      onClick={() => {
                        setType(value);
                        setCredential("");
                        setConfirmation("");
                        if (typeMenuRef.current)
                          typeMenuRef.current.open = false;
                      }}
                      key={value}
                    >
                      <span className={`lock-type-icon type-${value}`}>
                        <Icon size={17} />
                      </span>
                      <span>
                        <strong>{label}</strong>
                        <small>{detail}</small>
                      </span>
                      {type === value && <i>✓</i>}
                    </button>
                  ))}
                </div>
              </details>
            </div>
            <label className="settings-select">
              <span>{ru ? "Когда блокировать" : "Коли блокувати"}</span>
              <select
                value={timeout}
                onChange={(event) =>
                  setTimeoutValue(event.target.value as LockTimeout)
                }
              >
                <option value="launch">
                  {ru
                    ? "При каждом запуске приложения"
                    : "Під час кожного запуску застосунку"}
                </option>
                <option value="5m">
                  {ru
                    ? "После 5 минут бездействия"
                    : "Після 5 хвилин бездіяльності"}
                </option>
                <option value="10m">
                  {ru
                    ? "После 10 минут бездействия"
                    : "Після 10 хвилин бездіяльності"}
                </option>
                <option value="custom">
                  {ru ? "Свой интервал" : "Власний інтервал"}
                </option>
              </select>
            </label>
            {timeout === "custom" && (
              <label className="settings-select lock-custom-timeout">
                <span>{ru ? "Минут бездействия" : "Хвилин бездіяльності"}</span>
                <div className="settings-number-field">
                  <input
                    type="number"
                    min="1"
                    max="240"
                    step="1"
                    value={customTimeoutMinutes}
                    onChange={(event) =>
                      setCustomTimeoutMinutes(
                        Math.min(240, Math.max(1, Number(event.target.value) || 1)),
                      )
                    }
                    aria-label={ru ? "Минут до блокировки" : "Хвилин до блокування"}
                  />
                  <span>{ru ? "мин" : "хв"}</span>
                </div>
                <small>
                  {ru
                    ? "От 1 до 240 минут. Таймер сбрасывается при активности."
                    : "Від 1 до 240 хвилин. Таймер скидається під час активності."}
                </small>
              </label>
            )}
            <label className="lock-auto-unlock-option">
              <span>
                <strong>{ru ? "Вход сразу после ввода" : "Вхід одразу після введення"}</strong>
                <small>
                  {ru
                    ? "Автоматически разблокировать после правильного PIN, пароля или графического ключа."
                    : "Автоматично розблокувати після правильного PIN, пароля або графічного ключа."}
                </small>
              </span>
              <Switch
                checked={autoUnlockOnComplete}
                onChange={(event) => setAutoUnlockOnComplete(event.target.checked)}
              />
              
            </label>
            <div className={`lock-credential-grid${type === "pattern" ? " is-pattern" : ""}`}>
              <label>
                <span>{ru ? "Новый ключ" : "Новий ключ"}</span>
                {credentialControl(credential, setCredential)}
              </label>
              <label>
                <span>{ru ? "Подтверждение" : "Підтвердження"}</span>
                {credentialControl(confirmation, setConfirmation, true)}
              </label>
            </div>
          </div>
          <div className="security-questions" data-settings-block="recovery" data-settings-title={ru?'Восстановление доступа':'Відновлення доступу'}>
            <div className="security-questions-title">
              {defaultRecoveryMethod === "questions" ? (
                <ShieldQuestion size={17} />
              ) : defaultRecoveryMethod === "code" ? (
                <KeyRound size={17} />
              ) : (
                <Download size={17} />
              )}
              <div>
                <strong>
                  {defaultRecoveryMethod === "questions"
                    ? (ru ? "Три контрольных вопроса" : "Три контрольні запитання")
                    : defaultRecoveryMethod === "code"
                      ? (ru ? "Ключи восстановления" : "Ключі відновлення")
                      : (ru ? "Файл восстановления" : "Файл відновлення")}
                </strong>
                <small>
                  {defaultRecoveryMethod === "questions"
                    ? (ru ? "Ответы понадобятся, если вы забудете ключ." : "Відповіді знадобляться, якщо ви забудете ключ.")
                    : defaultRecoveryMethod === "code"
                      ? (ru ? "Пять одноразовых ключей для безопасного восстановления." : "П’ять одноразових ключів для безпечного відновлення.")
                      : (ru ? "Резервная копия для восстановления доступа." : "Резервна копія для відновлення доступу.")}
                </small>
              </div>
            </div>
            <div className="default-recovery-method">
              <span>{ru ? "Способ восстановления по умолчанию" : "Спосіб відновлення за замовчуванням"}</span>
              <div className="recovery-method-choice" role="tablist">
                {([
                  ["questions", ShieldQuestion, ru ? "Вопросы" : "Запитання", ru ? "Три ответа" : "Три відповіді"],
                  ["code", KeyRound, ru ? "Ключи" : "Ключі", ru ? "5 одноразовых" : "5 одноразових"],
                  ["file", Download, ru ? "Файл" : "Файл", ru ? "Резервная копия" : "Резервна копія"],
                ] as const).map(([method, Icon, title, detail]) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={defaultRecoveryMethod === method}
                    className={defaultRecoveryMethod === method ? "active" : ""}
                    onClick={() => {
                      setDefaultRecoveryMethod(method);
                      setRecoveryCodes([]);
                      setRecoveryFileToken("");
                    }}
                    key={method}
                  >
                    <Icon size={16} />
                    <span><strong>{title}</strong><small>{detail}</small></span>
                  </button>
                ))}
              </div>
              <small>{ru ? "Выбранный способ откроется первым. На экране восстановления можно переключиться на другой." : "Обраний спосіб відкриється першим. На екрані відновлення можна перемкнутися на інший."}</small>
            </div>
            {defaultRecoveryMethod === "questions" && questions.map((question, index) => (
              <div className="security-question-row" key={index}>
                <select
                  value={question.startsWith("custom:") ? "__custom__" : question}
                  onChange={(event) =>
                    setQuestions((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index
                          ? event.target.value === "__custom__" ? "custom:" : event.target.value
                          : item,
                      ),
                    )
                  }
                >
                  {SECURITY_QUESTIONS.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item[ru ? "ru" : "uk"]}
                    </option>
                  ))}
                  <option value="__custom__">{ru ? "Свой вопрос…" : "Власне запитання…"}</option>
                </select>
                {question.startsWith("custom:") && (
                  <input
                    className="custom-security-question"
                    value={question.slice("custom:".length)}
                    onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? `custom:${event.target.value}` : item))}
                    placeholder={ru ? "Введите свой вопрос" : "Введіть власне запитання"}
                  />
                )}
                <input
                  value={answers[index]}
                  onChange={(event) =>
                    setAnswers((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index ? event.target.value : item,
                      ),
                    )
                  }
                  placeholder={ru ? "Ответ" : "Відповідь"}
                />
              </div>
            ))}
            {defaultRecoveryMethod === "code" && (
              <div className="recovery-method-explanation">
                <KeyRound size={18} />
                <div><strong>{ru ? "Одноразовые ключи восстановления" : "Одноразові ключі відновлення"}</strong><small>{ru ? "После сохранения защиты Studelyx создаст пять ключей. Каждый из них можно использовать только один раз." : "Після збереження захисту Studelyx створить п’ять ключів. Кожен із них можна використати лише один раз."}</small></div>
                <button type="button" className="secondary-button" onClick={() => void generateRecoveryCodes()}><KeyRound size={14} />{recoveryCodes.length ? (ru ? "Создать новые" : "Створити нові") : (ru ? "Создать ключи" : "Створити ключі")}</button>
              </div>
            )}
            {defaultRecoveryMethod === "file" && (
              <div className="recovery-method-explanation">
                <Download size={18} />
                <div><strong>{ru ? "Файл восстановления" : "Файл відновлення"}</strong><small>{ru ? "После сохранения защиты скачайте резервный файл и храните его отдельно от компьютера." : "Після збереження захисту завантажте резервний файл і зберігайте його окремо від комп’ютера."}</small></div>
                <button type="button" className="secondary-button" onClick={() => recoveryFileToken ? downloadRecoveryFile() : void generateRecoveryFile()}><Download size={14} />{recoveryFileToken ? (ru ? "Скачать ещё раз" : "Завантажити ще раз") : (ru ? "Создать и скачать" : "Створити й завантажити")}</button>
              </div>
            )}
            {defaultRecoveryMethod === "code" && recoveryCodes.length > 0 && <div className="recovery-code-result"><div><strong>{ru ? "Сохраните одноразовые ключи" : "Збережіть одноразові ключі"}</strong><p>{ru ? "Ключи показываются только сейчас. Каждый можно использовать один раз." : "Ключі показуються лише зараз. Кожен можна використати один раз."}</p><div className="recovery-code-list">{recoveryCodes.map((code) => <code key={code}>{code}</code>)}</div></div><div className="recovery-result-actions"><button type="button" className="secondary-button" onClick={() => void navigator.clipboard.writeText(recoveryCodes.join("\n"))}><ClipboardCopy size={15} />{ru ? "Копировать ключи" : "Копіювати ключі"}</button></div></div>}
          </div>
        </SettingsCanvas>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button className="primary-button">
            <LockKeyhole size={15} />
            {hasAppLock(user)
              ? ru
                ? "Обновить защиту"
                : "Оновити захист"
              : ru
                ? "Включить защиту"
                : "Увімкнути захист"}
          </button>
          {hasAppLock(user) && (
            <>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  clearUnlockedUser();
                  logout();
                }}
              >
                <LockKeyhole size={15} />
                {ru ? "Заблокировать сейчас" : "Заблокувати зараз"}
              </button>
              <button
                type="button"
                className="secondary-button danger-soft"
                onClick={() => void disable()}
              >
                <Unlock size={15} />
                {ru ? "Отключить" : "Вимкнути"}
              </button>
            </>
          )}
        </div>
      </form>
      <ParentalControls key={user.id} userId={user.id} ru={ru} />
    </section>
  );
}
