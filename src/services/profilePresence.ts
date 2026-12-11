import { publicProfileCapabilities, type PublicStudelyxProfile } from "./userDirectory";

export function visibleProfilePresence(profile: PublicStudelyxProfile, viewerUid: string, ru: boolean, now = Date.now()) {
  if (!publicProfileCapabilities(profile, viewerUid).canViewLastSeen || profile.presenceStatus === "invisible") return null;
  const lastSeen = Date.parse(profile.lastSeenAt);
  if (!Number.isFinite(lastSeen)) return null;
  const status = now - lastSeen < 150_000 ? (profile.presenceStatus ?? "away") : "offline";
  const label = status === "online" ? (ru ? "В сети" : "У мережі")
    : status === "dnd" ? (ru ? "Не беспокоить" : "Не турбувати")
    : status === "away" ? (ru ? "Нет на месте" : "Немає на місці")
    : `${ru ? "Последняя активность" : "Остання активність"}: ${new Date(lastSeen).toLocaleString(ru ? "ru-RU" : "uk-UA", { dateStyle: "short", timeStyle: "short" })}`;
  return { status, label };
}
