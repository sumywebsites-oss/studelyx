// Only presentation tokens are cached: no profile content, images or credentials.
const key = 'studelyx-startup-appearance-v1'
const names = ['--bg','--bg-elevated','--surface','--surface-solid','--surface-2','--surface-3','--surface-hover','--text','--text-2','--text-3','--line','--line-strong','--accent','--accent-2','--accent-soft','--app-font','--app-font-style','--app-font-weight']
export function restoreStartupAppearance() {
  try {
    const raw=localStorage.getItem(key); if(!raw||raw.length>12000)return
    const data=JSON.parse(raw),root=document.documentElement
    if(data.theme==='light'||data.theme==='dark')root.dataset.theme=data.theme
    for(const name of names){const value=data.tokens?.[name];if(typeof value==='string'&&value.length<500&&!/url\s*\(/i.test(value))root.style.setProperty(name,value)}
  } catch { /* A corrupt or unavailable cache must not prevent startup. */ }
}
export function saveStartupAppearance() {
  try { const root=document.documentElement;localStorage.setItem(key,JSON.stringify({theme:root.dataset.theme,tokens:Object.fromEntries(names.map(name=>[name,root.style.getPropertyValue(name)]))})) } catch { /* Presentation cache is optional. */ }
}
