import { Switch } from './Switch'
import { useLiveQuery } from "dexie-react-hooks";
import {
  BookOpen,
  Cake,
  CalendarDays,
  Check,
  ChevronRight,
  Edit3,
  GraduationCap,
  ImagePlus,
  LogIn,
  LogOut,
  Mail,
  Phone,
  Plus,
  Trash2,
  UserMinus,
  UserRound,
  Users,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { db } from "../database/db";
import { moveToTrash } from "../services/trash";
import { TeachersPage } from "../pages/TeachersPage";
import type {
  Classmate,
  ClassSubgroup,
  Language,
  ScheduleLesson,
  Subject,
} from "../types";
import { EmptyState } from "./EmptyState";
import { Modal } from "./Modal";

type Directory = "classmates" | "teachers" | "subgroups";

export function SubgroupsPanel({
  userId,
  language,
}: {
  userId: string;
  language: Language;
}) {
  const groups =
    useLiveQuery(
      () => db.subgroups.where("userId").equals(userId).toArray(),
      [userId],
    ) ?? [];
  const classmates =
    useLiveQuery(
      () => db.classmates.where("userId").equals(userId).sortBy("fullName"),
      [userId],
    ) ?? [];
  const subjects =
    useLiveQuery(
      async () =>
        (await db.subjects.toArray()).filter(
          (subject) => !subject.userId || subject.userId === userId,
        ),
      [userId],
    ) ?? [];
  const scheduleLessons =
    useLiveQuery(
      () => db.scheduleLessons.where("userId").equals(userId).toArray(),
      [userId],
    ) ?? [];
  const [groupOpen, setGroupOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ClassSubgroup | null>(null);
  const [viewingGroup, setViewingGroup] = useState<ClassSubgroup | null>(null);
  const [classmate, setClassmate] = useState<Classmate | null | undefined>(
    undefined,
  );
  const [viewing, setViewing] = useState<Classmate | null>(null);
  const [photoDraft, setPhotoDraft] = useState("");
  const [groupColor, setGroupColor] = useState("#6f75e8");
  const [params, setParams] = useSearchParams();
  const rawDirectory = params.get("directory");
  const directory: Directory =
    rawDirectory === "teachers" || rawDirectory === "subgroups"
      ? rawDirectory
      : "classmates";
  const ru = language === "ru";
  const currentViewingGroup = viewingGroup
    ? groups.find((group) => group.id === viewingGroup.id) ?? null
    : null;

  const openClassmate = (item: Classmate | null) => {
    setClassmate(item);
    setPhotoDraft(item?.photoUrl ?? "");
  };
  const setDirectory = (next: Directory) =>
    setParams(
      next === "classmates"
        ? { tab: "classmates" }
        : { tab: "classmates", directory: next },
    );
  const openNewGroup = () => {
    setEditingGroup(null);
    setGroupColor("#6f75e8");
    setGroupOpen(true);
  };
  const openGroupEditor = (group: ClassSubgroup) => {
    setEditingGroup(group);
    setGroupColor(group.color);
    setGroupOpen(true);
  };
  const saveGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const now = new Date().toISOString();
    await db.subgroups.put({
      id: editingGroup?.id ?? crypto.randomUUID(),
      userId,
      name: String(form.get("name")).trim(),
      color: groupColor,
      subjectIds: subjects
        .filter((subject) => form.get(`subject-${subject.id}`) === "on")
        .map((subject) => subject.id),
      joined: editingGroup?.joined ?? false,
      createdAt: editingGroup?.createdAt ?? now,
      updatedAt: now,
    });
    setGroupOpen(false);
    setEditingGroup(null);
  };
  const saveClassmate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const item: Classmate = {
      id: classmate?.id ?? crypto.randomUUID(),
      userId,
      fullName: String(form.get("fullName")).trim(),
      photoUrl: photoDraft,
      birthDate: String(form.get("birthDate") || ""),
      gender: String(
        form.get("gender") || "unspecified",
      ) as Classmate["gender"],
      email: String(form.get("email") || "").trim(),
      phone: String(form.get("phone") || "").trim(),
      hideSurname: form.get("hideSurname") === "on",
      hidePatronymic: form.get("hidePatronymic") === "on",
      subgroupIds: groups
        .filter((group) => form.get(`group-${group.id}`) === "on")
        .map((group) => group.id),
      note: String(form.get("note")),
      createdAt: classmate?.createdAt ?? new Date().toISOString(),
    };
    await db.classmates.put(item);
    setClassmate(undefined);
    setPhotoDraft("");
  };
  const deleteGroup = async (groupId: string) => {
    if (
      !confirm(
        ru
          ? "Удалить подгруппу? Ученики останутся в списке."
          : "Видалити підгрупу? Учні залишаться у списку.",
      )
    )
      return;
    await moveToTrash(userId, "subgroups", [groupId], groups.find((group) => group.id === groupId)?.name ?? (ru ? "Подгруппа" : "Підгрупа"), language);
    if (viewingGroup?.id === groupId) setViewingGroup(null);
  };
  const addClassmateToGroup = async (groupId: string, classmateId: string) => {
    const member = classmates.find((item) => item.id === classmateId);
    if (!member || member.subgroupIds.includes(groupId)) return;
    await db.classmates.update(member.id, { subgroupIds: [...member.subgroupIds, groupId] });
  };
  const removeClassmateFromGroup = async (
    groupId: string,
    classmateId: string,
  ) => {
    const member = classmates.find((item) => item.id === classmateId);
    if (!member) return;
    await db.classmates.update(member.id, {
      subgroupIds: member.subgroupIds.filter((id) => id !== groupId),
    });
  };
  const toggleJoinedGroup = async (group: ClassSubgroup) => {
    await db.subgroups.update(group.id, {
      joined: !group.joined,
      updatedAt: new Date().toISOString(),
    });
  };
  const directoryTabs = (
    <div className="segmented directory-tabs">
      <button
        className={directory === "classmates" ? "active" : ""}
        onClick={() => setDirectory("classmates")}
      >
        <Users size={16} />
        {ru ? "Одноклассники" : "Однокласники"}
      </button>
      <button
        className={directory === "teachers" ? "active" : ""}
        onClick={() => setDirectory("teachers")}
      >
        <GraduationCap size={16} />
        {ru ? "Учителя" : "Учителі"}
      </button>
      <button
        className={directory === "subgroups" ? "active" : ""}
        onClick={() => setDirectory("subgroups")}
      >
        <UserRound size={16} />
        {ru ? "Подгруппы" : "Підгрупи"}
      </button>
    </div>
  );

  if (directory === "teachers")
    return (
      <section className="subgroups-section">
        <div className="directory-switcher">{directoryTabs}</div>
        <TeachersPage embedded />
      </section>
    );

  return (
    <section className="subgroups-section">
      <div className="directory-switcher">{directoryTabs}</div>
      {directory === "classmates" ? (
        <ClassmatesView
          classmates={classmates}
          groups={groups}
          ru={ru}
          openClassmate={openClassmate}
          viewClassmate={setViewing}
        />
      ) : (
        <SubgroupsView
          classmates={classmates}
          groups={groups}
          subjects={subjects}
          ru={ru}
          openGroup={openNewGroup}
          viewGroup={setViewingGroup}
          editGroup={openGroupEditor}
          deleteGroup={deleteGroup}
        />
      )}
      <Modal
        open={groupOpen}
        onClose={() => {
          setGroupOpen(false);
          setEditingGroup(null);
        }}
        title={editingGroup
          ? ru ? "Изменить подгруппу" : "Змінити підгрупу"
          : ru ? "Новая подгруппа" : "Нова підгрупа"}
      >
        <form className="form-grid" onSubmit={saveGroup}>
          <label className="span-2">
            <span>{ru ? "Название" : "Назва"}</span>
            <input name="name" defaultValue={editingGroup?.name} required autoFocus />
          </label>
          <div className="span-2 subgroup-color-field">
            <span>{ru ? "Цвет подгруппы" : "Колір підгрупи"}</span>
            <div className="subgroup-color-palette">
              {GROUP_COLORS.map((color) => (
                <button
                  type="button"
                  key={color}
                  className={groupColor === color ? "active" : ""}
                  style={{ "--swatch": color } as React.CSSProperties}
                  onClick={() => setGroupColor(color)}
                  aria-label={color}
                >
                  {groupColor === color && <Check size={15} />}
                </button>
              ))}
            </div>
            <label>
              <i style={{ background: groupColor }} />
              <input
                value={groupColor}
                onChange={(event) =>
                  setGroupColor(normalizeColor(event.target.value, groupColor))
                }
                maxLength={7}
                aria-label="HEX"
              />
            </label>
          </div>
          <fieldset className="subgroup-checks subgroup-subject-checks span-2">
            <legend>{ru ? "Предметы подгруппы" : "Предмети підгрупи"}</legend>
            {subjects.map((subject) => (
              <label key={subject.id}>
                <input
                  type="checkbox"
                  name={`subject-${subject.id}`}
                  defaultChecked={editingGroup?.subjectIds?.includes(subject.id)}
                />
                <i style={{ background: subject.color }} />
                <span>{subjectName(subject, ru)}</span>
              </label>
            ))}
          </fieldset>
          <div className="form-actions span-2">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setGroupOpen(false);
                setEditingGroup(null);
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
      <Modal
        open={Boolean(currentViewingGroup)}
        onClose={() => setViewingGroup(null)}
        title={currentViewingGroup?.name ?? ""}
        wide
      >
        {currentViewingGroup && (
          <SubgroupDetails
            group={currentViewingGroup}
            classmates={classmates}
            subjects={subjects}
            scheduleLessons={scheduleLessons}
            ru={ru}
            editGroup={() => {
              setViewingGroup(null);
              openGroupEditor(currentViewingGroup);
            }}
            openClassmate={(item) => {
              setViewingGroup(null);
              openClassmate(item);
            }}
            addClassmate={addClassmateToGroup}
            removeClassmate={removeClassmateFromGroup}
            toggleJoined={() => void toggleJoinedGroup(currentViewingGroup)}
          />
        )}
      </Modal>
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? visiblePersonName(viewing) : ""}
      >
        {viewing && (
          <div className="person-details">
            <span className="person-details-avatar">
              {viewing.photoUrl ? (
                <img src={viewing.photoUrl} alt="" />
              ) : (
                initials(visiblePersonName(viewing))
              )}
            </span>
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
                openClassmate(item);
              }}
            >
              <Edit3 size={15} />
              {ru ? "Редактировать" : "Редагувати"}
            </button>
          </div>
        )}
      </Modal>
      <Modal
        open={classmate !== undefined}
        onClose={() => {
          setClassmate(undefined);
          setPhotoDraft("");
        }}
        title={
          classmate
            ? ru
              ? "Изменить ученика"
              : "Змінити учня"
            : ru
              ? "Добавить ученика"
              : "Додати учня"
        }
        wide
      >
        <form className="form-grid" onSubmit={saveClassmate}>
          <ClassmatePhoto
            value={photoDraft}
            name={classmate?.fullName ?? ""}
            onChange={setPhotoDraft}
            ru={ru}
          />
          <label className="span-2">
            <span>
              {ru ? "Фамилия, имя и отчество" : "Прізвище, ім’я та по батькові"}
            </span>
            <input
              name="fullName"
              defaultValue={classmate?.fullName}
              required
              autoFocus
            />
          </label>
          <label>
            <span>{ru ? "Дата рождения" : "Дата народження"}</span>
            <input
              type="date"
              name="birthDate"
              defaultValue={classmate?.birthDate}
            />
          </label>
          <label>
            <span>{ru ? "Пол" : "Стать"}</span>
            <select
              name="gender"
              defaultValue={classmate?.gender ?? "unspecified"}
            >
              <option value="unspecified">
                {ru ? "Не указывать" : "Не вказувати"}
              </option>
              <option value="boy">{ru ? "Мужской" : "Чоловіча"}</option>
              <option value="girl">{ru ? "Женский" : "Жіноча"}</option>
            </select>
          </label>
          <label>
            <span>Email</span>
            <input type="email" name="email" defaultValue={classmate?.email} />
          </label>
          <label>
            <span>{ru ? "Телефон" : "Телефон"}</span>
            <input name="phone" defaultValue={classmate?.phone} />
          </label>
          <fieldset className="span-2 privacy-options">
            <legend>{ru ? "Отображение имени" : "Відображення імені"}</legend>
            <label>
              <Switch
                name="hideSurname"
                defaultChecked={classmate?.hideSurname}
              />
              {ru ? "Скрыть фамилию" : "Приховати прізвище"}
            </label>
            <label>
              <Switch
                name="hidePatronymic"
                defaultChecked={classmate?.hidePatronymic}
              />
              {ru ? "Скрыть отчество" : "Приховати по батькові"}
            </label>
          </fieldset>
          <fieldset className="subgroup-checks span-2">
            <legend>{ru ? "Подгруппы" : "Підгрупи"}</legend>
            {groups.map((group) => (
              <label key={group.id}>
                <input
                  type="checkbox"
                  name={`group-${group.id}`}
                  defaultChecked={classmate?.subgroupIds.includes(group.id)}
                />
                <i style={{ background: group.color }} />
                <span>{group.name}</span>
              </label>
            ))}
            {!groups.length && (
              <small>
                {ru
                  ? "Подгруппы можно создать в отдельной вкладке."
                  : "Підгрупи можна створити в окремій вкладці."}
              </small>
            )}
          </fieldset>
          <label className="span-2">
            <span>{ru ? "Заметка" : "Нотатка"}</span>
            <input name="note" defaultValue={classmate?.note} />
          </label>
          <div className="form-actions span-2">
            {classmate && (
              <button
                type="button"
                className="secondary-button danger-soft"
                onClick={async () => {
                  await moveToTrash(userId, "classmates", [classmate.id], classmate.fullName, language);
                  setClassmate(undefined);
                  setPhotoDraft("");
                }}
              >
                <Trash2 size={14} />
                {ru ? "Удалить" : "Видалити"}
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setClassmate(undefined);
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
    </section>
  );
}

function ClassmatesView({
  classmates,
  groups,
  ru,
  openClassmate,
  viewClassmate,
}: {
  classmates: Classmate[];
  groups: Array<{ id: string; name: string; color: string }>;
  ru: boolean;
  openClassmate: (item: Classmate | null) => void;
  viewClassmate: (item: Classmate) => void;
}) {
  return (
    <>
      <header className="subgroups-toolbar">
        <div>
          <span className="eyebrow">
            <Users size={14} />
            {ru ? "КЛАСС" : "КЛАС"}
          </span>
          <h2>{ru ? "Одноклассники" : "Однокласники"}</h2>
          <p>
            {ru
              ? "Фото, заметки и принадлежность к подгруппам."
              : "Фото, нотатки та належність до підгруп."}
          </p>
        </div>
        <button className="primary-button" onClick={() => openClassmate(null)}>
          <Plus size={15} />
          {ru ? "Добавить" : "Додати"}
        </button>
      </header>
      {classmates.length ? (
        <div className="classmates-grid">
          {classmates.map((member) => (
            <article
              className="classmate-card card"
              key={member.id}
              role="button"
              tabIndex={0}
              onClick={() => viewClassmate(member)}
              onKeyDown={(event) =>
                event.key === "Enter" && viewClassmate(member)
              }
            >
              <span className="classmate-avatar">
                {member.photoUrl ? (
                  <img src={member.photoUrl} alt="" />
                ) : (
                  initials(visiblePersonName(member))
                )}
              </span>
              <div>
                <h3>{visiblePersonName(member)}</h3>
                {member.subgroupIds.length ? (
                  <div className="classmate-groups">
                    {member.subgroupIds.map((id) => {
                      const group = groups.find((item) => item.id === id);
                      return group ? (
                        <small key={id}>
                          <i style={{ background: group.color }} />
                          {group.name}
                        </small>
                      ) : null;
                    })}
                  </div>
                ) : (
                  <small>{ru ? "Без подгруппы" : "Без підгрупи"}</small>
                )}
                {member.note && <p>{member.note}</p>}
              </div>
              <button
                className="icon-button"
                onClick={(event) => {
                  event.stopPropagation();
                  openClassmate(member);
                }}
              >
                <Edit3 size={14} />
              </button>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title={ru ? "Список класса пока пуст" : "Список класу поки порожній"}
          detail={
            ru
              ? "Добавь одноклассников и при желании прикрепи их фотографии."
              : "Додай однокласників і за бажанням прикріпи їхні фотографії."
          }
          action={
            <button
              className="primary-button"
              onClick={() => openClassmate(null)}
            >
              <Plus size={15} />
              {ru ? "Добавить одноклассника" : "Додати однокласника"}
            </button>
          }
        />
      )}
    </>
  );
}

function SubgroupsView({
  classmates,
  groups,
  subjects,
  ru,
  openGroup,
  viewGroup,
  editGroup,
  deleteGroup,
}: {
  classmates: Classmate[];
  groups: ClassSubgroup[];
  subjects: Subject[];
  ru: boolean;
  openGroup: () => void;
  viewGroup: (group: ClassSubgroup) => void;
  editGroup: (group: ClassSubgroup) => void;
  deleteGroup: (id: string) => Promise<void>;
}) {
  return (
    <>
      <header className="subgroups-toolbar">
        <div>
          <span className="eyebrow">
            <UserRound size={14} />
            {ru ? "РАСПРЕДЕЛЕНИЕ" : "РОЗПОДІЛ"}
          </span>
          <h2>{ru ? "Подгруппы класса" : "Підгрупи класу"}</h2>
          <p>
            {ru
              ? "Отдельный список групп для языков, информатики и других занятий."
              : "Окремий список груп для мов, інформатики та інших занять."}
          </p>
        </div>
        <button className="primary-button" onClick={openGroup}>
          <Plus size={15} />
          {ru ? "Создать подгруппу" : "Створити підгрупу"}
        </button>
      </header>
      {groups.length ? (
        <div className="subgroup-grid">
          {groups.map((group) => {
            const members = classmates.filter((item) =>
              item.subgroupIds.includes(group.id),
            );
            return (
              <article
                className="subgroup-card card"
                key={group.id}
                style={{ "--group-color": group.color } as React.CSSProperties}
                role="button"
                tabIndex={0}
                onClick={() => viewGroup(group)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") viewGroup(group);
                }}
              >
                <header>
                  <span>
                    <Users size={17} />
                  </span>
                  <div>
                    <h3>{group.name}</h3>
                    <small>
                      {members.length + (group.joined ? 1 : 0)} {ru ? "участников" : "учасників"}
                    </small>
                  </div>
                  <div className="subgroup-card-actions">
                    <button
                      title={ru ? "Редактировать" : "Редагувати"}
                      onClick={(event) => {
                        event.stopPropagation();
                        editGroup(group);
                      }}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      title={ru ? "Удалить" : "Видалити"}
                      onClick={(event) => {
                        event.stopPropagation();
                        void deleteGroup(group.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </header>
                <div className="subgroup-card-summary">
                  <div className="subgroup-subject-chips">
                    {(group.subjectIds ?? []).slice(0, 3).map((id) => {
                      const subject = subjects.find((item) => item.id === id);
                      return subject ? (
                        <span key={id} style={{ "--chip": subject.color } as React.CSSProperties}>
                          {subjectName(subject, ru)}
                        </span>
                      ) : null;
                    })}
                    {!group.subjectIds?.length && (
                      <small>{ru ? "Предметы не выбраны" : "Предмети не вибрані"}</small>
                    )}
                  </div>
                  <div className="subgroup-card-members">
                    <div className="subgroup-avatar-stack">
                      {members.slice(0, 5).map((member) => (
                        <span className={member.photoUrl ? "has-photo" : ""} key={member.id} title={member.fullName}>
                          {member.photoUrl ? <img src={member.photoUrl} alt="" /> : initials(member.fullName)}
                        </span>
                      ))}
                      {members.length > 5 && <span>+{members.length - 5}</span>}
                      {!members.length && <span><Users size={14} /></span>}
                    </div>
                    <strong>{group.joined
                      ? ru ? "Вы состоите в этой подгруппе" : "Ви перебуваєте в цій підгрупі"
                      : ru ? "Открыть состав и расписание" : "Відкрити склад і розклад"}</strong>
                    <ChevronRight size={16} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title={ru ? "Создай первую подгруппу" : "Створи першу підгрупу"}
          detail={
            ru
              ? "Например: «Английский — группа 1» или «Информатика — группа 2»."
              : "Наприклад: «Англійська — група 1» або «Інформатика — група 2»."
          }
          action={
            <button className="primary-button" onClick={openGroup}>
              <Plus size={15} />
              {ru ? "Создать подгруппу" : "Створити підгрупу"}
            </button>
          }
        />
      )}
    </>
  );
}

function SubgroupDetails({
  group,
  classmates,
  subjects,
  scheduleLessons,
  ru,
  editGroup,
  openClassmate,
  addClassmate,
  removeClassmate,
  toggleJoined,
}: {
  group: ClassSubgroup;
  classmates: Classmate[];
  subjects: Subject[];
  scheduleLessons: ScheduleLesson[];
  ru: boolean;
  editGroup: () => void;
  openClassmate: (item: Classmate) => void;
  addClassmate: (groupId: string, classmateId: string) => Promise<void>;
  removeClassmate: (groupId: string, classmateId: string) => Promise<void>;
  toggleJoined: () => void;
}) {
  const members = classmates.filter((item) => item.subgroupIds.includes(group.id));
  const available = classmates.filter((item) => !item.subgroupIds.includes(group.id));
  const linkedSubjects = subjects.filter((subject) => group.subjectIds?.includes(subject.id));
  const lessons = scheduleLessons
    .filter((lesson) => lesson.isActive !== false && group.subjectIds?.includes(lesson.subjectId))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.lessonNumber - b.lessonNumber);
  return (
    <div className="subgroup-details">
      <header className="subgroup-details-hero" style={{ "--group-color": group.color } as React.CSSProperties}>
        <span><Users size={24} /></span>
        <div>
          <small>{ru ? "ПОДГРУППА КЛАССА" : "ПІДГРУПА КЛАСУ"}</small>
          <strong>{members.length + (group.joined ? 1 : 0)} {ru ? "участников" : "учасників"}</strong>
        </div>
        <div>
          <button className="secondary-button" type="button" onClick={editGroup}>
            <Edit3 size={15} />{ru ? "Настроить" : "Налаштувати"}
          </button>
          <button className={group.joined ? "secondary-button" : "primary-button"} type="button" onClick={toggleJoined}>
            {group.joined ? <LogOut size={15} /> : <LogIn size={15} />}
            {group.joined ? (ru ? "Выйти" : "Вийти") : (ru ? "Вступить" : "Вступити")}
          </button>
        </div>
      </header>
      <section className="subgroup-details-section">
        <h3><BookOpen size={17} />{ru ? "Предметы" : "Предмети"}</h3>
        <div className="subgroup-subject-chips large">
          {linkedSubjects.map((subject) => (
            <span key={subject.id} style={{ "--chip": subject.color } as React.CSSProperties}>{subjectName(subject, ru)}</span>
          ))}
          {!linkedSubjects.length && <p>{ru ? "Откройте настройки подгруппы и выберите предметы." : "Відкрийте налаштування підгрупи й виберіть предмети."}</p>}
        </div>
      </section>
      <section className="subgroup-details-section">
        <h3><CalendarDays size={17} />{ru ? "Уроки этой подгруппы" : "Уроки цієї підгрупи"}</h3>
        {lessons.length ? (
          <div className="subgroup-lesson-list">
            {lessons.map((lesson) => {
              const subject = subjects.find((item) => item.id === lesson.subjectId);
              return (
                <article key={lesson.id}>
                  <span>{dayName(lesson.dayOfWeek, ru)}</span>
                  <b>{lesson.lessonNumber}</b>
                  <div><strong>{subject ? subjectName(subject, ru) : lesson.subjectId}</strong>{lesson.classroom && <small>{ru ? "Кабинет" : "Кабінет"} {lesson.classroom}</small>}</div>
                </article>
              );
            })}
          </div>
        ) : <p className="subgroup-empty-copy">{ru ? "В расписании пока нет уроков по выбранным предметам." : "У розкладі поки немає уроків з вибраних предметів."}</p>}
      </section>
      <section className="subgroup-details-section">
        <div className="subgroup-members-heading">
          <h3><Users size={17} />{ru ? "Состав подгруппы" : "Склад підгрупи"}</h3>
          <label className="subgroup-add-member">
            <Plus size={14} />
            <select value="" onChange={(event) => { if (event.target.value) void addClassmate(group.id, event.target.value); }}>
              <option value="">{ru ? "Добавить ученика…" : "Додати учня…"}</option>
              {available.map((item) => <option value={item.id} key={item.id}>{item.fullName}</option>)}
            </select>
          </label>
        </div>
        <div className="subgroup-member-list">
          {group.joined && (
            <article className="subgroup-self-member">
              <button type="button" onClick={toggleJoined}>
                <span><UserRound size={17} /></span>
                <div><strong>{ru ? "Вы" : "Ви"}</strong><small>{ru ? "Текущий профиль · нажмите, чтобы выйти" : "Поточний профіль · натисніть, щоб вийти"}</small></div>
              </button>
            </article>
          )}
          {members.map((member) => (
            <article key={member.id}>
              <button type="button" onClick={() => openClassmate(member)}>
                <span className={member.photoUrl ? "has-photo" : ""}>{member.photoUrl ? <img src={member.photoUrl} alt="" /> : initials(member.fullName)}</span>
                <div><strong>{visiblePersonName(member)}</strong>{member.note && <small>{member.note}</small>}</div>
              </button>
              <button className="icon-button danger-soft" type="button" onClick={() => void removeClassmate(group.id, member.id)} title={ru ? "Убрать из подгруппы" : "Прибрати з підгрупи"}>
                <UserMinus size={15} />
              </button>
            </article>
          ))}
          {!members.length && <p>{ru ? "В подгруппу ещё никто не добавлен." : "До підгрупи ще нікого не додано."}</p>}
        </div>
      </section>
    </div>
  );
}

function ClassmatePhoto({
  value,
  name,
  onChange,
  ru,
}: {
  value: string;
  name: string;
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
        title={ru ? "Выбрать фотографию" : "Обрати фотографію"}
      >
        {value ? (
          <img src={value} alt="" />
        ) : (
          initials(name) || <UserRound size={24} />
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
        <strong>
          {ru ? "Фотография одноклассника" : "Фотографія однокласника"}
        </strong>
        <small>
          {ru
            ? "Нажмите на аватар, чтобы выбрать фото."
            : "Натисніть на аватар, щоб обрати фото."}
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

const GROUP_COLORS = [
  "#6f75e8",
  "#4d84ed",
  "#2f9dde",
  "#1fb6a6",
  "#46b97b",
  "#86b943",
  "#e6ad35",
  "#ef7b3b",
  "#df5c78",
  "#c952c8",
  "#9361df",
  "#65758a",
];
function normalizeColor(value: string, fallback: string) {
  const next = value.trim();
  return /^#[0-9a-f]{6}$/i.test(next) ? next : fallback;
}

function subjectName(subject: Subject, ru: boolean) {
  return ru ? subject.nameRu : subject.nameUk;
}

function dayName(day: number, ru: boolean) {
  const days = ru
    ? ["", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"]
    : ["", "Понеділок", "Вівторок", "Середа", "Четвер", "П’ятниця", "Субота", "Неділя"];
  return days[day] ?? String(day);
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
function visiblePersonName(
  person: Pick<Classmate, "fullName" | "hideSurname" | "hidePatronymic">,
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
