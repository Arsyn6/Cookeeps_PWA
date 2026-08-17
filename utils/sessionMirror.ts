// utils/sessionMirror.ts
import { set as idbSet, del as idbDel } from 'idb-keyval';
import { createClient } from '@/utils/supabase/client';

// idb-keyval's default store — the service worker reads this same key with
// raw IndexedDB calls (it can't import idb-keyval itself; sw.js is a classic,
// non-module script). Keep this key name in sync with sw.js.
const SESSION_IDB_KEY = 'sb-session-mirror';

interface MirroredSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix seconds
  user_id: string;
}

// Call this once near the app root (e.g. alongside <PWARegistration />).
// The service worker only needs the tokens, never the rest of the app's
// state, so this intentionally mirrors nothing else.
export function startSessionMirror() {
  const supabase = createClient();

  const sync = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      await idbDel(SESSION_IDB_KEY);
      return;
    }

    const mirrored: MirroredSession = {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at ?? 0,
      user_id: session.user.id,
    };
    await idbSet(SESSION_IDB_KEY, mirrored);
  };

  // Prime it immediately, then keep it in sync as supabase-js refreshes the
  // token in the background or the user signs in/out.
  sync();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(() => {
    sync();
  });

  return () => subscription.unsubscribe();
}