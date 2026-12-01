import { useEffect, useState } from 'react';
import type { AuthPublicConfig } from '../../lib/auth/config';

const FALLBACK: AuthPublicConfig = {
  enabled: false,
  methods: { github: false, email: false },
  signUpAllowed: false,
};

export function useAuthConfig(): { config: AuthPublicConfig | null; error: boolean } {
  const [config, setConfig] = useState<AuthPublicConfig | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/atlas/config', {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as AuthPublicConfig;
        if (!cancelled) {
          setConfig(data);
          setError(false);
        }
      } catch {
        if (!cancelled) {
          setConfig(FALLBACK);
          setError(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { config, error };
}