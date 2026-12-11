import { Inbox } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <div className="empty-state">
    <span><Inbox size={22} /></span>
    <strong>{title}</strong>
    {detail && <p>{detail}</p>}
    {action}
  </div>
}
