import type { ComponentPropsWithoutRef } from 'react'
import './Switch.css'

type SwitchProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'role'>

/** Native input keeps keyboard, label, disabled and FormData behavior identical. */
export function Switch({ className = '', ...props }: SwitchProps) {
  return <input {...props} type="checkbox" role="switch" className={`switch app-switch ${className}`} />
}
