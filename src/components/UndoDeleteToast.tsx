import { RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  UNDO_DELETE_EVENT,
  type UndoDeleteRequest,
} from "../services/undoDelete";
import { useTranslation } from "../i18n";
import { useAppStore } from "../store/useAppStore";

type ActiveUndo = UndoDeleteRequest & { token: number; duration: number };

export function UndoDeleteToast() {
  const { language } = useTranslation();
  const [active, setActive] = useState<ActiveUndo | null>(null);
  const [busy, setBusy] = useState(false);
  const nextToken = useRef(0);
  const userId = useAppStore((state) => state.userId);

  useEffect(() => {
    setActive(null);
    const onUndoRequest = (event: Event) => {
      const detail = (event as CustomEvent<UndoDeleteRequest>).detail;
      if (detail.userId && detail.userId !== useAppStore.getState().userId) return;
      setActive({
        ...detail,
        duration: Math.max(2500, detail.duration ?? 6000),
        token: ++nextToken.current,
      });
    };
    window.addEventListener(UNDO_DELETE_EVENT, onUndoRequest);
    return () => window.removeEventListener(UNDO_DELETE_EVENT, onUndoRequest);
  }, [userId]);

  useEffect(() => {
    if (!active || busy) return;
    const timer = window.setTimeout(() => setActive(null), active.duration);
    return () => window.clearTimeout(timer);
  }, [active, busy]);

  if (!active) return null;

  return (
    <aside
      className="undo-delete-toast"
      role="status"
      aria-live="polite"
      style={{ "--undo-duration": `${active.duration}ms` } as CSSProperties}
    >
      <span>{active.message}</span>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          const request = active;
          setBusy(true);
          try {
            await request.undo();
            setActive((current) => current?.token === request.token ? null : current);
          } catch (error) {
            setActive((current) => current?.token === request.token ? { ...current, message: error instanceof Error ? error.message : (language === "ru" ? "Не удалось восстановить" : "Не вдалося відновити") } : current);
          } finally { setBusy(false); }
        }}
      >
        <RotateCcw size={15} />
        {language === "ru" ? "Отменить" : "Скасувати"}
      </button>
      <button
        className="undo-delete-close"
        type="button"
        onClick={() => setActive(null)}
        aria-label={language === "ru" ? "Закрыть" : "Закрити"}
      >
        <X size={14} />
      </button>
      <i key={active.token} />
    </aside>
  );
}
