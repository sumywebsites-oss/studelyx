self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { title: 'Studelyx', body: event.data?.text() || '' } }
  event.waitUntil(self.registration.showNotification(data.title || 'Studelyx', {
    body: data.body || '',
    icon: '/studelyx-logo.png',
    badge: '/studelyx-logo.png',
    tag: data.tag || 'study8-update',
    data: { url: data.url || '/#/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/#/', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => new URL(client.url).origin === self.location.origin)
    if (existing) { existing.navigate(target); return existing.focus() }
    return self.clients.openWindow(target)
  }))
})
