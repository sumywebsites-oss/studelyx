import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database/db';
import { useAppStore } from '../store/useAppStore';
import { logoSource } from '../services/appearanceThemesModel';

export function Logo({ compact = false }: { compact?: boolean }) {
  const userId = useAppStore(state => state.userId);
  const settings = useLiveQuery(() => userId ? db.settings.where('userId').equals(userId).first() : undefined, [userId]);
  const src = logoSource(settings?.userId === userId ? settings : undefined);
  return <div className="brand" aria-label="Studelyx">
    <span className="brand-mark"><img key={src} src={src} alt="" onError={event => { if (!event.currentTarget.dataset.fallback) { event.currentTarget.dataset.fallback = 'true'; event.currentTarget.src = '/studelyx-logo.png'; } }}/></span>
    {!compact && <span className="brand-name">Stude<span>lyx</span></span>}
  </div>
}
