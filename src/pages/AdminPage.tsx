import { useLiveQuery } from "dexie-react-hooks";
import { Bug, Check, Flame, Plus, RotateCcw, Snowflake, Sparkles, Trash2, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { Modal } from "../components/Modal";
import { LiveActivityCard } from "../components/LiveActivityCard";
import { DateEventLab } from '../components/DateEventLab';
import { useSearchParams } from 'react-router-dom';
import { AdminWorkspace, adminSections } from '../admin/AdminWorkspace';
import { AdminDirectory } from '../admin/AdminDirectory';
import { AdminPublications } from '../admin/AdminPublications';
import { SocialModerationPanel } from '../components/SocialModerationPanel';
import { SocialReportsPanel } from '../components/SocialReportsPanel';
import { db } from "../database/db";
import { useTranslation } from "../i18n";
import { achievementDefinitions, achievementText } from "../services/achievements";
import { canManageAdminContent, deleteAdminContent, saveAdminContent, setAdminContentStatus, subscribeAdminContent, type AdminContentEntry } from "../services/contentAdmin";
import { firebaseAuth } from "../services/firebase";
import { AdminContentEditor } from "../components/AdminContentEditor";
import { adminDraftId } from "../services/adminDrafts";
import { deleteSupportReport, subscribeSupportReports, type SupportReport } from "../services/supportReports";
import { useAppStore } from "../store/useAppStore";
import { recordNotificationHistory } from "../services/notificationHistory";
import { recordDailyVisit } from "../services/streaks";
import { DeveloperLabPage } from "./DeveloperLabPage";
import { NotificationTestBench } from "../components/NotificationTestBench";
import { LessonReviewTestBench } from "../components/LessonReviewTestBench";
import { TestProfileCard } from '../components/TestProfileCard';

export function AdminPage({ onSignOut }: {onSignOut: () => void}) {
  const { language } = useTranslation();
  const ru = language === "ru";
  const userId = useAppStore((state) => state.userId)!;
  const settings = useLiveQuery(() => db.settings.where("userId").equals(userId).first(), [userId]);
  const [params] = useSearchParams();
  const owner = canManageAdminContent();
  const tab = adminSections.find(item => item.id === params.get("section") && (item.id !== "support" || owner))?.id ?? "content";
  const [contentPending, setContentPending] = useState(true);
  const [contentError, setContentError] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportPending, setReportPending] = useState(true);
  const [entries, setEntries] = useState<AdminContentEntry[]>([]);
  const [editing, setEditing] = useState<AdminContentEntry | null | "new">(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const ownerUid = firebaseAuth.currentUser?.uid ?? "";
  const localDrafts = useLiveQuery(() => db.adminDrafts.where("userId").equals(userId).filter(row => row.ownerUid === ownerUid).toArray(), [userId,ownerUid]) ?? [];
  const [reports, setReports] = useState<SupportReport[]>([]);
  const [selectedAchievement, setSelectedAchievement] = useState(achievementDefinitions[0]?.id ?? "");
  const [streakValue, setStreakValue] = useState(0);
  useEffect(() => subscribeAdminContent(items => {setEntries(items); setContentPending(false)}, message => {setContentError(message); setContentPending(false)}), []);
  useEffect(() => {
    if (tab !== "support") return;
    setReportError(""); setReportPending(true);
    return subscribeSupportReports(items => {setReports(items); setReportPending(false)}, message => {setReportError(message); setReportPending(false)});
  }, [tab]);
  useEffect(() => {setError(""); setNotice("")}, [tab]);
  useEffect(() => { setStreakValue(settings?.currentStreak ?? 0); }, [settings?.currentStreak]);

  const run = async (action: () => Promise<void>, success = "") => {
    setBusy(true); setError(""); setNotice("");
    try { await action(); if (success) setNotice(success); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };

  const grantAchievements = async (mode: "selected" | "all") => {
    if (!settings) return;
    const now = new Date().toISOString();
    const unlocked = { ...(settings.unlockedAchievements ?? {}) };
    const ids = mode === "all" ? achievementDefinitions.map((item) => item.id) : [selectedAchievement];
    const grantedIds = ids.filter((id) => Boolean(id) && !unlocked[id]);
    grantedIds.forEach((id) => { unlocked[id] = now; });
    await run(async () => {
      await db.settings.update(settings.id, { unlockedAchievements: unlocked });
      await Promise.all(grantedIds.map((id) => {
        const item = achievementDefinitions.find((achievement) => achievement.id === id);
        return recordNotificationHistory({ userId, type: "achievement", title: ru ? "Получено достижение" : "Отримано досягнення", body: item ? achievementText(item.title, language) : id, sourceKey: `admin-achievement:${id}:${now}`, actionPath: "/achievements" });
      }));
      window.dispatchEvent(new CustomEvent("studelyx:sound", { detail: { tone: "achievement" } }));
    }, mode === "all" ? (ru ? "Выданы все достижения" : "Видано всі досягнення") : (ru ? "Достижение выдано" : "Досягнення видано"));
  };

  const resetAchievements = async () => {
    if (!settings) return;
    await run(() => db.settings.update(settings.id, { unlockedAchievements: {} }).then(() => undefined), ru ? "Достижения сброшены" : "Досягнення скинуто");
  };

  const saveStreak = async () => {
    if (!settings) return;
    const value = Math.max(0, Math.min(5000, Math.round(streakValue)));
    await run(async () => {
      await db.settings.update(settings.id, { currentStreak: value, longestStreak: Math.max(settings.longestStreak ?? 0, value) });
      await recordDailyVisit(userId);
    }, ru ? "Серия обновлена" : "Серію оновлено");
  };

  const setFreezes = async (value: number) => {
    if (!settings) return;
    await run(() => db.settings.update(settings.id, { streakFreezes: Math.max(0, Math.min(3, value)) }).then(() => undefined), ru ? "Заморозки обновлены" : "Заморозки оновлено");
  };


  return <AdminWorkspace tab={tab} ru={ru} owner={owner} onSignOut={onSignOut} actions={tab === "content" && <button className="primary-button" onClick={() => setEditing("new")}><Plus size={16}/>{ru ? "Создать запись" : "Створити запис"}</button>}>
    {error && <div className="cloud-message warning">{error}</div>}
    {tab === 'content' && localDrafts.length > 0 && <section className="card" style={{padding:16,display:'grid',gap:10}}><strong>{ru?'Локальные черновики':'Локальні чернетки'} · {localDrafts.length}</strong>{localDrafts.map(draft => {
      const original = entries.find(entry => entry.id === draft.entryId);
      return <button className="secondary-button" key={draft.id} disabled={draft.entryId !== 'new' && !original} title={!original && draft.entryId !== 'new' ? (ru?'Исходная публикация не загружена или удалена. Черновик сохранён на устройстве.':'Початкова публікація не завантажена або видалена. Чернетку збережено на пристрої.') : undefined} onClick={() => setEditing(draft.entryId === 'new' ? 'new' : original!)}>{draft.fields.title || (ru?'Новая запись':'Новий запис')}{draft.id===adminDraftId(userId,ownerUid)?' · '+(ru?'продолжить':'продовжити'):''}</button>
    })}</section>}
    {notice && <div className="cloud-message success"><Check size={15} />{notice}</div>}
    {tab === 'dates' && <DateEventLab userId={userId} language={language} />}
    {tab === "activity" && <LiveActivityCard ru={ru} />}

    {tab === "content" && (contentError ? <p role="alert">{contentError}</p> : <AdminPublications items={entries} pending={contentPending} busy={busy} ru={ru} edit={setEditing}
      changeStatus={(entry,status) => void run(() => setAdminContentStatus(entry.id,status))} remove={entry=>void run(()=>deleteAdminContent(entry.id))}/>)}
    {tab === "support" && (reportError ? <p role="alert">{reportError}</p> : reportPending ? <p role="status">{ru ? "Загрузка…" : "Завантаження…"}</p> : <SupportInbox reports={reports} ru={ru} busy={busy} run={run}/>)}
    {tab === "users" && <AdminDirectory ru={ru}/>}
    {tab === "debug" && <DeveloperLabPage embedded />}
    {tab === "notifications" && <NotificationTestBench language={language} />}
    {tab === "reviews" && <LessonReviewTestBench language={language} />}
    {tab === "profile" && <TestProfileCard language={language}/>}
    {tab === 'moderation' && <><SocialReportsPanel ru={ru} /><SocialModerationPanel ru={ru} /></>}
    {tab === "profile" && <div className="developer-profile-tools">
      {tab === "profile" && <section className="card developer-tool-card"><header><span><Trophy size={20} /></span><div><h2>{ru ? "Достижения" : "Досягнення"}</h2><p>{ru ? "Выдать одно достижение или открыть всю коллекцию для проверки интерфейса." : "Видати одне досягнення або відкрити всю колекцію для перевірки інтерфейсу."}</p></div></header><label><span>{ru ? "Достижение" : "Досягнення"}</span><select value={selectedAchievement} onChange={(event) => setSelectedAchievement(event.target.value)}>{achievementDefinitions.map((item) => <option value={item.id} key={item.id}>{achievementText(item.title, language)}</option>)}</select></label><div className="developer-tool-actions"><button className="secondary-button" disabled={busy} onClick={() => void grantAchievements("selected")}><Sparkles size={15} />{ru ? "Выдать выбранное" : "Видати вибране"}</button><button className="primary-button" disabled={busy} onClick={() => void grantAchievements("all")}><Trophy size={15} />{ru ? "Выдать все" : "Видати всі"}</button><button className="danger-button" disabled={busy} onClick={() => void resetAchievements()}><RotateCcw size={15} />{ru ? "Сбросить" : "Скинути"}</button></div></section>}
      {tab === "profile" && <section className="card developer-tool-card"><header><span><Flame size={20} /></span><div><h2>{ru ? "Серия посещений" : "Серія відвідувань"}</h2><p>{ru ? "Поставь нужное количество дней и проверь огонёк, медали и достижения." : "Встанови потрібну кількість днів і перевір вогник, медалі й досягнення."}</p></div></header><label><span>{ru ? "Дней подряд" : "Днів поспіль"}</span><input type="number" min={0} max={5000} value={streakValue} onChange={(event) => setStreakValue(Number(event.target.value))} /></label><div className="developer-tool-actions"><button className="primary-button" disabled={busy} onClick={() => void saveStreak()}><Flame size={15} />{ru ? "Применить серию" : "Застосувати серію"}</button></div></section>}
      {tab === "profile" && <section className="card developer-tool-card"><header><span><Snowflake size={20} /></span><div><h2>{ru ? "Заморозки" : "Заморозки"}</h2><p>{ru ? "Быстро проверь состояния без заморозок и с полным запасом." : "Швидко перевір стани без заморозок і з повним запасом."}</p></div></header><div className="developer-tool-actions"><button className="secondary-button" disabled={busy} onClick={() => void setFreezes(0)}>0</button><button className="secondary-button" disabled={busy} onClick={() => void setFreezes(1)}>1</button><button className="primary-button" disabled={busy} onClick={() => void setFreezes(3)}>3</button></div></section>}
    </div>}

    {editing && <AdminContentEditor key={ownerUid+userId+(editing==='new'?'new':editing.id)} entry={editing} userId={userId} ownerUid={ownerUid} ru={ru} onClose={() => setEditing(null)} onSave={async fields => {
      await saveAdminContent({id:editing==='new'?undefined:editing.id,type:fields.type,status:fields.status,version:fields.version.trim()||undefined,title:fields.title.trim(),description:fields.description.trim(),changes:fields.changes.split('\n').map(line=>line.trim()).filter(Boolean),imageData:fields.imageData||undefined,publishAt:fields.status==='published'?new Date().toISOString():undefined});
      setNotice(ru?'Запись сохранена':'Запис збережено');
    }}/>}
  </AdminWorkspace>;
}

function SupportInbox({reports, busy, ru, run}: {reports: SupportReport[]; busy: boolean; ru: boolean; run: (action: () => Promise<void>) => Promise<void>}) {
  return <>
    <section className="admin-content-list admin-reports-list card"><header><strong>{ru ? "Входящие поддержки" : "Вхідні підтримки"}</strong><small>{reports.length}</small></header>{reports.length ? reports.map((report) => <article key={report.id}><span className="admin-entry-type type-report">{report.imageData ? <img src={report.imageData} alt="" /> : <Bug size={17} />}</span><div><small>{report.category} · {report.userEmail}</small><strong>{report.title}</strong><p>{report.description}</p>{report.imageData && <SupportReportImage report={report} ru={ru} />}</div><i className="admin-entry-status">{new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { dateStyle: "short" }).format(new Date(report.createdAt))}</i><div className="admin-entry-actions"><button aria-label={(ru ? "Удалить обращение " : "Видалити звернення ") + report.title} className="icon-button danger-soft" disabled={busy} onClick={() => void run(() => deleteSupportReport(report.id))}><Trash2 size={16} /></button></div></article>) : <p className="admin-empty">{ru ? "Новых обращений нет." : "Нових звернень немає."}</p>}</section>
  </>;
}

function SupportReportImage({ report, ru }: { report: SupportReport; ru: boolean }) {
  const [open, setOpen] = useState(false);
  if (!report.imageData) return null;
  return <>
    <button type="button" className="admin-report-photo-button" onClick={() => setOpen(true)}>
      {ru ? "Открыть фото" : "Відкрити фото"}
    </button>
    <Modal open={open} onClose={() => setOpen(false)} title={ru ? "Фото из отчёта" : "Фото зі звіту"} wide>
      <div className="admin-report-photo-preview">
        <img src={report.imageData} alt={report.title} />
      </div>
    </Modal>
  </>;
}
