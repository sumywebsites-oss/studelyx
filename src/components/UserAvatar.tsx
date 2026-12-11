import { CircleUserRound } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useEffect, useState } from 'react'
import type { User } from '../types'
import { profileInitials } from '../services/profile'

export function UserAvatar({ user, className, style }: { user?: Pick<User, 'name' | 'avatar' | 'avatarImage' | 'avatarUrl' | 'accent' | 'avatarShape'>; className: string; style?: CSSProperties }) {
  const legacyAvatar = typeof user?.avatar === 'string' && /^(data:|blob:|https?:\/|\/)/.test(user.avatar) ? user.avatar : ''
  const image = user?.avatarImage || user?.avatarUrl || legacyAvatar
  const allowImage = typeof image === 'string' && (image.startsWith('data:') || image.startsWith('blob:') || image.startsWith('/') || image.startsWith('https://') || image.startsWith('http://'))
  const [failedImage, setFailedImage] = useState('')
  useEffect(() => setFailedImage(''), [image])
  const showImage = allowImage && failedImage !== image
  return <span className={`${className}${user?.avatarShape === 'square' ? ' avatar-square' : ' avatar-circle'}`} style={{ background: user?.accent, ...style }} aria-hidden="true">
    {showImage ? <img src={image as string} alt="" onError={() => setFailedImage(image as string)} /> : user?.name ? profileInitials(user.name) : <CircleUserRound size={19} />}
  </span>
}
