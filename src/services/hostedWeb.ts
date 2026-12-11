/** The hosted static edition cannot use the local Node/Electron services. */
export const HOSTED_WEB = import.meta.env.VITE_HOSTED_WEB === 'true'
export function explainDesktopFeature(feature = 'overview') {
  if (!HOSTED_WEB) return
  if (window.parent !== window) window.parent.postMessage({ type: 'studelyx:desktop-tour', feature }, window.location.origin)
  else window.location.assign('/web/?feature=' + encodeURIComponent(feature))
}
