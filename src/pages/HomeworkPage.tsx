import "./HomeworkOverview.css";
import { TransientNotice, useTransientNotice } from '../components/TransientNotice';
import { FocusQueueLauncher } from "../components/FocusQueueLauncher";
import { useHomeworkFocusStart } from "../components/useHomeworkFocusStart";
import { useSearchParams } from "react-router-dom";
import { useNow } from "../hooks/useNow";
import { HOMEWORK_FILTERS, parseHomeworkFilter, homeworkWeek, filterHomework, homeworkCounts, homeworkDeadline, homeworkCompleted, homeworkRemaining, type HomeworkFilter, type HomeworkSort } from "../services/homeworkOverview";
import { useLiveQuery } from "dexie-react-hooks";
import {
  CloudDownload,
  ExternalLink,
  LoaderCircle,
  Paperclip,
  Plus,
  Send,
} from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { HomeworkEditor } from "../components/HomeworkEditor";
import { HomeworkDetails } from "../components/HomeworkDetails";
import { HomeworkCard } from "../components/HomeworkCard";
import { SoftValue } from "../components/SoftValue";
import { HomeworkFeedback, type HomeworkFeedbackValue } from "../components/HomeworkFeedback";
import { homeworkTitle } from "../services/homeworkModel";
import { HomeworkViewPicker } from "../components/HomeworkViewPicker";
import { homeworkView } from "../services/homeworkPresentation";
import { updateHomeworkItem } from "../services/homeworkEditing";
import { EmptyState } from "../components/EmptyState";
import {
  HomeworkAttachmentPicker,
} from "../components/HomeworkAttachments";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { db } from "../database/db";
import { subjectName, useTranslation } from "../i18n";
import { localDateKey } from "../services/schedule";
import { moveToTrash } from "../services/trash";
import { detachHomeworkAttachment } from '../services/trashOperations';
import {
  openMicrosoftTeams,
  submitTeamsHomework,
  syncTeamsAssignments,
  teamsDesktopAvailable,
} from "../services/teams";
import { useAppStore } from "../store/useAppStore";
import type { Homework, HomeworkStatus } from "../types";

export function HomeworkPage() {
  const userId = useAppStore((state) => state.userId);
  // Switching profiles must discard the previous profile's filters, open draft and live-query result.
  return <HomeworkPageContent key={userId}/>;
}

function HomeworkPageContent() {
  const { t, language } = useTranslation();
  const userId = useAppStore((state) => state.userId)!;
  const [open, setOpen] = useState(false);
  const [editing,setEditing]=useState<Homework>();
  const [actionBusy,setActionBusy]=useState(false),[actionError,setActionError]=useState("");
  const pendingAction=useRef(false);
  const [feedback,setFeedback]=useState<HomeworkFeedbackValue>();
  const dismissFeedback=useCallback(()=>setFeedback(undefined),[]);

  const [params,setParams] = useSearchParams();
  const filter=parseHomeworkFilter(params.get('filter'));
  const setFilter=(filter:HomeworkFilter)=>setParams(previous=>{const next=new URLSearchParams(previous);next.set('filter',filter);return next},{replace:true});
  const subjectFilter=params.get('subject')??'';
  const setSubjectFilter=(subject:string)=>setParams(previous=>{const next=new URLSearchParams(previous);if(subject)next.set('subject',subject);else next.delete('subject');return next},{replace:true});
  const [kindFilter,setKindFilter] = useState("");
  const [search,setSearch] = useState("");
  const [sort,setSort] = useState<HomeworkSort>("deadline");
  const clockNow=useNow();
  const now=clockNow;
  const ru=language==="ru";
  const resetFilters=()=>{setParams(previous=>{const next=new URLSearchParams(previous);next.delete('filter');next.delete('subject');return next},{replace:true});setKindFilter("");setSearch("");setSort("deadline");};
  const showOverview=(filter:HomeworkFilter)=>{setParams(previous=>{const next=new URLSearchParams(previous);next.set('filter',filter);next.delete('subject');return next},{replace:true});setKindFilter('');setSearch('')};
  const filterLabels:Record<HomeworkFilter,string>={active:ru?'Осталось выполнить':'Залишилося виконати',pending:ru?'Не начато':'Не розпочато',progress:ru?'В процессе':'У процесі',overdue:ru?'Долги / просроченные':'Борги / прострочені',today:ru?'На сегодня':'На сьогодні',tomorrow:ru?'На завтра':'На завтра',week:ru?'Эта неделя':'Цього тижня',done:ru?'Выполненные':'Виконані',archived:ru?'Архив':'Архів',all:ru?'Все задания':'Усі завдання'};
  const [message, setMessage] = useTransientNotice();
  const [teamsBusy, setTeamsBusy] = useState(false);
  const [teamsSubmitItem, setTeamsSubmitItem] = useState<Homework | null>(null);
  const [teamsSubmitFiles, setTeamsSubmitFiles] = useState<File[]>([]);
  const [teamsSubmitting, setTeamsSubmitting] = useState(false);
  const data = useLiveQuery(
    async () => ({
      homework: await db.homework.where("userId").equals(userId).toArray(),
      subjects: await db.subjects.toArray(),
      books: await db.books.where("userId").equals(userId).toArray(),
      settings: await db.settings.where("userId").equals(userId).first(),
    }),
    [userId],
  );
  const selectedView=homeworkView(data?.settings?.homeworkView);
  const scoped = useMemo(() => (data?.homework ?? []).filter(item =>
    (!subjectFilter || item.subjectId === subjectFilter) && (!kindFilter || (item.kind ?? 'homework') === kindFilter) &&
    (!search.trim() || [item.title,item.description,item.descriptionRu,item.exercise,item.pages,item.paragraphs,item.personalNote].some(v=>v?.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())))
  ),[data,subjectFilter,kindFilter,search]);
  const counts = useMemo(()=>homeworkCounts(scoped,now),[scoped,now]);
  const totalCounts = useMemo(()=>homeworkCounts(data?.homework??[],now),[data,now]);
  const subjectOptions = useMemo(()=>[...new Set((data?.homework??[]).map(h=>h.subjectId))].map(id=>({
    id,name:subjectName(data?.subjects.find(s=>s.id===id),language)|| (ru?'Неизвестный предмет':'Невідомий предмет'),
    left:(data?.homework??[]).filter(h=>h.subjectId===id&&homeworkRemaining(h)).length
  })).sort((a,b)=>a.name.localeCompare(b.name)),[data,language,ru]);
  const visible = useMemo(()=>filterHomework(scoped,filter,now,sort),[scoped,filter,now,sort]);
  const groups = useMemo(
    () =>
      Object.entries(
        visible.reduce<Record<string, Homework[]>>((acc, item) => {
          const deadline=homeworkDeadline(item);
          (acc[Number.isFinite(deadline)?localDateKey(new Date(deadline)):''] ??= []).push(item);
          return acc;
        }, {}),
      ),
    [visible],
  );
  const selected=data?.homework.find(item=>item.id===params.get('task'));
  const showTask=(id?:string)=>{setActionError('');setParams(previous=>{const next=new URLSearchParams(previous);if(id)next.set('task',id);else next.delete('task');return next},{replace:true})};
  const perform=async(action:()=>Promise<unknown>)=>{
    if(pendingAction.current)return;pendingAction.current=true;setActionBusy(true);setActionError('');setMessage('');
    try{await action()}catch(reason){const text=reason instanceof Error?reason.message:String(reason);setActionError(text)}
    finally{pendingAction.current=false;setActionBusy(false)}
  };
  const focusStart=useHomeworkFocusStart(userId,language);
  const setStatus=(item:Homework,status:HomeworkStatus)=>perform(async()=>{setFeedback(undefined);if(status==='progress'&&homeworkRemaining(item)){await focusStart.start(item);return}await updateHomeworkItem(userId,item,{status,debtDisposition:undefined});setFeedback({key:crypto.randomUUID(),id:item.id,title:homeworkTitle(item,language),status})});
  const deleteAttachment = async (item: Homework, fileId: string) => {
    await detachHomeworkAttachment(userId, item.id, fileId, language);
  };
  const toggleArchiveHomework = async (item: Homework) => {
    const nextStatus = item.status === "archived" ? "pending" : "archived";
    await updateHomeworkItem(userId, item, { status: nextStatus });
    setMessage(
      language === "ru"
        ? (nextStatus === "archived" ? "Задание перенесено в архив" : "Задание извлечено из архива")
        : (nextStatus === "archived" ? "Завдання перенесено в архів" : "Завдання вилучено з архіву"),
    );
  };
  const deleteHomework = async (item: Homework) => {
    if (!confirm(t("schedule.deleteConfirm"))) return;
    await moveToTrash(userId, "homework", [item.id], item.description, language);
    showTask();
  };
  const refreshTeams = async () => {
    setTeamsBusy(true);
    setMessage("");
    try {
      const result = await syncTeamsAssignments(userId);
      setMessage(
        language === "ru"
          ? `Teams: ${result.imported} новых, ${result.updated} обновлено`
          : `Teams: ${result.imported} нових, ${result.updated} оновлено`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setTeamsBusy(false);
    }
  };
  const handInToTeams = async () => {
    if (!teamsSubmitItem) return;
    setTeamsSubmitting(true);
    setMessage("");
    try {
      const result = await submitTeamsHomework(teamsSubmitItem, teamsSubmitFiles);
      await db.homework.update(teamsSubmitItem.id, {
        status: "done",
        externalStatus: result.status,
        externalUpdatedAt: result.submittedDateTime,
      });
      window.dispatchEvent(new CustomEvent('studelyx:sound',{detail:{tone:'submitted',userId}}));
      setTeamsSubmitItem(null);
      setTeamsSubmitFiles([]);
      setMessage(language === "ru" ? `Работа отправлена в Teams · файлов: ${result.uploaded}` : `Роботу надіслано в Teams · файлів: ${result.uploaded}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setTeamsSubmitting(false);
    }
  };
  return (
    <div className="homework-page" data-homework-view={selectedView}>
      <TransientNotice value={message} onDismiss={() => setMessage('')} language={language}/>
      <PageHeader
        title={t("homework.title")}
        subtitle={t("homework.subtitle")}
        actions={
          <>
            {teamsDesktopAvailable() && (
              <button
                className="secondary-button"
                onClick={() => void refreshTeams()}
                disabled={teamsBusy}
              >
                {teamsBusy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <CloudDownload size={16} />
                )}
                Teams
              </button>
            )}
            {<button
              className="primary-button"
              onClick={() => {
                setEditing(undefined);
                setOpen(true);
              }}
            >
              <Plus size={16} />
              {t("homework.add")}
            </button>}
          </>
        }
      />
      <section className="homework-overview" aria-label={ru?'Сводка всех заданий':'Підсумок усіх завдань'}>
        {([['all',ru?'Всего в профиле':'Усього в профілі'],['active',ru?'Осталось выполнить':'Залишилося виконати'],['overdue',ru?'Просрочено':'Прострочено'],['done',ru?'Выполнено':'Виконано']] as const).map(([key,label])=><button type="button" data-filter={key} key={key} aria-pressed={filter===key&&!subjectFilter&&!kindFilter&&!search} onClick={()=>showOverview(key)}><strong><SoftValue value={totalCounts[key]}/></strong><span>{label}</span>{key==='active'&&<small>{totalCounts.pending} {ru?'не начато':'не розпочато'} · {totalCounts.progress} {ru?'в процессе':'у процесі'}</small>}{key==='all'&&<small>{ru?'В архиве':'В архіві'} · {totalCounts.archived}</small>}</button>)}
      </section>
      <div className="hw-completion-progress"><span>{ru?'Выполнено':'Виконано'} <SoftValue value={totalCounts.done}/> / <SoftValue value={totalCounts.done+totalCounts.active}/></span><progress aria-label={ru?'Прогресс выполнения заданий':'Прогрес виконання завдань'} value={totalCounts.done} max={Math.max(1,totalCounts.done+totalCounts.active)}/></div>
      {!selected&&!open&&<HomeworkFeedback value={feedback} language={language} onDismiss={dismissFeedback}/>}
      {!selected&&actionError&&<p className="hw-error" role="alert">{actionError}</p>}
      <details className="homework-refine"><summary>{ru ? 'Фильтры и поиск' : 'Фільтри й пошук'}{(subjectFilter||kindFilter||search||sort!=='deadline') && <span> · {ru ? 'настроены' : 'налаштовано'}</span>}</summary><div className="homework-filter-bar">
        <label>{ru?'Предмет':'Предмет'}<select aria-label={ru?'Фильтр по предмету':'Фільтр за предметом'} value={subjectFilter} onChange={e=>setSubjectFilter(e.target.value)}><option value="">{ru?'Все предметы':'Усі предмети'} · {totalCounts.active} {ru?'осталось':'залишилося'}</option>{subjectOptions.map(s=><option value={s.id} key={s.id}>{s.name} · {s.left} {ru?'осталось':'залишилося'}</option>)}</select></label>
        <label>{ru?'Тип работы':'Тип роботи'}<select aria-label={ru?'Тип работы':'Тип роботи'} value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="">{ru?'Все работы':'Усі роботи'}</option><option value="homework">{ru?'Домашние задания':'Домашні завдання'}</option><option value="classwork">{ru?'Классные работы':'Класні роботи'}</option></select></label>
        <label>{ru?'Порядок по сроку':'Порядок за терміном'}<select aria-label={ru?'Сортировка заданий':'Сортування завдань'} value={sort} onChange={e=>setSort(e.target.value as HomeworkSort)}><option value="deadline">{ru?'Сначала ближайший срок':'Спочатку найближчий термін'}</option><option value="deadline-desc">{ru?'Сначала поздний срок':'Спочатку пізніший термін'}</option></select></label>
        <label>{ru?'Поиск задания':'Пошук завдання'}<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={ru?'Текст или упражнение':'Текст або вправа'}/></label>
      </div></details>
      <nav className="homework-filter-tabs" aria-label={ru?'Состояние заданий':'Стан завдань'}>
        <label className="homework-view-select">{ru?'Показать задания':'Показати завдання'}<select aria-label={ru?'Показать задания':'Показати завдання'} value={filter} onChange={e=>setFilter(parseHomeworkFilter(e.target.value))}>{HOMEWORK_FILTERS.map(key=><option key={key} value={key}>{filterLabels[key]} · {counts[key]}</option>)}</select></label>
        <HomeworkViewPicker key={userId} userId={userId} settings={data?.settings} language={language}/>
      </nav>
      <p className="homework-counts-note">{counts.pending} {ru?'не начато':'не розпочато'} · {counts.progress} {ru?'в процессе':'у процесі'} · {counts.done} {ru?'выполнено':'виконано'} · {counts.archived} {ru?'в архиве':'в архіві'}. {ru?'Сроки — только оставшиеся задания; просроченные входят в «Осталось», а не прибавляются к нему.':'Терміни — лише завдання, що залишилися; прострочені входять у «Залишилося», а не додаються до нього.'}{filter==='week'&&<span> {ru?'Пн–Вс':'Пн–Нд'}: {new Date(homeworkWeek(now).start+'T12:00:00').toLocaleDateString(ru?'ru-RU':'uk-UA')} — {new Date(homeworkWeek(now).end+'T12:00:00').toLocaleDateString(ru?'ru-RU':'uk-UA')}.</span>}</p>
      {filter==='overdue'&&counts.overdue>0&&<section className="hw-debt-summary"><div><strong>{ru?'Разбираем долги':'Розбираємо борги'} · {counts.overdue}</strong><small>{ru?'Сначала старые сроки. Классные работы тоже здесь.':'Спочатку старі терміни. Класні роботи теж тут.'}</small></div>{[...new Set(visible.map(h=>h.subjectId))].map(id=><button className="secondary-button" key={id} onClick={()=>setSubjectFilter(id)}>{subjectName(data?.subjects.find(s=>s.id===id),language)} · {visible.filter(h=>h.subjectId===id).length}</button>)}</section>}
      <FocusQueueLauncher userId={userId} items={visible} subjects={data?.subjects??[]} debtMode={filter==='overdue'}/>
      <p className="homework-filter-result" role="status">{ru?'Показано':'Показано'}: {visible.length} · {ru?'осталось по фильтрам':'залишилося за фільтрами'}: {visible.filter(homeworkRemaining).length}{(filter!=='active'||subjectFilter||kindFilter||search)&&<button className="text-link" onClick={resetFilters}>{ru?'Сбросить фильтры':'Скинути фільтри'}</button>}</p>
      {groups.length ? (
        <div className="homework-groups">
          {groups.map(([date, items]) => (
            <section key={date}>
              <header>
                <span className="date-tile">
                  <strong>{date ? new Date(`${date}T12:00:00`).getDate() : '—'}</strong>
                  <small>
                    {date && new Intl.DateTimeFormat(
                      language === "uk" ? "uk-UA" : "ru-RU",
                      { month: "short" },
                    ).format(new Date(`${date}T12:00:00`))}
                  </small>
                </span>
                <div>
                  <h2>
                    {date ? new Intl.DateTimeFormat(
                      language === "uk" ? "uk-UA" : "ru-RU",
                      { weekday: "long" },
                    ).format(new Date(`${date}T12:00:00`)) : (ru?'Без срока':'Без терміну')}
                  </h2>
                  <p>
                    {items.length} {language === "ru" ? "задания" : "завдання"}
                  </p>
                </div>
              </header>
              <div className="homework-list">
                {items.map(item=><HomeworkCard key={item.id} justSaved={feedback?.id===item.id} item={item} subject={data?.subjects.find(s=>s.id===item.subjectId)} book={data?.books.find(b=>b.id===item.bookId)} now={now} view={selectedView} busy={actionBusy} onOpen={()=>showTask(item.id)} onEdit={()=>{setEditing(item);setOpen(true)}} onToggle={()=>void setStatus(item,homeworkCompleted(item)?'pending':'done')} onStart={()=>void perform(()=>focusStart.start(item))}/>)}
              </div>
            </section>
          ))}
        </div>
      ) : data?.homework.length ? <div className="homework-filter-empty"><strong>{ru?"По этим фильтрам заданий нет":"За цими фільтрами завдань немає"}</strong><button className="secondary-button" onClick={resetFilters}>{ru?"Показать оставшиеся задания":"Показати завдання, що залишилися"}</button></div> : (
        <EmptyState
          title={t("common.noData")}
          detail={t("homework.subtitle")}
          action={
            <button
              className="primary-button"
              onClick={() => {
                setEditing(undefined);
                setOpen(true);
              }}
            >
              <Plus size={16} />
              {t("homework.add")}
            </button>
          }
        />
      )}
      {focusStart.prompt}
      {open&&<HomeworkEditor userId={userId} item={editing} subjects={data?.subjects||[]} books={data?.books||[]} defaultSubject={subjectFilter} onClose={()=>setOpen(false)} onSaved={saved=>{setOpen(false);setEditing(undefined);showTask(saved.id);setMessage(ru?'Задание сохранено':'Завдання збережено');if(saved.status==='progress'&&editing?.status!=='progress')void perform(()=>focusStart.start(saved))}}/>}
      {!open&&selected&&<HomeworkDetails feedback={<HomeworkFeedback value={feedback?.id===selected.id?feedback:undefined} language={language} onDismiss={dismissFeedback}/>} onStart={()=>void perform(()=>focusStart.start(selected))} item={selected} subject={data?.subjects.find(s=>s.id===selected.subjectId)} book={data?.books.find(b=>b.id===selected.bookId)} busy={actionBusy} error={actionError} onClose={()=>showTask()} onEdit={()=>{setEditing(selected);setOpen(true)}} onStatus={status=>void setStatus(selected,status)} onDisposition={debtDisposition=>void perform(()=>updateHomeworkItem(userId,selected,{debtDisposition}))} onArchive={()=>void perform(()=>toggleArchiveHomework(selected))} onDelete={()=>void perform(()=>deleteHomework(selected))} onDeleteAttachment={id=>perform(()=>deleteAttachment(selected,id))} teamsActions={selected.origin==='microsoft-teams'?<><button className="secondary-button" onClick={()=>openMicrosoftTeams(selected.externalUrl)}><ExternalLink size={15}/>Teams</button><button className="secondary-button" disabled={actionBusy||["submitted","returned","excused"].includes(String(selected.externalStatus).toLowerCase())} onClick={()=>{setTeamsSubmitFiles([]);setTeamsSubmitItem(selected)}}><Send size={15}/>{ru?'Сдать в Teams':'Здати в Teams'}</button></>:undefined}/>}
      <Modal
        open={Boolean(teamsSubmitItem)}
        onClose={() => { if (!teamsSubmitting) { setTeamsSubmitItem(null); setTeamsSubmitFiles([]); } }}
        title={language === "ru" ? "Сдать работу в Microsoft Teams" : "Здати роботу в Microsoft Teams"}
        wide
      >
        <div className="teams-submit-dialog">
          <header>
            <span><Send size={20} /></span>
            <div><small>{teamsSubmitItem?.externalClassName}</small><strong>{language === "ru" ? teamsSubmitItem?.descriptionRu ?? teamsSubmitItem?.description : teamsSubmitItem?.description}</strong></div>
          </header>
          <p>{language === "ru" ? "Прикрепите файлы с этого устройства. После подтверждения Studelyx загрузит их в вашу работу и нажмёт «Сдать» в Teams." : "Прикріпіть файли з цього пристрою. Після підтвердження Studelyx завантажить їх до вашої роботи й натисне «Здати» в Teams."}</p>
          <HomeworkAttachmentPicker language={language} files={teamsSubmitFiles} onChange={setTeamsSubmitFiles} />
          <div className="teams-submit-warning"><Paperclip size={15} />{language === "ru" ? "Школа должна разрешить Studelyx доступ EduAssignments.ReadWrite. Отправку нельзя отменить внутри Studelyx." : "Школа має дозволити Studelyx доступ EduAssignments.ReadWrite. Надсилання не можна скасувати всередині Studelyx."}</div>
          <div className="form-actions">
            <button className="secondary-button" type="button" disabled={teamsSubmitting} onClick={() => { setTeamsSubmitItem(null); setTeamsSubmitFiles([]); }}>{t("common.cancel")}</button>
            <button className="primary-button" type="button" disabled={teamsSubmitting} onClick={() => void handInToTeams()}>{teamsSubmitting ? <LoaderCircle className="spin" size={16} /> : <Send size={16} />}{language === "ru" ? "Сдать в Teams" : "Здати в Teams"}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
