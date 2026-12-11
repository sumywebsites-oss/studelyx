import { Bookmark } from 'lucide-react'
import { useEffect, useState } from 'react'

export function BookmarkToast({ message, visible, type = 'add' }: { message: string; visible: boolean; type?: 'add' | 'remove' }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (visible) { setShow(true); const timer = setTimeout(() => setShow(false), 2200); return () => clearTimeout(timer) }
  }, [visible])
  if (!show) return null
  return <div className={`bookmark-toast ${type}`}>
    <span className="bookmark-toast-icon"><Bookmark size={20} fill={type === 'add' ? 'currentColor' : 'none'} /></span>
    <span>{message}</span>
  </div>
}
