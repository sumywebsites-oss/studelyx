import { Capacitor, registerPlugin } from '@capacitor/core'

interface StudelyxBrowserPlugin {
  open(options: { url: string }): Promise<void>
}

const StudelyxBrowser = registerPlugin<StudelyxBrowserPlugin>('StudelyxBrowser')

export async function openStudelyxBrowser(url: string) {
  if (!Capacitor.isNativePlatform()) {
    window.open(url, '_blank', 'noopener,noreferrer')
    return
  }
  await StudelyxBrowser.open({ url })
}
