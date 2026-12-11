import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, CalendarDays, Check, GraduationCap, PartyPopper, RotateCcw, Sparkles, Sigma, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { db } from "../database/db";
import { subjectAvailableForGrade } from "../data/seed";
import { subjectName } from "../i18n";
import { academicYearStartForDate, canStartNextAcademicYear, gradeTransitionTarget, semesterStatus } from "../services/academicYear";
import { applyAcademicTransition, KEEP_ALL, type AcademicRetention } from "../services/academicTransition";
import type { AcademicYearRecord, Language } from "../types";
import './ProfileEducation.css';

type Retention = AcademicRetention;
const DEFAULT_RETENTION = KEEP_ALL;

export function AcademicYearExperience({ userId, language }: { userId: string; language: Language }) {
  const data = useLiveQuery(async () => ({
    user: await db.users.get(userId),
    settings: await db.settings.where("userId").equals(userId).first(),
    events: await db.schoolEvents.where("userId").equals(userId).toArray(),
    subjects: (await db.subjects.toArray()).filter((subject) => !subject.userId || subject.userId === userId),
  }), [userId]);
  const [manualOpen, setManualOpen] = useState(false);
  const [dismissedAuto, setDismissedAuto] = useState(false);
  const [semesterOpen, setSemesterOpen] = useState(false);
  const [step, setStep] = useState<"intro" | "setup" | "done">("intro");
  const [retention, setRetention] = useState<Retention>(DEFAULT_RETENTION);
  const [classLetter, setClassLetter] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedNewSubjectIds, setSelectedNewSubjectIds] = useState<string[]>([]);
  const [mode, setMode] = useState<'promote' | 'repeat'>('promote');
  const [draft, setDraft] = useState<{ grade: number; year: number }>();
  const [completed, setCompleted] = useState<AcademicYearRecord>();
  const [error, setError] = useState('');
  const wizardRef = useRef<HTMLElement>(null);
  const ru = language === "ru";
  const now = useMemo(() => new Date(), []);
  const autoTarget = data ? gradeTransitionTarget(now, data.events, data.settings) : undefined;
  const storedYear = data?.settings?.academicYearStartYear ?? academicYearStartForDate(now);
  const manualTransitionAllowed = canStartNextAcademicYear(storedYear, now);
  const open = (Boolean(autoTarget) && !dismissedAuto) || manualOpen || step !== 'intro';
  const targetYear = (draft?.year ?? storedYear) + 1;

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => wizardRef.current?.querySelector<HTMLButtonElement>('button')?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        event.preventDefault(); setDismissedAuto(true); setManualOpen(false); setStep('intro'); setDraft(undefined); setError('');
      }
      if (event.key !== 'Tab') return;
      const elements = [...(wizardRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]') ?? [])];
      const first = elements[0], last = elements.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('keydown', onKey); if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [open, saving]);

  useEffect(() => {
    const handler = () => {
      if (!manualTransitionAllowed || saving || open) return;
      setManualOpen(true);
      setStep("intro");
      setRetention(DEFAULT_RETENTION);
      setDraft(undefined);
      setCompleted(undefined);
      setMode('promote');
      setError('');
    };
    window.addEventListener("studyflow:open-grade-transition", handler);
    return () => window.removeEventListener("studyflow:open-grade-transition", handler);
  }, [manualTransitionAllowed, saving, open]);

  useEffect(() => {
    if (!data?.settings) return;
    const status = semesterStatus(new Date(), data.events);
    const key = `${status.year}:2`;
    if (status.semester === 2 && !status.activeVacation && !status.isSummer && data.settings.lastSemesterCelebratedKey !== key) setSemesterOpen(true);
  }, [data]);

  if (!data?.user || !data.settings) return null;
  const user = data.user;
  const settings = data.settings;
  const fromGrade = draft?.grade ?? user.grade;
  const repeat = mode === 'repeat' || fromGrade >= 11;
  const toGrade = repeat ? fromGrade : fromGrade + 1;
  const newSubjects = data.subjects.filter((subject) =>
    subjectAvailableForGrade(subject, toGrade) && !subjectAvailableForGrade(subject, fromGrade),
  );
  const prepareSetup = () => {
    setDraft({ grade: user.grade, year: storedYear });
    setClassLetter(user.classLetter ?? '');
    setError('');
    setSelectedNewSubjectIds(newSubjects.filter((subject) => !subject.optional).map((subject) => subject.id));
    setStep("setup");
  };
  const closeWizard = () => { if (saving) return; setDismissedAuto(true); setManualOpen(false); setStep("intro"); setDraft(undefined); setError(''); };

  async function finishSemesterGreeting() {
    const status = semesterStatus(new Date(), data!.events);
    await db.settings.update(settings.id, { lastSemesterCelebratedKey: `${status.year}:2` });
    setSemesterOpen(false);
  }

  async function applyTransition() {
    if (saving || !draft) return;
    setSaving(true);
    setError('');
    try {
      const result = await applyAcademicTransition({ userId, expectedGrade: draft.grade, expectedYear: draft.year, mode: repeat ? 'repeat' : 'promote', classLetter, retention, selectedNewSubjectIds });
      setCompleted(result);
      setStep("done");
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'transition-stale'
        ? (ru ? 'Профиль уже изменился в другом окне. Закройте мастер и откройте его заново.' : 'Профіль уже змінився в іншому вікні. Закрийте майстер і відкрийте його знову.')
        : (ru ? 'Не удалось начать учебный год. Изменения не сохранены — повторите попытку.' : 'Не вдалося розпочати навчальний рік. Зміни не збережено — спробуйте ще раз.'));
    } finally { setSaving(false); }
  }

  const options: Array<{ key: keyof Retention; icon: typeof BookOpen; title: string; note: string }> = [
    { key: "books", icon: BookOpen, title: ru ? "Старые учебники" : "Старі підручники", note: ru ? "Книги, прогресс и файлы PDF" : "Книжки, прогрес і файли PDF" },
    { key: "gdz", icon: Sigma, title: ru ? "Подключённые ГДЗ" : "Підключені ГДЗ", note: ru ? "Источники останутся, связи можно очистить" : "Джерела залишаться, зв’язки можна очистити" },
    { key: "materials", icon: Sparkles, title: ru ? "Закладки и материалы" : "Закладки й матеріали", note: ru ? "Избранное, заметки и история" : "Обране, нотатки та історія" },
    { key: "homework", icon: Check, title: ru ? "Домашние задания" : "Домашні завдання", note: ru ? "Сохранить задания прошлого года" : "Зберегти завдання минулого року" },
    { key: "schedule", icon: CalendarDays, title: ru ? "Расписание и события" : "Розклад і події", note: ru ? "Оставить уроки и старый календарь" : "Залишити уроки та старий календар" },
  ];

  return <>
    <AnimatePresence>
      {semesterOpen && <motion.div className="academic-celebration-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.section initial={{ opacity: 0, y: 24, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 280, damping: 24 }}>
          <div className="semester-orbit"><Sparkles /><span>2</span></div>
          <span className="eyebrow">{ru ? "НОВАЯ ГЛАВА" : "НОВИЙ РОЗДІЛ"}</span>
          <h2>{ru ? "Начался второй семестр" : "Розпочався другий семестр"}</h2>
          <p>{ru ? "Половина учебного года позади. Studelyx уже переключил календарь и продолжит считать дни до ближайших каникул." : "Половина навчального року позаду. Studelyx уже перемкнув календар і продовжить рахувати дні до найближчих канікул."}</p>
          <button className="primary-button" onClick={finishSemesterGreeting}>{ru ? "Продолжить" : "Продовжити"}<ArrowRight size={16} /></button>
        </motion.section>
      </motion.div>}
    </AnimatePresence>
    <AnimatePresence>
      {open && <motion.div className="academic-year-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.section ref={wizardRef} role="dialog" aria-modal="true" aria-label={ru ? 'Новый учебный год' : 'Новий навчальний рік'} className="academic-year-wizard" initial={{ opacity: 0, y: 22, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: .24, ease: [0.22, 1, 0.36, 1] }}>
          <button className="icon-button academic-year-close" disabled={saving} onClick={closeWizard} aria-label={ru ? "Закрыть" : "Закрити"}><X size={19} /></button>
          {step === "intro" && <div className="academic-year-intro">
            <motion.div className="grade-transition-visual" initial={{ scale: .9 }} animate={{ scale: 1 }}><span>{fromGrade}</span><motion.i animate={{ x: [0, 7, 0] }} transition={{ repeat: Infinity, duration: 1.5 }}><ArrowRight /></motion.i><strong>{toGrade}</strong></motion.div>
            <span className="eyebrow"><PartyPopper size={14} />{ru ? "НОВЫЙ УЧЕБНЫЙ ГОД" : "НОВИЙ НАВЧАЛЬНИЙ РІК"}</span>
            <h2>{ru ? 'Как продолжим учёбу?' : 'Як продовжимо навчання?'}</h2>
            <p>{targetYear}/{targetYear + 1} · {ru ? 'Укажите ваш класс на новый год. Приложение не принимает решение о переводе.' : 'Вкажіть ваш клас на новий рік. Застосунок не ухвалює рішення про переведення.'}</p>
            <div className="academic-mode-options" role="group" aria-label={ru ? 'Выбор класса' : 'Вибір класу'}>
              <button type="button" disabled={fromGrade >= 11} aria-pressed={!repeat} onClick={() => setMode('promote')}><GraduationCap size={23} /><strong>{ru ? 'Следующий класс' : 'Наступний клас'}</strong><small>{fromGrade >= 11 ? (ru ? 'Выбран последний доступный класс' : 'Обрано останній доступний клас') : `${fromGrade} → ${fromGrade + 1}`}</small></button>
              <button type="button" aria-pressed={repeat} onClick={() => setMode('repeat')}><RotateCcw size={23} /><strong>{ru ? 'Остаться в том же классе' : 'Залишитися в тому самому класі'}</strong><small>{ru ? 'Повторный учебный год, все данные сохранятся' : 'Повторний навчальний рік, усі дані збережуться'}</small></button>
            </div>
            <button className="primary-button" onClick={prepareSetup}>{ru ? "Настроить новый год" : "Налаштувати новий рік"}<ArrowRight size={16} /></button>
          </div>}
          {step === "setup" && <div className="academic-year-setup">
            <header><div><span className="eyebrow">{targetYear}/{targetYear + 1} · {toGrade} {ru ? 'класс' : 'клас'}</span><h2>{repeat ? (ru ? 'Продолжим в том же классе' : 'Продовжимо в тому самому класі') : (ru ? 'Что оставить?' : 'Що залишити?')}</h2><p>{ru ? 'История перехода будет видна только вам.' : 'Історія переходу буде видима лише вам.'}</p></div></header>
            {repeat ? <p className="academic-repeat-note"><Check size={22} />{ru ? 'Все учебники, ответы, заметки, задания, расписание, оценки и достижения останутся. Изменятся только учебный год и, если укажете, буква класса.' : 'Усі підручники, відповіді, нотатки, завдання, розклад, оцінки й досягнення залишаться. Зміняться лише навчальний рік і, якщо вкажете, літера класу.'}</p> : <>
              <div className="academic-retention-list">{options.map(({ key, icon: Icon, title, note }) => <button disabled={saving} key={key} aria-pressed={retention[key]} className={retention[key] ? "active" : ""} onClick={() => setRetention((value) => ({ ...value, [key]: !value[key] }))}><span><Icon size={18} /></span><div><strong>{title}</strong><small>{note}</small></div><i>{retention[key] && <Check size={15} />}</i></button>)}</div>
              {Object.values(retention).some(value => !value) && <p className="academic-clear-warning" role="alert">{ru ? 'Выключенные категории попадут в корзину. Их можно восстановить; отмена очистки не меняет класс и учебный год.' : 'Вимкнені категорії потраплять до кошика. Їх можна відновити; скасування очищення не змінює клас та навчальний рік.'}</p>}
            </>}
            {newSubjects.length > 0 && <section className="academic-new-subjects">
              <div><span className="eyebrow"><GraduationCap size={13} />{ru ? `НОВЫЕ ПРЕДМЕТЫ ${toGrade} КЛАССА` : `НОВІ ПРЕДМЕТИ ${toGrade} КЛАСУ`}</span><p>{ru ? "Выберите, какие предметы сразу показать в новом учебном году." : "Оберіть, які предмети одразу показати в новому навчальному році."}</p></div>
              <div>{newSubjects.map((subject) => { const selected = selectedNewSubjectIds.includes(subject.id); return <button type="button" key={subject.id} className={selected ? "active" : ""} onClick={() => setSelectedNewSubjectIds((ids) => selected ? ids.filter((id) => id !== subject.id) : [...ids, subject.id])}><i style={{ background: subject.color }} /> <span>{subjectName(subject, language)}</span>{subject.optional && <small>{ru ? "по выбору" : "за вибором"}</small>}<b>{selected && <Check size={14} />}</b></button>; })}</div>
            </section>}
            <label className="academic-letter"><span>{ru ? "Буква класса" : "Літера класу"}</span><input disabled={saving} value={classLetter} onChange={(event) => setClassLetter(event.target.value.slice(0, 4))} placeholder={ru ? "Например, А" : "Наприклад, А"} /></label>
            {error && <p className="academic-error" role="alert">{error}</p>}
            <footer><button className="secondary-button" disabled={saving} onClick={() => { setDraft(undefined); setStep("intro"); }}>{ru ? "Назад" : "Назад"}</button><button className="primary-button" disabled={saving} onClick={applyTransition}>{saving ? (ru ? "Подготавливаем…" : "Готуємо…") : repeat ? (ru ? 'Начать год в том же классе' : 'Розпочати рік у тому самому класі') : (ru ? `Перейти в ${toGrade} класс` : `Перейти в ${toGrade} клас`)}<GraduationCap size={16} /></button></footer>
          </div>}
          {step === "done" && completed && <div className="academic-year-done" role="status"><motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}><Check size={34} /></motion.div><h2>{ru ? `${completed.toGrade} класс готов` : `${completed.toGrade} клас готовий`}</h2><p>{completed.toYear}/{completed.toYear + 1} · {completed.mode === 'repeat' ? (ru ? 'Тот же класс. Все ваши учебные данные сохранены.' : 'Той самий клас. Усі ваші навчальні дані збережено.') : (ru ? 'Новый учебный год настроен.' : 'Новий навчальний рік налаштовано.')}</p><button className="primary-button" onClick={closeWizard}>{ru ? "Начать учебный год" : "Розпочати навчальний рік"}<ArrowRight size={16} /></button></div>}
        </motion.section>
      </motion.div>}
    </AnimatePresence>
  </>;
}
