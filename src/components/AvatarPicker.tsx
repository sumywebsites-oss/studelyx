import { ImagePlus, KeyRound, LoaderCircle, Search, Sparkles } from "lucide-react";
import { GiphyFetch } from "@giphy/js-fetch-api";
import { useRef, useState } from "react";
import type { Language } from "../types";
import { Modal } from "./Modal";

type GiphyItem = { id: string; title: string; images: { fixed_width?: { url?: string }; original?: { url?: string } } };
const RECENTS_KEY = "studyflow-recent-gif-avatars";
const GIPHY_KEY = "studyflow-giphy-api-key";

export function AvatarPicker({ open, language, currentImage, onClose, onChooseFile, onChooseUrl }: {
  open: boolean;
  language: Language;
  currentImage?: string;
  onClose: () => void;
  onChooseFile: (file: File) => void;
  onChooseUrl: (url: string) => void;
}) {
  const ru = language === "ru";
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"start" | "giphy">("start");
  const [query, setQuery] = useState("");
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(GIPHY_KEY) ?? String(import.meta.env.VITE_GIPHY_API_KEY ?? ""));
  const [items, setItems] = useState<GiphyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recents, setRecents] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(RECENTS_KEY) ?? "[]") as string[]; } catch { return []; }
  });

  const chooseUrl = (url: string) => {
    const next = [url, ...recents.filter((item) => item !== url)].slice(0, 6);
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
    setRecents(next);
    onChooseUrl(url);
    setMode("start");
  };
  const search = async () => {
    if (!apiKey.trim()) { setError(ru ? "Добавьте ключ GIPHY API." : "Додайте ключ GIPHY API."); return; }
    if (!query.trim()) return;
    setLoading(true); setError("");
    try {
      localStorage.setItem(GIPHY_KEY, apiKey.trim());
      const client = new GiphyFetch(apiKey.trim());
      const result = await client.search(query.trim().slice(0, 50), { limit: 18, rating: "g", lang: language === "uk" ? "uk" : language });
      const mapped: GiphyItem[] = result.data.map((item) => ({ id: String(item.id), title: item.title, images: { fixed_width: { url: item.images.fixed_width?.url }, original: { url: item.images.original?.url } } }));
      setItems(mapped);
      if (!mapped.length) setError(ru ? "Ничего не найдено." : "Нічого не знайдено.");
    } catch { setError(ru ? "GIPHY не ответил. Проверьте ключ и интернет." : "GIPHY не відповів. Перевірте ключ та інтернет."); }
    finally { setLoading(false); }
  };

  return <Modal open={open} onClose={() => { setMode("start"); onClose(); }} title={mode === "giphy" ? (ru ? "Выбрать GIF" : "Обрати GIF") : (ru ? "Изображение профиля" : "Зображення профілю")}>
    <div className="avatar-picker">
      {mode === "start" ? <>
        <div className="avatar-picker-actions">
          <button type="button" onClick={() => inputRef.current?.click()}><ImagePlus size={27} /><strong>{ru ? "Загрузить изображение" : "Завантажити зображення"}</strong><small>PNG, JPG, WEBP или GIF</small></button>
          <button type="button" onClick={() => setMode("giphy")}><Sparkles size={27} /><strong>{ru ? "Найти GIF" : "Знайти GIF"}</strong><small>GIPHY</small></button>
        </div>
        <input ref={inputRef} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => { const file = event.target.files?.[0]; if (file) { onChooseFile(file); setMode("start"); } event.target.value = ""; }} />
        {(currentImage || recents.length > 0) && <section className="avatar-recents"><strong>{ru ? "Недавние аватары" : "Недавні аватари"}</strong><div>{[currentImage, ...recents].filter((item, index, all): item is string => Boolean(item) && all.indexOf(item) === index).slice(0, 6).map((url) => <button type="button" onClick={() => chooseUrl(url)} key={url}><img src={url} alt="" /></button>)}</div></section>}
      </> : <>
        <div className="giphy-search-bar"><Search size={17} /><input value={query} maxLength={50} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void search(); }} placeholder={ru ? "Например: кот, учёба, аниме" : "Наприклад: кіт, навчання, аніме"} /><button className="primary-button" type="button" disabled={loading || !query.trim()} onClick={() => void search()}>{loading ? <LoaderCircle className="spin" size={16} /> : <Search size={16} />}{ru ? "Найти" : "Знайти"}</button></div>
        {!String(import.meta.env.VITE_GIPHY_API_KEY ?? "") && <label className="giphy-key-field"><KeyRound size={15} /><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="GIPHY API key" /><small>{ru ? "Ключ сохраняется только на этом устройстве" : "Ключ зберігається лише на цьому пристрої"}</small></label>}
        {error && <p className="form-error">{error}</p>}
        <div className="giphy-results">{items.map((item) => { const url = item.images.original?.url ?? item.images.fixed_width?.url; const preview = item.images.fixed_width?.url ?? url; return url && <button type="button" onClick={() => chooseUrl(url)} title={item.title} key={item.id}><img src={preview} alt={item.title} loading="lazy" /></button>; })}</div>
        <footer className="giphy-footer"><button className="secondary-button" type="button" onClick={() => setMode("start")}>{ru ? "Назад" : "Назад"}</button><span>GIPHY SDK · Powered by GIPHY</span></footer>
      </>}
    </div>
  </Modal>;
}
