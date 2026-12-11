import { useLiveQuery } from "dexie-react-hooks";
import { Award, BookOpen, Bookmark, Calculator, CalendarCheck, CheckCircle2, Flame, Heart, LibraryBig, Link2, ListChecks, LockKeyhole, Tags, Trophy, Medal } from "lucide-react";
import "./AchievementCollection.css";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import { useState } from "react";
import { useTranslation } from "../i18n";
import { achievementText, getAchievementSnapshot, type AchievementDifficulty, type AchievementIcon } from "../services/achievements";
import { useAppStore } from "../store/useAppStore";

const icons: Record<AchievementIcon, typeof Trophy> = {
  book: LibraryBig,
  link: Link2,
  homework: ListChecks,
  check: CheckCircle2,
  reader: BookOpen,
  bookmark: Bookmark,
  heart: Heart,
  subject: Tags,
  calendar: CalendarCheck,
  medal: Medal,
  streak: Flame,
  calculator: Calculator,
};

const difficultyCopy: Record<AchievementDifficulty, { uk: string; ru: string; en: string }> = {
  easy: { uk: "Легке", ru: "Лёгкое", en: "Easy" },
  normal: { uk: "Звичайне", ru: "Обычное", en: "Normal" },
  hard: { uk: "Складне", ru: "Сложное", en: "Hard" },
  legendary: { uk: "Легендарне", ru: "Легендарное", en: "Legendary" },
  impossible: { uk: "Неможливе", ru: "Невозможное", en: "Impossible" },
};

const difficultyOrder: AchievementDifficulty[] = ["easy", "normal", "hard", "legendary", "impossible"];
const categoryNames = {
  uk: { easy: 'Легкі', normal: 'Звичайні', hard: 'Складні', legendary: 'Легендарні', impossible: 'Неможливі' },
  ru: { easy: 'Лёгкие', normal: 'Обычные', hard: 'Сложные', legendary: 'Легендарные', impossible: 'Невозможные' },
  en: { easy: 'Easy', normal: 'Normal', hard: 'Hard', legendary: 'Legendary', impossible: 'Impossible' },
};

export function AchievementsPage() {
  const { language } = useTranslation();
  const userId = useAppStore((state) => state.userId)!;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const snapshot = useLiveQuery(() => getAchievementSnapshot(userId), [userId]);
  const items = snapshot?.achievements ?? [];
  const unlockedCount = items.filter((item) => item.unlocked).length;
  const selected = items.find((item) => item.id === selectedId);
  const SelectedIcon = selected ? icons[selected.icon] : Trophy;
  const ru = language === "ru";
  const locale = language === "uk" ? "uk-UA" : ru ? "ru-RU" : "en-GB";
  const copy = language === "uk"
    ? { title: "Досягнення", subtitle: "Нагороди за те, як ти облаштовуєш і використовуєш Studelyx", progress: "Загальний прогрес", unlocked: "відкрито", received: "Отримано", locked: "Ще не відкрито" }
    : language === "ru"
      ? { title: "Достижения", subtitle: "Награды за то, как ты настраиваешь и используешь Studelyx", progress: "Общий прогресс", unlocked: "открыто", received: "Получено", locked: "Ещё не открыто" }
      : { title: "Achievements", subtitle: "Rewards for setting up and using Studelyx", progress: "Overall progress", unlocked: "unlocked", received: "Unlocked", locked: "Not unlocked yet" };
  const badgesTitle = ru ? 'Мои значки' : language === 'uk' ? 'Мої значки' : 'My badges';
  const earnedTitle = ru ? 'Получены' : language === 'uk' ? 'Отримані' : 'Earned';
  const availableTitle = ru ? 'Можно получить' : language === 'uk' ? 'Можна отримати' : 'Available';
  return <div className="achievements-page">
    <PageHeader title={copy.title} subtitle={copy.subtitle} />
    <section className="achievement-summary card">
      <span><Trophy size={26} /></span>
      <div><small>{copy.progress}</small><strong>{unlockedCount} / {items.length}</strong><div className="achievement-progress"><i style={{ width: `${items.length ? unlockedCount / items.length * 100 : 0}%` }} /></div></div>
      <button type="button" className="secondary-button achievement-collection-trigger" aria-haspopup="dialog" disabled={!items.length}
        onClick={()=>setSelectedId((items.find(item=>item.unlocked) ?? items[0]).id)}><Award size={17}/>{badgesTitle}</button>
    </section>
    <div className="achievement-groups">
      {difficultyOrder.map((level) => {
        const levelItems = items.filter((item) => item.difficulty === level);
        if (!levelItems.length) return null;
        const name = categoryNames[language === 'uk' || language === 'ru' ? language : 'en'][level];
        const earned = levelItems.filter(item => item.unlocked).length;
        const medal = (ru ? 'Медаль за категорию' : language === 'uk' ? 'Медаль за категорію' : 'Category medal') + ' · ' + name;
        return <section className="achievement-group" data-difficulty={level} key={level}>
          <header><span>{name}</span>
            <div className="achievement-group-status">
              <progress aria-label={name} value={earned} max={levelItems.length}/>
              <small>{earned}/{levelItems.length}</small>
              {earned === levelItems.length && <span className="achievement-group-medal" role="img" aria-label={medal} title={medal}><Medal size={20} aria-hidden="true"/></span>}
            </div>
          </header>
          <div className="achievement-grid">{levelItems.map((item) => {
        const Icon = icons[item.icon];
        const itemDifficulty = difficultyCopy[item.difficulty];
        return <button type="button" onClick={() => setSelectedId(item.id)} className={`achievement-card card${item.unlocked ? " unlocked" : " locked"}`} data-difficulty={item.difficulty} key={item.id}>
          <span className="achievement-badge">{item.unlocked ? <Icon size={25} /> : <LockKeyhole size={21} />}</span>
          <div className="achievement-card-copy">
            <small className="achievement-card-state">{item.unlocked ? copy.received : copy.locked}</small>
            <span className="achievement-difficulty">{language === "uk" ? itemDifficulty.uk : language === "ru" ? itemDifficulty.ru : itemDifficulty.en}</span>
            <h2>{achievementText(item.title, language)}</h2>
            <p>{ru ? "Нажмите, чтобы узнать подробнее" : language === "uk" ? "Натисніть, щоб дізнатися більше" : "Open for details"}</p>
          </div>
          <div className="achievement-card-progress"><div><i style={{ width: `${item.unlocked ? 100 : item.progress * 100}%` }} /></div><span>{item.unlocked ? item.goal : Math.min(item.value, item.goal)} / {item.goal}</span></div>
          {item.unlockedAt && <time>{new Intl.DateTimeFormat(language === "uk" ? "uk-UA" : language === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(item.unlockedAt))}</time>}
        </button>;
      })}</div>
        </section>;
      })}
    </div>
    <Modal open={Boolean(selected)} onClose={() => setSelectedId(null)} title={badgesTitle} wide className="achievement-detail-modal">
      {selected && <div className="badge-collection">
        <nav className="badge-shelf" aria-label={badgesTitle}>
          {[true,false].map(earned => <section key={String(earned)}><h3>{earned ? earnedTitle : availableTitle} <small>{items.filter(item=>item.unlocked===earned).length}</small></h3>
            <div>{items.filter(item=>item.unlocked===earned).map(item => {
              const Icon = icons[item.icon];
              const title = achievementText(item.title,language);
              return <button key={item.id} type="button" data-difficulty={item.difficulty} aria-label={title}
                title={title} aria-pressed={selected.id===item.id} onClick={()=>setSelectedId(item.id)}><Icon size={21}/><small>{item.goal}</small></button>;
            })}</div></section>)}
        </nav>
        <div className="achievement-detail" data-difficulty={selected.difficulty}>
        <header><span className="achievement-badge"><SelectedIcon size={38} /></span><div><span className="achievement-difficulty">{achievementText(difficultyCopy[selected.difficulty], language)}</span><h3>{achievementText(selected.title,language)}</h3><p>{selected.unlocked ? copy.received : copy.locked}</p></div></header>
        <section><h3>{ru ? "Как получить" : language === "uk" ? "Як отримати" : "How to unlock"}</h3><p>{achievementText(selected.description, language)}.</p><small>{selected.metric === "daysInApp"
          ? (ru ? "Считаются полные дни с даты создания этого профиля." : language === "uk" ? "Враховуються повні дні від дати створення цього профілю." : "Counts full days since this profile was created.")
          : selected.metric === "pagesOpened"
            ? (ru ? "Учитываются открытия страниц, записанные в истории этого профиля." : language === "uk" ? "Враховуються відкриття сторінок, записані в історії цього профілю." : "Counts page openings recorded in this profile’s history.")
            : (ru ? "Прогресс относится к текущему профилю. Полученная награда сохраняется, даже если связанные материалы позже удалены." : language === "uk" ? "Прогрес стосується поточного профілю. Отримана нагорода зберігається, навіть якщо пов’язані матеріали згодом видалено." : "Progress belongs to this profile. Earned rewards remain unlocked even if related items are later deleted.")}</small></section>
        <section><div className="achievement-detail-progress-label"><strong>{ru ? "Прогресс достижения" : language === "uk" ? "Прогрес досягнення" : "Achievement progress"}</strong><b>{selected.unlocked ? 100 : Math.round(selected.progress * 100)}%</b></div><div className="achievement-progress" role="progressbar" aria-valuenow={selected.unlocked ? selected.goal : Math.min(selected.value, selected.goal)} aria-valuemin={0} aria-valuemax={selected.goal}><i style={{ width: `${selected.unlocked ? 100 : selected.progress * 100}%` }} /></div><small>{selected.unlocked ? selected.goal : Math.min(selected.value, selected.goal)} / {selected.goal}{!selected.unlocked && ` · ${ru ? "Осталось" : language === "uk" ? "Залишилося" : "Remaining"}: ${Math.max(0, selected.goal - selected.value)}`}</small></section>
        {selected.unlockedAt && <section className="achievement-unlocked-time"><CheckCircle2 size={20} /><div><strong>{copy.received}</strong><time dateTime={selected.unlockedAt}>{new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "medium" }).format(new Date(selected.unlockedAt))}</time></div></section>}
      </div></div>}
    </Modal>
  </div>;
}
