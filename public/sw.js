// Handle incoming push notification payload
self.addEventListener('push', (event) => {
  if (!event.data) return;

  const payload = event.data.json();
  const title = payload.title || 'Order Deadline Approaching!';
  
  const options = {
    body: payload.body, // Contains Customer Name & Due Date
    icon: '/icon-192x192.png',
    badge: '/badge-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      orderId: payload.orderId,
      url: `/?orderId=${payload.orderId}`,
    },
    actions: [
      { action: 'view', title: 'View Order' }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Deep-link and display the relevant order on click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const orderId = event.notification.data?.orderId;
  const targetUrl = new URL(`/?orderId=${orderId}`, self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // If a tab is already open, focus it and navigate to order
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      // Otherwise open a new window
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});