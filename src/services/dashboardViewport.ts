/** Measure Home with its real layout CSS, even when the settings shell hides
 * the navigation rail and removes the page gutters. No live UI is restyled. */
export function observeDashboardViewport(onWidth: (width: number) => void) {
  const shell = document.querySelector<HTMLElement>('.app-shell')
  if (!shell) return () => {}
  const probe = document.createElement('div')
  const main = document.createElement('div')
  const content = document.createElement('div')
  probe.setAttribute('aria-hidden', 'true')
  probe.inert = true
  main.className = 'app-main'
  content.className = 'page-content'
  main.append(content)
  probe.append(main)
  const measure = () => {
    const css = getComputedStyle(content)
    const width = content.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
    if (Number.isFinite(width) && width > 0) onWidth(width)
  }
  const sync = () => {
    probe.className = [...shell.classList].filter(name => name !== 'settings-shell').join(' ')
    probe.style.cssText = shell.style.cssText
    Object.assign(probe.style, {
      position: 'fixed', left: '0', top: '0', width: `${document.documentElement.clientWidth}px`,
      height: '0', minHeight: '0', overflow: 'hidden', visibility: 'hidden',
      pointerEvents: 'none', transition: 'none', zIndex: '-1',
    })
    measure()
  }
  document.body.append(probe)
  const resize = new ResizeObserver(() => measure())
  const attributes = new MutationObserver(sync)
  resize.observe(content)
  attributes.observe(shell, {attributes: true, attributeFilter: ['class', 'style']})
  window.addEventListener('resize', sync)
  sync()
  return () => {
    resize.disconnect()
    attributes.disconnect()
    window.removeEventListener('resize', sync)
    probe.remove()
  }
}
