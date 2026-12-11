import type { AccountProvider } from '../services/accountAuth'

export type AuthProvider = 'google' | AccountProvider

export function AuthProviderLogo({ provider, size = 20 }: { provider: AuthProvider; size?: number }) {
  if (provider === 'github') return <svg className="auth-provider-logo" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297C5.37.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.043-1.61-4.043-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.807 1.305 3.492.998.108-.776.418-1.305.762-1.605-2.665-.305-5.467-1.334-5.467-5.93 0-1.31.468-2.38 1.235-3.22-.123-.303-.535-1.523.117-3.176 0 0 1.008-.323 3.301 1.23a11.52 11.52 0 0 1 3.003-.404c1.02.005 2.045.138 3.003.404 2.291-1.553 3.297-1.23 3.297-1.23.653 1.653.242 2.873.119 3.176.77.84 1.234 1.91 1.234 3.22 0 4.61-2.807 5.62-5.479 5.92.43.372.823 1.102.823 2.222 0 1.606-.015 2.896-.015 3.286 0 .322.216.694.825.576C20.565 22.092 24 17.597 24 12.297c0-6.627-5.373-12-12-12" /></svg>
  if (provider === 'x') return <svg className="auth-provider-logo" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l7.9-9L.8 2h6.5l4.5 6.7L18.9 2ZM17.8 20h1.7L6.3 3.9H4.5L17.8 20Z"/></svg>
  if (provider === 'discord') return <svg className="auth-provider-logo" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="#5865f2" d="M19.7 4.6a18 18 0 0 0-4.4-1.4l-.5 1a17 17 0 0 0-5.6 0l-.5-1a18 18 0 0 0-4.4 1.4C1.5 8.8.7 12.9 1.1 17a18 18 0 0 0 5.4 2.8l1.1-1.9-1.7-.8.4-.3a13 13 0 0 0 11.4 0l.4.3-1.7.8 1.1 1.9a18 18 0 0 0 5.4-2.8c.5-4.8-.8-8.9-3.2-12.4ZM8.5 14.5c-1.1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Zm7 0c-1.1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Z"/></svg>
  if (provider === 'microsoft') {
    return <svg className="auth-provider-logo" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path fill="#f25022" d="M1 1h8.4v8.4H1z" /><path fill="#7fba00" d="M10.6 1H19v8.4h-8.4z" />
      <path fill="#00a4ef" d="M1 10.6h8.4V19H1z" /><path fill="#ffb900" d="M10.6 10.6H19V19h-8.4z" />
    </svg>
  }
  if (provider === 'facebook') {
    return <svg className="auth-provider-logo" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#1877f2" /><path fill="white" d="M11.6 18v-6.2h2.1l.3-2.4h-2.4V7.9c0-.7.2-1.2 1.2-1.2h1.3V4.5a17 17 0 0 0-1.9-.1c-1.9 0-3.2 1.2-3.2 3.3v1.8H6.8v2.4H9V18z" />
    </svg>
  }
  return <svg className="auth-provider-logo" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.3h5.4a4.6 4.6 0 0 1-2 3v2.8h3.3c1.9-1.8 2.9-4.4 2.9-7.9z" />
    <path fill="#34a853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.8c-.9.6-2.1 1-3.4 1a5.9 5.9 0 0 1-5.5-4.1H3.1v2.9A10.1 10.1 0 0 0 12 22z" />
    <path fill="#fbbc05" d="M6.5 13.7a6 6 0 0 1 0-3.8V7H3.1a10.1 10.1 0 0 0 0 9.1z" />
    <path fill="#ea4335" d="M12 5.8c1.5 0 2.8.5 3.9 1.5l2.9-2.9A9.8 9.8 0 0 0 3.1 7l3.4 2.9A5.9 5.9 0 0 1 12 5.8z" />
  </svg>
}
