import { Switch } from '../components/Switch'
import { ScrollCatalog } from '../components/ScrollCatalog'
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { SubjectEditorDialog, type SubjectDraft } from "../components/SubjectEditorDialog";
import { SubjectWorkspace } from "../components/SubjectWorkspace";
import {subjectOverview, sortSubjectOverviews, type SubjectSort} from "../services/subjectOverview";
import "./SubjectCatalog.css";
import { PageHeader } from "../components/PageHeader";
import { SubjectIcon } from "../components/SubjectIcon";
import { subjectAvailableForGrade } from "../data/seed";
import { db } from "../database/db";
import { subjectName, useTranslation } from "../i18n";
import { useAppStore } from "../store/useAppStore";
import { GRADE_KINDS, gradeKindLabel, weightedGradeAverage } from "../services/grades";
import type { GradeKind, Language, Subject } from "../types";
import { pruneNotificationHistory } from "../services/notificationHistory";
import { offerUndoDelete } from "../services/undoDelete";
import { moveToTrash } from "../services/trash";

const GRADE_PAGE_SIZE = 7;

export function SubjectsPage() {
  const { t, language } = useTranslation();
  const navigate = useNavigate();
  const userId = useAppStore((state) => state.userId)!;
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Subject | null>(null);
  const [params] = useSearchParams();
  const [showHidden, setShowHidden] = useState(false);
  const [sort,setSort]=useState<SubjectSort>("name"),[onlyDebts,setOnlyDebts]=useState(false);
  const [gradePage, setGradePage] = useState(1);
  const [gradeBusy,setGradeBusy]=useState(false),[gradeError,setGradeError]=useState("");
  const gradePending=useRef(false);
  const data = useLiveQuery(
    async () => ({
      subjects: (await db.subjects.toArray()).filter(
        (subject) => !subject.userId || subject.userId === userId,
      ),
      books: await db.books.where("userId").equals(userId).toArray(),
      answers: await db.answers.where("userId").equals(userId).toArray(),
      homework: await db.homework.where("userId").equals(userId).toArray(),
      lessons: await db.scheduleLessons
        .where("userId")
        .equals(userId)
        .toArray(),
      grades: await db.grades.where("userId").equals(userId).toArray(),
      user: await db.users.get(userId),
      settings: await db.settings.where("userId").equals(userId).first(),
    }),
    [userId],
  );
  const gradeTarget=data?.subjects.find(subject=>subject.id===params.get("subject"))??null;
  const grade = data?.user?.grade ?? 8;
  const hidden = data?.settings?.hiddenSubjectIds ?? [];
  const gradeSubjects =
    data?.subjects.filter(
      (subject) => subjectAvailableForGrade(subject, grade),
    ) ?? [];
  const visibleSubjects = gradeSubjects.filter(
    (subject) => showHidden || !hidden.includes(subject.id),
  );

  const hideSubject = async (subjectId: string, custom?: boolean) => {
    if (!data?.settings) return;
    const linked = await db.notebooks.where('[userId+subjectId]').equals([userId,subjectId]).count() > 0 ||
      data.books.some((item) => item.subjectId === subjectId) ||
      data.answers.some((item) => item.subjectId === subjectId) ||
      data.homework.some((item) => item.subjectId === subjectId) ||
      data.lessons.some((item) => item.subjectId === subjectId);
    const message = linked
      ? language === "ru"
        ? "Предмет используется в книгах, заданиях или расписании. Скрыть его, сохранив связанные данные?"
        : "Предмет використовується у книжках, завданнях або розкладі. Приховати його, зберігши пов’язані дані?"
      : language === "ru"
        ? "Убрать этот предмет из списка?"
        : "Прибрати цей предмет зі списку?";
    if (!confirm(message)) return;
    const subject = data.subjects.find((item) => item.id === subjectId);
    if (custom && !linked) {
      await moveToTrash(userId, 'subjects', [subjectId], subjectName(subject, language), language);
    } else {
      await db.settings.update(data.settings.id, {
        hiddenSubjectIds: [...new Set([...hidden, subjectId])],
      });
      offerUndoDelete({
        message: language === "ru" ? "Предмет скрыт" : "Предмет приховано",
        undo: async () => {
          await db.settings.update(data.settings!.id, {
            hiddenSubjectIds: hidden,
          });
        },
      });
    }
  };

  const restoreSubject = async (subjectId: string) => {
    if (!data?.settings) return;
    await db.settings.update(data.settings.id, {
      hiddenSubjectIds: hidden.filter((id) => id !== subjectId),
    });
  };

  const deleteGrade = async (entry: NonNullable<typeof data>["grades"][number]) => {
    try {await moveToTrash(userId, "grades", [entry.id], `${language === "ru" ? "Оценка" : "Оцінка"}: ${entry.value}`, language)}
    catch(reason){setGradeError(reason instanceof Error?reason.message:String(reason))}
  };

  const saveSubject = async (value: SubjectDraft, target?: Subject) => {
    if (!value.nameUk.trim() || !value.nameRu.trim()) throw new Error(language === "ru" ? "Введите название предмета" : "Введіть назву предмета");
    if (target) {
      if (!data?.subjects.some(subject => subject.id === target.id)) throw new Error(language === "ru" ? "Предмет недоступен" : "Предмет недоступний");
      await db.subjects.update(target.id, value);
    } else {
      await db.subjects.add({
        ...value, id: `custom-${userId}-${crypto.randomUUID()}`, userId, custom: true,
        booksCount: 0, answersCount: 0, minGrade: grade, maxGrade: grade,
      });
    }
  };

  const addGrade = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!gradeTarget || gradePending.current || useAppStore.getState().userId!==userId) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const value = Number(form.get("value"));
    if (!Number.isInteger(value) || value < 1 || value > 12) return;
    const gradeId = crypto.randomUUID();
    const gradeDate = String(form.get("date")) || new Date().toISOString().slice(0, 10);
    gradePending.current=true;setGradeBusy(true);setGradeError("");
    try {
    await db.transaction('rw',db.grades,db.notificationHistory,async()=>{
    if(useAppStore.getState().userId!==userId) throw new Error(language==='ru'?'Профиль изменён':'Профіль змінено');
    await db.grades.add({
      id: gradeId,
      userId,
      subjectId: gradeTarget.id,
      value,
      date: gradeDate,
      note: String(form.get("note") ?? "").trim() || undefined,
      kind: String(form.get("kind") || "regular") as GradeKind,
      weight: Number(form.get("weight") || 1) as 1 | 2 | 3 | 4,
      createdAt: new Date().toISOString(),
    });
    await db.notificationHistory.add({
      id:crypto.randomUUID(),read:false,createdAt:new Date().toISOString(),
      userId,
      type: "grade",
      title: language === "ru" ? `Получена оценка: ${value}` : `Отримано оцінку: ${value}`,
      body: subjectName(gradeTarget, language),
      sourceKey: `${userId}:grade:${gradeId}`,
      actionPath: "/subjects?subject="+encodeURIComponent(gradeTarget.id)+"&journal=1",
    });
    if(useAppStore.getState().userId!==userId) throw new Error(language==='ru'?'Профиль изменён':'Профіль змінено');
    });
    window.dispatchEvent(new CustomEvent("studelyx:sound", { detail: { tone: "success" } }));
    void pruneNotificationHistory(userId).catch(()=>{/* The grade and its receipt are already committed. Retention can retry later. */});
    formElement.reset();
    setGradePage(1);
    } catch(reason) {setGradeError(reason instanceof Error?reason.message:String(reason))}
    finally {gradePending.current=false;setGradeBusy(false)}
  };

  const selectedGrades = (data?.grades ?? [])
    .filter((entry) => entry.subjectId === gradeTarget?.id)
    .sort((a, b) => `${b.date}${b.createdAt}`.localeCompare(`${a.date}${a.createdAt}`));
  const gradePageCount = Math.max(1, Math.ceil(selectedGrades.length / GRADE_PAGE_SIZE));
  const pagedSelectedGrades = selectedGrades.slice((gradePage - 1) * GRADE_PAGE_SIZE, gradePage * GRADE_PAGE_SIZE);

  useEffect(() => {
    if (gradePage > gradePageCount) setGradePage(gradePageCount);
  }, [gradePage, gradePageCount]);

  const selectedSubject = data?.subjects.find(subject => subject.id === params.get("subject"));
  const gradeContent=<section className="subject-inline-journal card" id="subject-grades"><header><h2>{language==="ru"?"Дневник оценок":"Щоденник оцінок"}</h2><p>{language==="ru"?"Оценки и записи только по этому предмету":"Оцінки й записи лише з цього предмета"}</p></header>
        {gradeError&&<p role="alert">{gradeError}</p>}
        <form className="grade-entry-form" onSubmit={addGrade} aria-busy={gradeBusy}>
          <label><span>{language === "ru" ? "Оценка" : "Оцінка"}</span><select name="value" defaultValue="12">{Array.from({ length: 12 }, (_, index) => 12 - index).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label><span>{language === "ru" ? "Дата" : "Дата"}</span><div className="date-input"><CalendarDays size={15} /><input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></div></label>
          <label><span>{language === "ru" ? "Тип работы" : "Тип роботи"}</span><select name="kind" defaultValue="regular">{GRADE_KINDS.map(({ kind }) => <option value={kind} key={kind}>{gradeKindLabel(kind, language)}</option>)}</select></label>
          <label><span>{language === "ru" ? "Важность" : "Важливість"}</span><select name="weight" defaultValue="1"><option value="1">×1 · {language === "ru" ? "обычная" : "звичайна"}</option><option value="2">×2 · {language === "ru" ? "важная" : "важлива"}</option><option value="3">×3 · {language === "ru" ? "контрольная" : "контрольна"}</option><option value="4">×4 · {language === "ru" ? "итоговая" : "підсумкова"}</option></select></label>
          <label className="span-2"><span>{language === "ru" ? "Заметка (необязательно)" : "Нотатка (необов’язково)"}</span><input name="note" placeholder={language === "ru" ? "Например, контрольная работа" : "Наприклад, контрольна робота"} /></label>
          <button className="primary-button span-2" disabled={gradeBusy}><Plus size={15} />{language === "ru" ? "Добавить оценку" : "Додати оцінку"}</button>
        </form>
        <div className="subject-grade-journal">
          {pagedSelectedGrades.map((entry) => <article key={entry.id}><strong>{entry.value}</strong><div><span>{new Intl.DateTimeFormat(language === "uk" ? "uk-UA" : "ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${entry.date}T12:00:00`))}</span><em>{gradeKindLabel(entry.kind, language)} · ×{entry.weight ?? 1}</em>{entry.note && <small>{entry.note}</small>}</div><button className="icon-button" type="button" onClick={() => void deleteGrade(entry)} aria-label={language === "ru" ? "Удалить оценку" : "Видалити оцінку"}><Trash2 size={15} /></button></article>)}
          {!selectedGrades.length && <p>{language === "ru" ? "Оценок пока нет." : "Оцінок поки немає."}</p>}
        </div>
        {gradePageCount > 1 && <nav className="grade-pagination"><button type="button" disabled={gradePage === 1} onClick={() => setGradePage((page) => Math.max(1, page - 1))}><ChevronLeft size={15} /></button><span>{gradePage} / {gradePageCount}</span><button type="button" disabled={gradePage === gradePageCount} onClick={() => setGradePage((page) => Math.min(gradePageCount, page + 1))}><ChevronRight size={15} /></button></nav>}

  </section>;
  return (
    <div className="subjects-page">
      {selectedSubject ? <SubjectWorkspace subject={selectedSubject} userId={userId} language={language} onEdit={() => setEditTarget(selectedSubject)} gradeContent={gradeContent} onGrades={() => document.getElementById("subject-grades")?.scrollIntoView({block:"start",behavior:"auto"})} /> : <>
      <PageHeader
        eyebrow={`Studelyx · ${grade}`}
        title={t("subjects.title")}
        subtitle={
          language === "ru"
            ? `Показаны предметы и курсы для ${grade} класса`
            : `Показано предмети й курси для ${grade} класу`
        }
        actions={
          <>
            {hidden.length > 0 && (
              <button className="secondary-button" onClick={() => setShowHidden((value) => !value)}>
                {showHidden ? <EyeOff size={16} /> : <Eye size={16} />}
                {showHidden
                  ? (language === "ru" ? "Свернуть скрытые" : "Згорнути приховані")
                  : (language === "ru" ? "Показать скрытые" : "Розгорнути приховані")}
              </button>
            )}
            <button className="primary-button" onClick={() => setAddOpen(true)}>
              <Plus size={16} />
              {language === "ru" ? "Добавить предмет" : "Додати предмет"}
            </button>
          </>
        }
      />
      <div className="subject-catalog-note">
        <Eye size={15} />
        <span>
          {language === "ru"
            ? "Лишние предметы других классов скрыты автоматически. Курсы по выбору можно убрать вручную."
            : "Зайві предмети інших класів приховано автоматично. Курси за вибором можна прибрати вручну."}
        </span>
      </div>
      <div className="subject-catalog-filters"><label>{language==="ru"?"Порядок предметов":"Порядок предметів"}<select value={sort} onChange={e=>setSort(e.target.value as SubjectSort)}><option value="name">{language==="ru"?"По названию":"За назвою"}</option><option value="debts">{language==="ru"?"Больше долгов":"Більше боргів"}</option><option value="grades">{language==="ru"?"Лучше оценки":"Кращі оцінки"}</option><option value="progress">{language==="ru"?"Больше прочитано":"Більше прочитано"}</option></select></label><label className="subject-debt-toggle"><Switch checked={onlyDebts} onChange={e=>setOnlyDebts(e.target.checked)}/>{language==="ru"?"Только с долгами":"Лише з боргами"}</label></div>
      <ScrollCatalog className="subject-grid" effect={data?.settings?.reducedMotion ? undefined : data?.settings?.dashboardCanvas?.cards?.scrollEffect} label={t("subjects.title")}>
        {sortSubjectOverviews(visibleSubjects.map(subject=>subjectOverview(subject,data!)).filter(row=>!onlyDebts||row.debts>0),sort,language==="ru").map((summary) => {
          const {subject}=summary;
          const isHidden = hidden.includes(subject.id);
          const books =
            data?.books.filter((book) => book.subjectId === subject.id) ?? [];
          const answers =
            data?.answers.filter((answer) => answer.subjectId === subject.id) ??
            [];
          const activity = [
            ...books.map((book) => book.lastOpenedAt),
            ...answers.map((answer) => answer.viewedAt),
          ]
            .filter(Boolean)
            .sort()
            .at(-1);
          const subjectGrades = data?.grades.filter((entry) => entry.subjectId === subject.id) ?? [];
          const gradeAverage = weightedGradeAverage(subjectGrades);
          const strongResult = subjectGrades.length >= 3 && gradeAverage >= 10;
          return (
            <article className={`subject-card-wrap${isHidden ? " subject-hidden-preview" : ""}${strongResult ? " subject-strong-result" : ""}`} key={subject.id}>
              <button
                className="subject-card"
                onClick={() => navigate(`/subjects?subject=${encodeURIComponent(subject.id)}`)}
              >
                <span
                  className="subject-icon"
                  style={{
                    color: subject.color,
                    background: `color-mix(in srgb, ${subject.color} 15%, transparent)`,
                  }}
                >
                  <SubjectIcon name={subject.icon} size={23} />
                </span>
                <ArrowUpRight className="subject-arrow" size={18} />
                <h2>{subjectName(subject, language)}</h2>
                <div className="subject-counts">
                  <span>{countLabel(books.length, language, "book")}</span>
                  <i />
                  <span>{countLabel(answers.length, language, "answer")}</span>
                </div>
                <p className="subject-card-teachers">{summary.teachers.join(", ") || (language==="ru"?"Учитель пока не указан":"Учителя ще не вказано")}</p>
                <div className="subject-card-summary"><span>{language==="ru"?"Долги":"Борги"}: {summary.debts}</span><span>{summary.progress}% {language==="ru"?"прочитано":"прочитано"}</span></div>
                <div className="subject-activity">
                  <Clock3 size={13} />
                  {activity
                    ? new Intl.DateTimeFormat(
                        language === "uk" ? "uk-UA" : "ru-RU",
                        { day: "numeric", month: "short" },
                      ).format(new Date(activity))
                    : t("subjects.noActivity")}
                </div>
                {strongResult && <span className="subject-strong-badge"><Star size={12} />{language === "ru" ? "Стабильно отлично" : "Стабільно відмінно"}</span>}
              </button>
              <button
                className="subject-remove"
                onClick={() => isHidden ? restoreSubject(subject.id) : hideSubject(subject.id, subject.custom)}
                title={
                  isHidden
                    ? (language === "ru" ? "Вернуть предмет" : "Повернути предмет")
                    : (language === "ru" ? "Убрать предмет" : "Прибрати предмет")
                }
                aria-label={
                  isHidden
                    ? (language === "ru" ? "Вернуть предмет" : "Повернути предмет")
                    : (language === "ru" ? "Убрать предмет" : "Прибрати предмет")
                }
              >
                {isHidden ? <Eye size={15} /> : <Trash2 size={15} />}
              </button>
              {!isHidden && (
                <button
                  className="subject-edit"
                  onClick={() => setEditTarget(subject)}
                  title={language === "ru" ? "Редактировать" : "Редагувати"}
                  aria-label={language === "ru" ? "Редактировать" : "Редагувати"}
                >
                  <Pencil size={15} />
                </button>
              )}
              {!isHidden && <button className="subject-grade-action" onClick={() => navigate(`/subjects?subject=${encodeURIComponent(subject.id)}&journal=1`)} title={language === "ru" ? "Оценки" : "Оцінки"}><span>{language==="ru"?"Оценки":"Оцінки"}: {subjectGrades.length ? gradeAverage.toFixed(1) : "—"}</span></button>}
            </article>
          );
        })}
      </ScrollCatalog>
      </>}
      {addOpen && <SubjectEditorDialog language={language} onClose={() => setAddOpen(false)} onSave={value => saveSubject(value)} />}

  {editTarget && <SubjectEditorDialog key={editTarget.id} subject={editTarget} language={language} onClose={() => setEditTarget(null)} onSave={value => saveSubject(value, editTarget)} />}
    </div>
  );
}

function countLabel(
  count: number,
  language: Language,
  type: "book" | "answer",
) {
  const forms =
    language === "ru"
      ? type === "book"
        ? ["учебник", "учебника", "учебников"]
        : ["ответ", "ответа", "ответов"]
      : type === "book"
        ? ["підручник", "підручники", "підручників"]
        : ["відповідь", "відповіді", "відповідей"];
  const mod10 = count % 10;
  const mod100 = count % 100;
  const form =
    mod10 === 1 && mod100 !== 11
      ? forms[0]
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? forms[1]
        : forms[2];
  return `${count} ${form}`;
}
