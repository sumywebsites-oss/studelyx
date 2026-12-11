import { Switch } from '../components/Switch'
import { useLiveQuery } from "dexie-react-hooks";
import {
  Layers3,
  BriefcaseBusiness,
  Cake,
  ImagePlus,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserRound,
  UsersRound,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { FormColorPicker } from "../components/FormColorPicker";
import { PageHeader } from "../components/PageHeader";
import { db } from "../database/db";
import { subjectName, useTranslation } from "../i18n";
import { searchScore } from "../services/search";
import { moveToTrash } from "../services/trash";
import { useAppStore } from "../store/useAppStore";
import { SubjectIcon } from "../components/SubjectIcon";
import { displayPosition, knownPosition, schoolPositions, teacherCategories } from "./teacherDirectory";
import "./teacherDirectory.css";
import type { Subject, Teacher } from "../types";

const colors = [
  "#7c6cf2",
  "#2f9dde",
  "#36b58b",
  "#e6a738",
  "#df6483",
  "#9a6fe0",
];

export function TeachersPage({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const { language } = useTranslation();
  const ru = language === "ru";
  const userId = useAppStore((state) => state.userId)!;
  const [params] = useSearchParams();
  const selectedId = params.get("teacher");
  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [subjectPickerQuery, setSubjectPickerQuery] = useState("");
  const [editing, setEditing] = useState<Teacher | "new" | null>(null);
  const [viewing, setViewing] = useState<Teacher | null>(null);
  const [defaultSubject, setDefaultSubject] = useState("");
  const [assigning, setAssigning] = useState<Subject | null>(null);
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignError, setAssignError] = useState("");
  const [photoDraft, setPhotoDraft] = useState("");
  const data = useLiveQuery(
    async () => ({
      teachers: await db.teachers.where("userId").equals(userId).toArray(),
      lessons: await db.scheduleLessons
        .where("userId")
        .equals(userId)
        .toArray(),
      subjects: (await db.subjects.toArray()).filter(subject => !subject.userId || subject.userId === userId),
    }),
    [userId],
  );
  useEffect(() => {
    if (!data) return;
    const known = new Set(
      data.teachers.map((item) => item.fullName.trim().toLocaleLowerCase()),
    );
    const names = [
      ...new Set(
        data.lessons.map((item) => item.teacher.trim()).filter(Boolean),
      ),
    ].filter((name) => !known.has(name.toLocaleLowerCase()));
    if (!names.length) return;
    const now = new Date().toISOString();
    void db.teachers.bulkAdd(
      names.map((name, index) => ({
        id: crypto.randomUUID(),
        userId,
        fullName: name,
        position: "",
        photoUrl: "",
        subjectIds: [
          ...new Set(
            data.lessons
              .filter(
                (lesson) =>
                  lesson.teacher.trim().toLocaleLowerCase() ===
                  name.toLocaleLowerCase(),
              )
              .map((lesson) => lesson.subjectId),
          ),
        ],
        classroom:
          data.lessons.find(
            (lesson) =>
              lesson.teacher.trim().toLocaleLowerCase() ===
              name.toLocaleLowerCase(),
          )?.classroom ?? "",
        email: "",
        phone: "",
        note: "",
        color: colors[(data.teachers.length + index) % colors.length],
        createdAt: now,
        updatedAt: now,
      })),
    );
  }, [data, userId]);
  const teachers = useMemo(
    () =>
      (data?.teachers ?? [])
        .filter(
          (item) =>
            (!query.trim() ||
              searchScore(
                `${item.fullName} ${displayPosition(item.position, ru)} ${item.classroom} ${item.email} ${item.phone} ${item.note} ${(item.subjectIds ?? [])
                  .map((id) =>
                    subjectName(
                      data?.subjects.find((subject) => subject.id === id),
                      language,
                    ),
                  )
                  .join(" ")}`,
                query,
              ) > 0),
        )
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data, language, query, ru],
  );
  const categories = useMemo(() => teacherCategories(data?.subjects ?? [], teachers, subjectId), [data, teachers, subjectId]);
  const visibleCount = new Set(categories.flatMap(category => category.teachers.map(teacher => teacher.id))).size;
  const originalRole = editing && editing !== "new" ? editing.position ?? "" : schoolPositions[0].uk;
  const openEditor = (teacher: Teacher | "new", preset = subjectId) => {
    setDefaultSubject(preset);
    setPhotoDraft(teacher === "new" ? "" : (teacher.photoUrl ?? ""));
    setSubjectPickerQuery("");
    setEditing(teacher);
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const now = new Date().toISOString();
    const existing = editing && editing !== "new" ? editing : undefined;
    await db.teachers.put({
      id: existing?.id ?? crypto.randomUUID(),
      userId,
      fullName: String(form.get("fullName")).trim(),
      position: String(form.get("position")).trim(),
      photoUrl: photoDraft,
      birthDate: String(form.get("birthDate") || ""),
      gender: String(form.get("gender") || "unspecified") as Teacher["gender"],
      hideSurname: form.get("hideSurname") === "on",
      hidePatronymic: form.get("hidePatronymic") === "on",
      subjectIds: [...new Set([...form.getAll("subjectIds").map(String),
        ...(existing?.subjectIds ?? []).filter(id => !data?.subjects.some(subject => subject.id === id))])],
      classroom: String(form.get("classroom")).trim(),
      email: String(form.get("email")).trim(),
      phone: String(form.get("phone")).trim(),
      note: String(form.get("note")).trim(),
      color: String(form.get("color")),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    setEditing(null);
    setPhotoDraft("");
  };
  const addButton = (
    <button className="primary-button" onClick={() => openEditor("new")}>
      <Plus size={16} />
      {ru ? "Добавить учителя" : "Додати вчителя"}
    </button>
  );
  return (
    <div className={`teachers-page${embedded ? " is-embedded" : ""}`}>
      {embedded ? (
        <div className="embedded-section-head">
          <div>
            <h2>{ru ? "Учителя" : "Учителі"}</h2>
            <p>
              {ru
                ? "Контакты, кабинеты, предметы и заметки"
                : "Контакти, кабінети, предмети й нотатки"}
            </p>
          </div>
          {addButton}
        </div>
      ) : (
        <PageHeader
          title={ru ? "Учителя" : "Учителі"}
          subtitle={
            ru
              ? "Контакты, кабинеты, предметы и заметки"
              : "Контакти, кабінети, предмети й нотатки"
          }
          actions={addButton}
        />
      )}
      <section className="teachers-toolbar card">
        <label>
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              ru
                ? "Имя, предмет, кабинет или заметка"
                : "Ім'я, предмет, кабінет або нотатка"
            }
          />
        </label>
        <select
          aria-label={ru ? "Категория учителей" : "Категорія вчителів"}
          value={subjectId}
          onChange={(event) => setSubjectId(event.target.value)}
        >
          <option value="">{ru ? "Все предметы" : "Усі предмети"}</option>
          <option value="unassigned">{ru ? "Без предмета" : "Без предмета"}</option>
          {data?.subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subjectName(subject, language)}
            </option>
          ))}
        </select>
        <span>
          <UsersRound size={16} />
          {visibleCount}
        </span>
      </section>
      {categories.map(({ subject, teachers: members }) => {
        const title = subject ? subjectName(subject, language) : "Без предмета";
        return <section className="teacher-category" key={subject?.id ?? "unassigned"}
          style={{ "--category-color": subject?.color ?? "var(--text-3)" } as CSSProperties}>
          <header className="teacher-category-head">
            <span className="teacher-category-icon">{subject ? <SubjectIcon name={subject.icon} size={23}/> : <Layers3 size={23}/>}</span>
            <h2>{title}</h2><span className="teacher-category-count">{members.length}</span>
            {subject && <button className="secondary-button category-add" aria-label={(ru ? "Добавить в категорию " : "Додати до категорії ") + title}
              onClick={() => {setAssignError(""); setAssigning(subject)}}><Plus size={16}/>{ru ? "Добавить" : "Додати"}</button>}
          </header>
          {members.length ? <div className="teacher-category-grid">{members.map(teacher => {
            const name = visibleName(teacher);
            const role = displayPosition(teacher.position, ru);
            return <article key={teacher.id} className={"teacher-tile" + (selectedId === teacher.id ? " selected" : "")}>
              <button type="button" className="teacher-tile-open" onClick={() => setViewing(teacher)}>
                <span className="teacher-portrait" style={{backgroundColor: teacher.color}}>
                  {teacher.photoUrl ? <img src={teacher.photoUrl} alt="" loading="lazy"/> : name.split(/\s+/).slice(0,2).map(part => part[0]).join("")}
                </span>
                <span className="teacher-tile-info"><strong>{name}</strong>{role && <small>{role}</small>}
                  {teacher.classroom && <small><MapPin size={12}/>{teacher.classroom}</small>}
                </span>
              </button>
              <div className="teacher-tile-actions">
                <button type="button" className="icon-button" aria-label={(ru ? "Редактировать " : "Редагувати ") + name} onClick={() => openEditor(teacher)}><Pencil size={15}/></button>
                <button type="button" className="icon-button danger-soft" aria-label={(ru ? "Удалить " : "Видалити ") + name} onClick={() => {
                  if (confirm(ru ? "Удалить учителя из справочника?" : "Видалити вчителя з довідника?")) void moveToTrash(userId, "teachers", [teacher.id], teacher.fullName, language);
                }}><Trash2 size={15}/></button>
              </div>
            </article>
          })}</div> : <p className="teacher-category-empty">{query.trim() ? (ru ? "Совпадений нет" : "Збігів немає") : (ru ? "В этой категории пока нет учителей" : "У цій категорії поки немає вчителів")}</p>}
        </section>
      })}
      {data && !categories.length && <EmptyState title={ru ? "Учителя не найдены" : "Учителів не знайдено"}
        detail={query.trim() ? (ru ? "Попробуй другое имя или предмет." : "Спробуй інше ім’я або предмет.") : (ru ? "Добавь учителя или выбери предмет для новой категории." : "Додай учителя або обери предмет для нової категорії.")}/>}
      <Modal open={Boolean(assigning)} onClose={() => {if (!assignBusy) setAssigning(null)}} title={assigning ? subjectName(assigning, language) : ""}>
        {assigning && <form className="category-assign" onSubmit={async event => {
          event.preventDefault();
          const ids = new FormData(event.currentTarget).getAll("teachers").map(String);
          if (!ids.length) return;
          setAssignBusy(true); setAssignError("");
          try {
            await db.transaction("rw", db.teachers, async () => {
              for (const person of await db.teachers.bulkGet(ids)) {
                if (person?.userId === userId && !(person.subjectIds ?? []).includes(assigning.id)) {
                  await db.teachers.update(person.id, {subjectIds: [...(person.subjectIds ?? []), assigning.id], updatedAt: new Date().toISOString()});
                }
              }
            });
            setAssigning(null);
          } catch {setAssignError(ru ? "Не удалось сохранить. Попробуй ещё раз." : "Не вдалося зберегти. Спробуй ще раз.")}
          finally {setAssignBusy(false)}
        }}>
          <button type="button" className="secondary-button" disabled={assignBusy} onClick={() => {openEditor("new", assigning.id); setAssigning(null)}}><Plus size={15}/>{ru ? "Новый учитель" : "Новий учитель"}</button>
          <fieldset><legend>{ru ? "Из справочника" : "З довідника"}</legend>
            {data?.teachers.map(person => {
              const member = (person.subjectIds ?? []).includes(assigning.id);
              return <label key={person.id}><input type="checkbox" name="teachers" value={person.id} defaultChecked={member} disabled={member || assignBusy}/>{visibleName(person)}</label>
            })}
          </fieldset>
          {assignError && <p role="alert">{assignError}</p>}
          <button type="submit" className="primary-button" disabled={assignBusy || !data?.teachers.some(t => !(t.subjectIds ?? []).includes(assigning.id))}>{ru ? "Добавить выбранных" : "Додати вибраних"}</button>
        </form>}
      </Modal>
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? visibleName(viewing) : ""}
      >
        {viewing && (
          <div className="person-details">
            <span
              className="person-details-avatar"
              style={{ background: viewing.color }}
            >
              {viewing.photoUrl ? (
                <img src={viewing.photoUrl} alt="" />
              ) : (
                visibleName(viewing).slice(0, 1)
              )}
            </span>
            {viewing.position && (
              <p>
                <BriefcaseBusiness size={15} />
                <strong>{displayPosition(viewing.position, ru)}</strong>
              </p>
            )}
            {viewing.classroom && <p><MapPin size={15}/>{ru ? "Кабинет" : "Кабінет"} {viewing.classroom}</p>}
            <div className="teacher-subjects">{data?.subjects.filter(subject => (viewing.subjectIds ?? []).includes(subject.id)).map(subject =>
              <span key={subject.id} style={{"--teacher-subject": subject.color} as CSSProperties}><SubjectIcon name={subject.icon} size={14}/>{subjectName(subject, language)}</span>)}</div>
            <p>{data?.lessons.filter(lesson => lesson.teacher.trim().toLocaleLowerCase() === viewing.fullName.trim().toLocaleLowerCase()).length ?? 0} {ru ? "уроков в расписании" : "уроків у розкладі"}</p>
            {viewing.birthDate && (
              <p>
                <Cake size={15} />
                {formatBirth(viewing.birthDate, ru)}
              </p>
            )}
            {viewing.gender && viewing.gender !== "unspecified" && (
              <p>
                <UserRound size={15} />
                {viewing.gender === "girl"
                  ? ru
                    ? "Женский"
                    : "Жіноча"
                  : ru
                    ? "Мужской"
                    : "Чоловіча"}
              </p>
            )}
            {viewing.email && (
              <p>
                <Mail size={15} />
                <a href={`mailto:${viewing.email}`}>{viewing.email}</a>
              </p>
            )}
            {viewing.phone && (
              <p>
                <Phone size={15} />
                <a href={`tel:${viewing.phone}`}>{viewing.phone}</a>
              </p>
            )}
            {viewing.note && (
              <div className="person-details-note">{viewing.note}</div>
            )}
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                const item = viewing;
                setViewing(null);
                openEditor(item);
              }}
            >
              <Pencil size={15} />
              {ru ? "Редактировать" : "Редагувати"}
            </button>
          </div>
        )}
      </Modal>
      <Modal
        open={Boolean(editing)}
        onClose={() => {
          setEditing(null);
          setPhotoDraft("");
        }}
        title={
          editing === "new"
            ? ru
              ? "Новый учитель"
              : "Новий учитель"
            : ru
              ? "Редактировать учителя"
              : "Редагувати вчителя"
        }
        wide
      >
        <form className="form-grid teacher-form" onSubmit={save}>
          <PhotoField
            value={photoDraft}
            name={editing && editing !== "new" ? editing.fullName : ""}
            color={editing && editing !== "new" ? editing.color : colors[0]}
            onChange={setPhotoDraft}
            ru={ru}
          />
          <label>
            <span>
              {ru ? "Фамилия, имя и отчество" : "Прізвище, ім’я та по батькові"}
            </span>
            <input
              name="fullName"
              defaultValue={
                editing && editing !== "new" ? editing.fullName : ""
              }
              required
              autoFocus
            />
          </label>
          <label>
            <span>{ru ? "Должность" : "Посада"}</span>
            <select name="position" defaultValue={knownPosition(originalRole)?.uk ?? originalRole}>
              <option value="">{ru ? "Не указана" : "Не вказано"}</option>
              {schoolPositions.map(role => <option key={role.uk} value={role.uk}>{role[ru ? "ru" : "uk"]}</option>)}
              {originalRole && !knownPosition(originalRole) && <option value={originalRole}>{originalRole}</option>}
            </select>
          </label>
          <label>
            <span>{ru ? "Дата рождения" : "Дата народження"}</span>
            <input
              type="date"
              name="birthDate"
              defaultValue={
                editing && editing !== "new" ? editing.birthDate : ""
              }
            />
          </label>
          <label>
            <span>{ru ? "Пол" : "Стать"}</span>
            <select
              name="gender"
              defaultValue={
                editing && editing !== "new"
                  ? (editing.gender ?? "unspecified")
                  : "unspecified"
              }
            >
              <option value="unspecified">
                {ru ? "Не указывать" : "Не вказувати"}
              </option>
              <option value="boy">{ru ? "Мужской" : "Чоловіча"}</option>
              <option value="girl">{ru ? "Женский" : "Жіноча"}</option>
            </select>
          </label>
          <fieldset className="span-2 privacy-options">
            <legend>{ru ? "Отображение имени" : "Відображення імені"}</legend>
            <label>
              <Switch
                name="hideSurname"
                defaultChecked={Boolean(
                  editing && editing !== "new" && editing.hideSurname,
                )}
              />
              {ru ? "Скрыть фамилию" : "Приховати прізвище"}
            </label>
            <label>
              <Switch
                name="hidePatronymic"
                defaultChecked={Boolean(
                  editing && editing !== "new" && editing.hidePatronymic,
                )}
              />
              {ru ? "Скрыть отчество" : "Приховати по батькові"}
            </label>
          </fieldset>
          <fieldset className="span-2 teacher-subject-picker">
            <legend>{ru ? "Предметы" : "Предмети"}</legend>
            <div className="teacher-subject-options">
              {data?.subjects.map((subject) => {
                const name = subjectName(subject, language);
                const visible =
                  !subjectPickerQuery.trim() ||
                  name
                    .toLocaleLowerCase()
                    .includes(subjectPickerQuery.trim().toLocaleLowerCase());
                return (
                  <label key={subject.id} hidden={!visible}>
                    <input
                      type="checkbox"
                      name="subjectIds"
                      value={subject.id}
                      defaultChecked={editing === "new" ? subject.id === defaultSubject : (editing?.subjectIds ?? []).includes(subject.id)}
                    />
                    <span>{name}</span>
                  </label>
                );
              })}
            </div>
            <label className="teacher-subject-search">
              <input
                value={subjectPickerQuery}
                onChange={(event) => setSubjectPickerQuery(event.target.value)}
                placeholder={ru ? "Найти предмет" : "Знайти предмет"}
              />
            </label>
          </fieldset>
          <label>
            <span>{ru ? "Кабинет" : "Кабінет"}</span>
            <input
              name="classroom"
              defaultValue={
                editing && editing !== "new" ? editing.classroom : ""
              }
            />
          </label>
          <label>
            <span>{ru ? "Цвет карточки" : "Колір картки"}</span>
            <FormColorPicker
              name="color"
              defaultValue={editing && editing !== "new" ? editing.color : colors[0]}
              label={ru ? "Цвет карточки учителя" : "Колір картки вчителя"}
            />
          </label>
          <label>
            <span>Email</span>
            <input
              type="email"
              name="email"
              defaultValue={editing && editing !== "new" ? editing.email : ""}
            />
          </label>
          <label>
            <span>{ru ? "Телефон" : "Телефон"}</span>
            <input
              name="phone"
              defaultValue={editing && editing !== "new" ? editing.phone : ""}
            />
          </label>
          <label className="span-2">
            <span>{ru ? "Заметка" : "Нотатка"}</span>
            <textarea
              name="note"
              defaultValue={editing && editing !== "new" ? editing.note : ""}
              placeholder={
                ru
                  ? "Например: проверочная в пятницу"
                  : "Наприклад: контрольна у п'ятницю"
              }
            />
          </label>
          <div className="form-actions span-2">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setEditing(null);
                setPhotoDraft("");
              }}
            >
              {ru ? "Отмена" : "Скасувати"}
            </button>
            <button className="primary-button">
              {ru ? "Сохранить" : "Зберегти"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function visibleName(
  person: Pick<Teacher, "fullName" | "hideSurname" | "hidePatronymic">,
) {
  const parts = person.fullName.trim().split(/\s+/).filter(Boolean);
  if (person.hideSurname && parts.length > 1) parts.shift();
  if (person.hidePatronymic && parts.length > 1) parts.pop();
  return parts.join(" ") || person.fullName;
}
function formatBirth(value: string, ru: boolean) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  if (
    today.getMonth() < date.getMonth() ||
    (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())
  )
    age--;
  return `${new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { day: "numeric", month: "long", year: "numeric" }).format(date)} · ${age} ${ru ? "лет" : "років"}`;
}

function PhotoField({
  value,
  name,
  color,
  onChange,
  ru,
}: {
  value: string;
  name: string;
  color: string;
  onChange: (value: string) => void;
  ru: boolean;
}) {
  const read = (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  };
  return (
    <div className="compact-person-photo span-2">
      <label
        className="compact-person-avatar"
        style={{ background: color }}
        title={ru ? "Выбрать фотографию" : "Обрати фотографію"}
      >
        {value ? (
          <img src={value} alt="" />
        ) : (
          name.trim().slice(0, 1).toLocaleUpperCase() || (
            <UsersRound size={24} />
          )
        )}
        <span>
          <ImagePlus size={15} />
          {ru ? "Поставить фото" : "Додати фото"}
        </span>
        <input
          hidden
          type="file"
          accept="image/*"
          onChange={(event) => read(event.target.files?.[0])}
        />
      </label>
      <div>
        <strong>{ru ? "Фотография учителя" : "Фотографія вчителя"}</strong>
        <small>
          {ru
            ? "Нажмите на аватар, чтобы выбрать JPG, PNG, WebP или GIF."
            : "Натисніть на аватар, щоб обрати JPG, PNG, WebP або GIF."}
        </small>
      </div>
      {value && (
        <button
          type="button"
          className="icon-button danger-soft"
          onClick={() => onChange("")}
          aria-label={ru ? "Убрать фото" : "Прибрати фото"}
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}
