self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {
    title: 'Nuvora',
    body: 'You have a new notification.',
    url: '/',
    notificationId: null,
  };

  try {
    const parsed = event.data.json();
    payload = {
      ...payload,
      ...parsed,
    };
  } catch {
    payload.body = event.data.text() || payload.body;
  }

  const options = {
    body: payload.body,
    icon: '/nuvora-logo.jpg',
    badge: '/nuvora-logo.jpg',
    tag: payload.notificationId || undefined,
    data: {
      url: payload.url || '/',
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
