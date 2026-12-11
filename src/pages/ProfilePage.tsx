import { useLiveQuery } from "dexie-react-hooks";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  FileUp,
  Languages,
  LockKeyhole,
  Plus,
  ShieldQuestion,
  Star,
  TimerReset,
  Trash2,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Logo } from "../components/Logo";
import { PatternLockInput } from "../components/PatternLockInput";
import { UserAvatar } from "../components/UserAvatar";
import { db } from "../database/db";
import { useTranslation } from "../i18n";
import {
  effectiveLockType,
  findRecoveryCodeHash,
  hasAppLock,
  hashLockValue,
  markUserUnlocked,
  getLockoutState,
  registerFailedUnlock,
  resetLockout,
  validateCredential,
  verifyLockCredential,
  verifySecurityAnswers,
} from "../services/appLock";
import { deleteUserProfile } from "../services/setup";
import { securityQuestionLabel } from "../services/securityQuestions";
import { useAppStore } from "../store/useAppStore";
import type { LockType } from "../types";
import { OnboardingPage } from "./OnboardingPage";
import { StartupScreen } from '../components/StartupScreen';

export function ProfilePage() {
  const users = useLiveQuery(() => db.users.toArray());
  const { t, language } = useTranslation();
  const ru = language === "ru";
  const selectUser = useAppStore((state) => state.selectUser);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const profileLaunchMode = useAppStore((state) => state.profileLaunchMode);
  const defaultUserId = useAppStore((state) => state.defaultUserId);
  const setProfileLaunchMode = useAppStore((state) => state.setProfileLaunchMode);
  const setDefaultUserId = useAppStore((state) => state.setDefaultUserId);
  const forgetUser = useAppStore((state) => state.forgetUser);
  const [credential, setCredential] = useState("");
  const [credentialError, setCredentialError] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [answers, setAnswers] = useState(["", "", ""]);
  const [newCredential, setNewCredential] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [recoveryError, setRecoveryError] = useState("");
  const [recoveryMethod, setRecoveryMethod] = useState<"questions" | "code" | "file">("questions");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryFileToken, setRecoveryFileToken] = useState("");
  const [recoveryFileName, setRecoveryFileName] = useState("");
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [deletingProfileId, setDeletingProfileId] = useState<string | null>(null);
  const [lockout, setLockout] = useState({ failures: 0, level: 0, blockedUntil: 0 });
  const [clock, setClock] = useState(Date.now());
  const autoUnlocking = useRef(false);
  const activeUserId = useAppStore((state) => state.userId);
  const user = useMemo(
    () => (activeUserId ? users?.find((u) => u.id === activeUserId) : undefined),
    [users, activeUserId],
  );
  const lockType = user ? effectiveLockType(user) : "pin";
  const availableRecoveryMethods: Array<"questions" | "code" | "file"> = user ? [
    ...(user.securityQuestions?.length === 3 ? ["questions" as const] : []),
    ...(user.recoveryCodeHash || user.recoveryCodeHashes?.length ? ["code" as const] : []),
    ...(user.recoveryFileHash ? ["file" as const] : []),
  ] : [];
  const lockoutSeconds = Math.max(0, Math.ceil((lockout.blockedUntil - clock) / 1000));

  useEffect(() => {
    if (!user) return;
    setLockout(getLockoutState(user.id));
  }, [user]);
  useEffect(() => {
    if (!lockout.blockedUntil) return;
    const timer = window.setInterval(() => {
      const next = Date.now();
      setClock(next);
      if (next >= lockout.blockedUntil && user) setLockout(getLockoutState(user.id, next));
    }, 250);
    return () => window.clearInterval(timer);
  }, [lockout.blockedUntil, user]);

  const enter = useCallback(async () => {
    if (!user) return;
    try {
      await db.settings.update(`settings-${user.id}`, { language });
      markUserUnlocked(user.id);
      await selectUser(user.id);
    } catch (err) {
      console.error('Enter user failed', err);
      try {
        const prev = JSON.parse(localStorage.getItem('appErrors') || '[]');
        prev.push({ time: new Date().toISOString(), message: String(err), context: 'enter' });
        localStorage.setItem('appErrors', JSON.stringify(prev.slice(-100)));
      } catch {}
      throw err;
    }
  }, [language, selectUser, user]);

  const unlock = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!user || !hasAppLock(user)) return;
    const currentLockout = getLockoutState(user.id);
    if (currentLockout.blockedUntil > Date.now()) { setLockout(currentLockout); return; }
    if (!(await verifyLockCredential(user, credential))) {
      setCredentialError(true);
      setLockout(registerFailedUnlock(user.id));
      return;
    }
    resetLockout(user.id);
    setLockout({ failures: 0, level: 0, blockedUntil: 0 });
    try {
      await enter();
    } catch {
      setCredentialError(true);
    }
  };

  useEffect(() => {
    if (!user || !user.autoUnlockOnComplete || recovery || lockoutSeconds > 0 || autoUnlocking.current) return;
    const candidate = credential;
    const ready = lockType === "pin"
      ? /^\d{4,8}$/.test(candidate)
      : lockType === "pattern"
        ? candidate.length >= 4
        : candidate.length >= 6;
    if (!ready) return;
    const timer = window.setTimeout(async () => {
      if (autoUnlocking.current || !(await verifyLockCredential(user, candidate))) return;
      autoUnlocking.current = true;
      resetLockout(user.id);
      setLockout({ failures: 0, level: 0, blockedUntil: 0 });
      setCredentialError(false);
      try { await enter(); }
      catch { setCredentialError(true); }
      finally { autoUnlocking.current = false; }
    }, lockType === "password" ? 260 : 80);
    return () => window.clearTimeout(timer);
  }, [credential, enter, lockType, lockoutSeconds, recovery, user]);

  const resetCredential = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;
    setRecoveryError("");
    const submittedRecoveryHash = recoveryMethod === "code"
      ? await findRecoveryCodeHash(user, recoveryCode)
      : undefined;
    const storedRecoveryHashes = [...new Set([
      ...(user.recoveryCodeHashes ?? []),
      ...(user.recoveryCodeHash ? [user.recoveryCodeHash] : []),
    ])];
    const recoveryAccepted = recoveryMethod === "code"
      ? Boolean(submittedRecoveryHash)
      : recoveryMethod === "file"
        ? Boolean(user.lockSalt && user.recoveryFileHash && await hashLockValue(recoveryFileToken, user.lockSalt, "recovery-file") === user.recoveryFileHash)
        : await verifySecurityAnswers(user, answers);
    if (!recoveryAccepted) {
      setRecoveryError(
        recoveryMethod === "code" || recoveryMethod === "file"
          ? ru
            ? "Средство восстановления не подходит или уже было использовано."
            : "Засіб відновлення не підходить або вже був використаний."
          : ru
            ? "Один или несколько ответов неверны."
            : "Одна або кілька відповідей неправильні.",
      );
      return;
    }
    if (!validateCredential(lockType, newCredential)) {
      setRecoveryError(lockHint(lockType, ru));
      return;
    }
    if (newCredential !== confirmation) {
      setRecoveryError(
        ru ? "Подтверждение не совпадает." : "Підтвердження не збігається.",
      );
      return;
    }
    if (!user.lockSalt) return;
    const remainingRecoveryHashes = recoveryMethod === "code"
      ? storedRecoveryHashes.filter((hash) => hash !== submittedRecoveryHash)
      : storedRecoveryHashes;
    await db.users.update(user.id, {
      lockCredentialHash: await hashLockValue(newCredential, user.lockSalt),
      ...(recoveryMethod === "code" ? {
        recoveryCodeHash: remainingRecoveryHashes[0] ?? "",
        recoveryCodeHashes: remainingRecoveryHashes,
      } : {}),
      ...(recoveryMethod === "file" ? { recoveryFileHash: "" } : {}),
      pinHash: undefined,
    });
    resetLockout(user.id);
    await enter();
  };

  const loadRecoveryFile = async (file?: File) => {
    if (!file || !user) return;
    try {
      const payload = JSON.parse(await file.text()) as { format?: string; userId?: string; token?: string };
      if (payload.format !== "studyflow-recovery" || payload.userId !== user.id || !payload.token) throw new Error("invalid");
      setRecoveryFileToken(payload.token);
      setRecoveryFileName(file.name);
      setRecoveryError("");
    } catch {
      setRecoveryFileToken("");
      setRecoveryFileName("");
      setRecoveryError(ru ? "Это не файл восстановления данного профиля." : "Це не файл відновлення цього профілю.");
    }
  };

  const deleteProfile = async (profileId: string, profileName: string) => {
    const accepted = window.confirm(
      ru
        ? `Удалить профиль «${profileName}» и все его локальные данные? Это действие нельзя отменить.`
        : `Видалити профіль «${profileName}» і всі його локальні дані? Цю дію не можна скасувати.`,
    );
    if (!accepted) return;
    setDeletingProfileId(profileId);
    try {
      await deleteUserProfile(profileId);
      forgetUser(profileId);
    } catch (reason) {
      console.error("Delete profile failed", reason);
      window.alert(reason instanceof Error ? reason.message : (ru ? "Не удалось удалить профиль." : "Не вдалося видалити профіль."));
    } finally {
      setDeletingProfileId(null);
    }
  };

  if (!users)
    return <StartupScreen language={language} completed={{data: true, interface: true, profile: false}}/>;
  if (users.length === 0) return <OnboardingPage />;
  if (creatingProfile) return <OnboardingPage />;
  if (!activeUserId && users.length > 0) return (
    <main className="profile-page profile-select-page">
      <header><Logo /><button className="language-toggle profile-language" onClick={() => setLanguage(language === "uk" ? "ru" : "uk")}><Languages size={17} />{language === "uk" ? "UA" : "RU"}</button></header>
      <section className="profile-select-card">
        <span className="eyebrow"><UserRound size={14} />{ru ? "ЛОКАЛЬНЫЕ ПРОФИЛИ" : "ЛОКАЛЬНІ ПРОФІЛІ"}</span>
        <h1>{ru ? "Кто сегодня учится?" : "Хто сьогодні навчається?"}</h1>
        <p>{ru ? "У каждого профиля свои книги, оценки, расписание и настройки." : "Кожен профіль має власні книжки, оцінки, розклад і налаштування."}</p>
        <div className="profile-select-grid">{users.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).map((profile) => <article className={`profile-select-item${defaultUserId === profile.id ? " is-default" : ""}`} key={profile.id}>
          <button className="profile-select-main" disabled={deletingProfileId === profile.id} onClick={async () => { if (!hasAppLock(profile)) markUserUnlocked(profile.id); await selectUser(profile.id); }}><UserAvatar user={profile} className="profile-select-avatar" /><div><strong>{profile.name}</strong><span>{profile.grade} {ru ? "класс" : "клас"}{profile.classLetter ? ` · ${profile.classLetter}` : ""}</span></div><ArrowRight size={18} /></button>
          <button className="profile-select-default" type="button" onClick={() => setDefaultUserId(defaultUserId === profile.id ? null : profile.id)} aria-label={ru ? "Сделать основным профилем" : "Зробити основним профілем"} title={defaultUserId === profile.id ? (ru ? "Основной профиль" : "Основний профіль") : (ru ? "Запускать этот профиль автоматически" : "Запускати цей профіль автоматично")}><Star size={15} fill={defaultUserId === profile.id ? "currentColor" : "none"} /></button>
          <button className="profile-select-delete" type="button" disabled={deletingProfileId === profile.id} onClick={() => void deleteProfile(profile.id, profile.name)} aria-label={ru ? `Удалить профиль ${profile.name}` : `Видалити профіль ${profile.name}`} title={ru ? "Удалить профиль" : "Видалити профіль"}><Trash2 size={16} /></button>
        </article>)}</div>
        <div className="profile-launch-choice"><div><strong>{ru ? "При запуске Studelyx" : "Під час запуску Studelyx"}</strong><small>{ru ? "Заблокированный текущий профиль всегда сразу покажет экран ввода ключа." : "Заблокований поточний профіль завжди одразу покаже екран введення ключа."}</small></div><div className="segmented"><button className={profileLaunchMode === "ask" ? "active" : ""} onClick={() => setProfileLaunchMode("ask")}>{ru ? "Всегда спрашивать" : "Завжди запитувати"}</button><button className={profileLaunchMode === "default" ? "active" : ""} disabled={!defaultUserId} onClick={() => setProfileLaunchMode("default")}>{ru ? "Основной профиль" : "Основний профіль"}</button></div></div>
        <button className="secondary-button profile-add-button" onClick={() => setCreatingProfile(true)}><Plus size={16} />{ru ? "Добавить профиль" : "Додати профіль"}</button>
      </section>
    </main>
  );
  if (!user || !hasAppLock(user))
    return <StartupScreen language={language} completed={{data: true, interface: true, profile: false}}/>;

  const credentialInput = (
    value: string,
    onChange: (value: string) => void,
    autoFocus = false,
  ) =>
    lockType === "pattern" ? (
      <PatternLockInput
        value={value}
        onChange={onChange}
        language={language === "ru" ? "ru" : "uk"}
      />
    ) : (
      <input
        autoFocus={autoFocus}
        type="password"
        inputMode={lockType === "pin" ? "numeric" : undefined}
        autoComplete="current-password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={
          lockType === "pin" ? "••••" : ru ? "Введите пароль" : "Введіть пароль"
        }
        aria-invalid={credentialError}
      />
    );

  return (
    <main className="profile-page profile-unlock-page">
      <div className="profile-glow glow-one" />
      <div className="profile-glow glow-two" />
      <header>
        <Logo />
        <button
          className="language-toggle profile-language"
          onClick={() => setLanguage(language === "uk" ? "ru" : "uk")}
        >
          <Languages size={17} />
          {language === "uk" ? "UA" : "RU"}
        </button>
      </header>
      <motion.section
        className={`profile-unlock-card ${recovery ? "recovery-open" : ""}`}
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 24 }}
      >
        <UserAvatar
          user={user}
          className="profile-unlock-avatar"
          style={{
            background: `linear-gradient(145deg, ${user.accent}, color-mix(in srgb, ${user.accent} 55%, #161525))`,
          }}
        />
        <span className="eyebrow">
          {recovery ? <ShieldQuestion size={14} /> : <LockKeyhole size={14} />}
          {recovery
            ? ru
              ? "Восстановление доступа"
              : "Відновлення доступу"
            : ru
              ? "Studelyx заблокирован"
              : "Studelyx заблоковано"}
        </span>
        <h1>{user.name}</h1>
        {!recovery ? (
          <>
            <p>{lockDescription(lockType, ru)}</p>
            <form className="pin-form profile-direct-pin" onSubmit={unlock}>
              <label>
                <span className="sr-only">{lockType}</span>
                {credentialInput(
                  credential,
                  (value) => {
                    setCredential(value);
                    setCredentialError(false);
                  },
                  true,
                )}
              </label>
              {lockoutSeconds > 0 ? <div className="profile-lockout"><TimerReset size={17} /><div><strong>{ru ? "Слишком много попыток" : "Забагато спроб"}</strong><span>{ru ? `Повторите через ${lockoutSeconds} сек.` : `Повторіть через ${lockoutSeconds} сек.`}</span></div><b>{lockoutSeconds}</b></div> : credentialError && <p>{t("profile.pinError")}{lockout.failures > 0 ? ` · ${Math.max(0, 3 - lockout.failures)} ${ru ? "попытки" : "спроби"}` : ""}</p>}
              <button className="primary-button" disabled={!credential || lockoutSeconds > 0}>
                {t("profile.enter")}
                <ArrowRight size={16} />
              </button>
              {availableRecoveryMethods.length > 0 && (
                <button
                  type="button"
                  className="profile-recovery-link"
                  onClick={() => {
                    setRecoveryMethod(availableRecoveryMethods.includes(user.defaultRecoveryMethod ?? "questions") ? (user.defaultRecoveryMethod ?? "questions") : availableRecoveryMethods[0]);
                    setRecovery(true);
                  }}
                >
                  {ru ? "Забыли ключ?" : "Забули ключ?"}
                </button>
              )}
            </form>
          </>
        ) : (
          <form className="profile-recovery-form" onSubmit={resetCredential}>
            <p>
              {ru
                ? "Выберите доступный способ подтверждения и задайте новый ключ."
                : "Оберіть доступний спосіб підтвердження та створіть новий ключ."}
            </p>
            <div className="recovery-method-switcher">
              <button type="button" className="icon-button" aria-label={ru ? "Предыдущий способ" : "Попередній спосіб"} onClick={() => { const index = availableRecoveryMethods.indexOf(recoveryMethod); setRecoveryMethod(availableRecoveryMethods[(index - 1 + availableRecoveryMethods.length) % availableRecoveryMethods.length]); }}><ArrowLeft size={17} /></button>
              <div><strong>{recoveryMethod === "questions" ? (ru ? "Контрольные вопросы" : "Контрольні запитання") : recoveryMethod === "code" ? (ru ? "Ключ восстановления" : "Ключ відновлення") : (ru ? "Файл восстановления" : "Файл відновлення")}</strong><small>{availableRecoveryMethods.indexOf(recoveryMethod) + 1} / {availableRecoveryMethods.length}</small></div>
              <button type="button" className="icon-button" aria-label={ru ? "Следующий способ" : "Наступний спосіб"} onClick={() => { const index = availableRecoveryMethods.indexOf(recoveryMethod); setRecoveryMethod(availableRecoveryMethods[(index + 1) % availableRecoveryMethods.length]); }}><ArrowRight size={17} /></button>
            </div>
            {recoveryMethod === "questions" ? user.securityQuestions?.map((item, index) => (
              <label key={item.question}>
                <span>{securityQuestionLabel(item.question, language)}</span>
                <input
                  value={answers[index]}
                  onChange={(event) =>
                    setAnswers((items) =>
                      items.map((answer, answerIndex) =>
                        answerIndex === index ? event.target.value : answer,
                      ),
                    )
                  }
                  required
                />
              </label>
            )) : recoveryMethod === "code" ? <label><span>{ru ? "Резервный код восстановления" : "Резервний код відновлення"}</span><input value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value.toUpperCase())} placeholder="SF-XXXXXXXXXXXX" autoComplete="one-time-code" required /></label> : <label className="recovery-file-picker"><span>{ru ? "Файл восстановления" : "Файл відновлення"}</span><input type="file" accept=".json,.studyflow" onChange={(event) => void loadRecoveryFile(event.target.files?.[0])} /><i><FileUp size={18} /><strong>{recoveryFileName || (ru ? "Выбрать сохранённый файл" : "Обрати збережений файл")}</strong></i></label>}
            <label>
              <span>{ru ? "Новый ключ" : "Новий ключ"}</span>
              {credentialInput(newCredential, setNewCredential)}
            </label>
            <label>
              <span>{ru ? "Повторите ключ" : "Повторіть ключ"}</span>
              {credentialInput(confirmation, setConfirmation)}
            </label>
            {recoveryError && <p className="form-error">{recoveryError}</p>}
            <div className="profile-recovery-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setRecovery(false);
                  setRecoveryError("");
                }}
              >
                <ArrowLeft size={15} />
                {ru ? "Назад" : "Назад"}
              </button>
              <button className="primary-button">
                {ru ? "Сменить ключ" : "Змінити ключ"}
                <ArrowRight size={15} />
              </button>
            </div>
          </form>
        )}
      </motion.section>
      <footer>Studelyx · Offline first · 1–11 {ru ? "класс" : "клас"}</footer>
    </main>
  );
}

function lockDescription(type: LockType, ru: boolean) {
  if (type === "password")
    return ru
      ? "Введите пароль, чтобы продолжить."
      : "Введіть пароль, щоб продовжити.";
  if (type === "pattern")
    return ru
      ? "Повторите графический ключ, чтобы продолжить."
      : "Повторіть графічний ключ, щоб продовжити.";
  return ru
    ? "Введите PIN-код, чтобы продолжить."
    : "Введіть PIN-код, щоб продовжити.";
}

function lockHint(type: LockType, ru: boolean) {
  if (type === "password")
    return ru
      ? "Пароль должен содержать минимум 6 символов."
      : "Пароль має містити щонайменше 6 символів.";
  if (type === "pattern")
    return ru
      ? "Выберите минимум 4 разные точки."
      : "Оберіть щонайменше 4 різні точки.";
  return ru ? "PIN должен содержать 4–8 цифр." : "PIN має містити 4–8 цифр.";
}
