import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { CONTENT_REACTION_GROUPS } from "../services/contentSocial";
import type { Language } from "../types";

const EMOJI_SEARCH_WORDS: Record<string, string> = {
  "❤️": "сердце любовь кохання heart love",
  "😭": "плач грусть сум сумно cry sad",
  "🔥": "огонь вогонь fire",
  "💯": "сто отлично відмінно hundred",
  "😍": "любовь нравится подобається love",
  "🥺": "просьба милый милий please cute",
  "😡": "злость злий angry",
  "🤯": "шок shock",
  "🤔": "думаю думаю think",
  "👍": "лайк хорошо добре like yes",
  "👎": "дизлайк плохо погано dislike no",
  "👏": "аплодисменты оплески clap",
  "🙏": "спасибо дякую please thanks",
  "🎉": "праздник свято party",
  "✨": "блеск зірки sparkles",
  "🏆": "кубок победа перемога trophy",
  "📚": "книги учеба навчання books study",
  "🎓": "школа учеба навчання school",
  "⭐": "звезда зірка star",
};

export function EmojiPicker({ onSelect, selected, language }: { onSelect: (emoji: string) => void; selected?: string; language: Language }) {
  const [category, setCategory] = useState<(typeof CONTENT_REACTION_GROUPS)[number]["id"]>(CONTENT_REACTION_GROUPS[0].id);
  const [search, setSearch] = useState("");
  const emojis = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (query) {
      return [...new Set(CONTENT_REACTION_GROUPS.flatMap((group) => [...group.items]))]
        .filter((emoji) => emoji.includes(query) || EMOJI_SEARCH_WORDS[emoji]?.includes(query));
    }
    return CONTENT_REACTION_GROUPS.find((group) => group.id === category)?.items ?? CONTENT_REACTION_GROUPS[0].items;
  }, [category, search]);
  return <div className="emoji-picker" role="dialog" aria-label={language === "ru" ? "Выбор эмоции" : "Вибір емоції"}>
    <label className="emoji-picker-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={language === "ru" ? "Поиск эмоции" : "Пошук емоції"} /></label>
    <div className="emoji-picker-categories">{CONTENT_REACTION_GROUPS.map((group) => <button type="button" className={category === group.id ? "active" : ""} title={group.label} onClick={() => { setCategory(group.id); setSearch(""); }} key={group.id}>{group.icon}</button>)}</div>
    <div className="emoji-picker-grid">{emojis.length ? emojis.map((emoji) => <button type="button" className={selected === emoji ? "active" : ""} onClick={() => onSelect(emoji)} key={emoji}>{emoji}</button>) : <small>{language === "ru" ? "Ничего не найдено" : "Нічого не знайдено"}</small>}</div>
  </div>;
}
