import { useEffect, useState } from "react";
import type { PublicStudelyxProfile } from "../services/userDirectory";
import { visibleProfilePresence } from "../services/profilePresence";
import { UserAvatar } from "./UserAvatar";

type Props = { profile: PublicStudelyxProfile; viewerUid: string; ru: boolean };

function usePresence({ profile, viewerUid, ru }: Props) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return visibleProfilePresence(profile, viewerUid, ru, now);
}

export function ProfileAvatar({ large = false, ...props }: Props & { large?: boolean }) {
  const presence = usePresence(props);
  const { profile } = props;
  return <span className={`presence-avatar${large ? " presence-avatar-large" : ""}`}>
    <UserAvatar user={{ name: profile.displayName, avatar: profile.avatar || "", avatarImage: profile.avatar, accent: "#6f91d8" }} className={`community-avatar${large ? " public-profile-avatar" : ""}`} />
    {presence && <span className={`avatar-status is-${presence.status}`} role="img" aria-label={presence.label} title={presence.label} />}
  </span>;
}

export function ProfilePresence(props: Props) {
  const presence = usePresence(props);
  return presence ? <small className={`community-presence is-${presence.status}`}>{presence.label}</small> : null;
}
