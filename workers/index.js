import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
  precacheAndRoute(self.__WB_MANIFEST);
  cleanupOutdatedCaches();

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

// Handle incoming push notification payload
self.addEventListener('push', (event) => {
  if (!event.data) return;

  const payload = event.data.json();
  const title = payload.title || 'Order Deadline Approaching!';

  const options = {
    body: payload.body, // Contains Customer Name & Due Date
    // Was a single-quoted string — '${origin}' never interpolates outside
    // backticks, and `payload.icon ||` was never evaluated as JS at all. The
    // browser was trying to fetch the URL "payload.icon || ${origin}/images/..."
    // literally, which 404s, hence the missing icon. Also: `origin` alone was
    // never a defined variable here — it's self.location.origin.
    icon: payload.icon || `${self.location.origin}/images/icons/icon-192x192.png`,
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
  const targetUrl = orderId
    ? new URL(`/?orderId=${orderId}`, self.location.origin).href
    : self.location.origin;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      // If a tab is already open, focus it and navigate to order
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          // Await navigate() before focusing — otherwise focus can resolve on
          // the client mid-navigation, before it actually reflects the new URL.
          if ('navigate' in client) {
            await client.navigate(targetUrl);
          }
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

// Config  
const SUPABASE_URL = 'https://zfubodwubwsemxupbtfv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_yj_G7mZ4hPKoDSv05wcafQ_JL29oEAN';

// --- Minimal IndexedDB access, compatible with idb-keyval's default store ---
// (db: 'keyval-store', store: 'keyval') — matches utils/sessionMirror.ts on
// the page side. Not using the idb-keyval package itself here since sw.js is
// a classic script and can't `import` it.
const IDB_NAME = 'keyval-store';
const IDB_STORE = 'keyval';
const SESSION_IDB_KEY = 'sb-session-mirror';

function idbGet(key) {
  return new Promise((resolve, reject) => {
    const openReq = indexedDB.open(IDB_NAME);
    openReq.onupgradeneeded = () => {
      // DB doesn't exist yet (page hasn't mirrored a session, or hasn't
      // written anything at all yet) — create the store so the transaction
      // below doesn't throw, and resolve undefined since there's nothing to read.
      openReq.result.createObjectStore(IDB_STORE);
    };
    openReq.onsuccess = () => {
      const db = openReq.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        resolve(undefined);
        return;
      }
      const tx = db.transaction(IDB_STORE, 'readonly');
      const getReq = tx.objectStore(IDB_STORE).get(key);
      getReq.onsuccess = () => resolve(getReq.result);
      getReq.onerror = () => reject(getReq.error);
    };
    openReq.onerror = () => reject(openReq.error);
  });
}

function idbSet(key, value) {
  return new Promise((resolve, reject) => {
    const openReq = indexedDB.open(IDB_NAME);
    openReq.onupgradeneeded = () => {
      openReq.result.createObjectStore(IDB_STORE);
    };
    openReq.onsuccess = () => {
      const db = openReq.result;
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    };
    openReq.onerror = () => reject(openReq.error);
  });
}

// Refreshes the access token via Supabase Auth directly if it's expired.
// Needed because this can fire while no tab is open — there's no running
// supabase-js instance to do its usual background refresh for us.
async function getValidAccessToken() {
  const session = await idbGet(SESSION_IDB_KEY);
  if (!session) return null;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (session.expires_at && session.expires_at > nowSeconds + 30) {
    return session;
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });

  if (!res.ok) {
    // Refresh token itself expired/revoked — nothing more we can do offline.
    // The user's next normal sign-in will re-mirror a fresh session, and
    // NavbarNotification's toggle flow will re-save the subscription then.
    return null;
  }

  const refreshed = await res.json();
  const updatedSession = {
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token,
    expires_at: refreshed.expires_at,
    user_id: session.user_id,
  };
  await idbSet(SESSION_IDB_KEY, updatedSession);
  return updatedSession;
}

// Browsers rotate/expire push subscriptions (endpoint changes) without asking —
// this fires when that happens. Without handling it, the old subscription in
// Supabase silently goes stale and the notifications stopped
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const oldSubscription = event.oldSubscription;
        const applicationServerKey =
          oldSubscription?.options?.applicationServerKey ??
          event.newSubscription?.options?.applicationServerKey;

        const newSubscription =
          event.newSubscription ??
          (await self.registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          }));

        const session = await getValidAccessToken();
        if (!session) {
          console.warn('No usable session to resubscribe push — will retry on next app open.');
          return;
        }

        const authHeaders = {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        };

        // The old endpoint is gone/invalid after rotation — an upsert for the
        // NEW subscription will never match that old row under any conflict
        // target, since the endpoint value itself is what changed. Without
        // this explicit delete, the dead row is simply left behind alongside
        // a new one, and the edge function keeps failing against it forever.
        if (oldSubscription?.endpoint) {
          await fetch(
            `${SUPABASE_URL}/rest/v1/user_push_subscriptions?endpoint=eq.${encodeURIComponent(oldSubscription.endpoint)}`,
            { method: 'DELETE', headers: authHeaders }
          );
        }

        // Direct REST write, RLS-scoped to this user's own row via their
        // access token — same security model the rest of the app already
        // relies on client-side, just without a browser tab open.
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/user_push_subscriptions?on_conflict=endpoint`,
          {
            method: 'POST',
            headers: { ...authHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify({
              user_id: session.user_id,
              endpoint: newSubscription.endpoint,
              subscription: newSubscription.toJSON(),
              updated_at: new Date().toISOString(),
            }),
          }
        );

        if (!res.ok) {
          console.error('Failed to save resubscribed push subscription:', res.status, await res.text());
        }
      } catch (err) {
        console.error('Failed to resubscribe after pushsubscriptionchange:', err);
      }
    })()
  );
});