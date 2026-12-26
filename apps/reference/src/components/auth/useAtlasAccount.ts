import { useEffect, useState } from 'react';
import type { PublicUser } from '../../lib/auth/user';

type AtlasAccountState = {
  user: PublicUser | null;
  ready: boolean;
  isAdmin: boolean;
};

/** Loads the Atlas session user, including the effective admin role. */
export function useAtlasAccount(): AtlasAccountState {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/atlas/me', {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { user?: PublicUser | null };
        if (!cancelled) setUser(data.user ?? null);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { user, ready, isAdmin: user?.role === 'admin' };
}
