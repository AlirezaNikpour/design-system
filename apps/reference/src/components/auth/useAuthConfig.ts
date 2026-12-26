import { useEffect, useState } from 'react';
import type { AuthPublicConfig } from '../../lib/auth/config';

const FALLBACK: AuthPublicConfig = {
  enabled: false,
  methods: { github: false, google: false, email: false },
  signUpAllowed: false,
  captcha: null,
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
          setConfig({
            enabled: Boolean(data.enabled),
            methods: {
              github: Boolean(data.methods?.github),
              google: Boolean(data.methods?.google),
              email: Boolean(data.methods?.email),
            },
            signUpAllowed: Boolean(data.signUpAllowed),
            captcha:
              data.captcha?.provider === 'cloudflare-turnstile' && data.captcha.siteKey
                ? { provider: 'cloudflare-turnstile', siteKey: data.captcha.siteKey }
                : null,
          });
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
