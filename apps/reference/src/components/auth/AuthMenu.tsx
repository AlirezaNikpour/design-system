import { useCallback, useMemo, useState } from 'react';
import { GITHUB_REPO_SCOPES } from '../../lib/atlas/github-scopes';
import { signIn, useSession } from '../../lib/auth-client';
import { sanitizeNextPath } from '../../lib/auth/redirect';
import styles from '../../styles/Auth.module.css';
import AccountMenu from './AccountMenu';
import { useAuthConfig } from './useAuthConfig';

export default function AuthMenu() {
  const { config } = useAuthConfig();
  const { data: session, isPending } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const callbackURL = useMemo(() => {
    if (typeof window === 'undefined') return '/';
    return sanitizeNextPath(
      window.location.pathname + window.location.search + window.location.hash,
      '/',
    );
  }, []);

  const handleGitHub = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn.social({
        provider: 'github',
        callbackURL,
        scopes: [...GITHUB_REPO_SCOPES],
      });
    } catch {
      setError('Could not start GitHub sign-in.');
    } finally {
      setBusy(false);
    }
  }, [callbackURL]);

  if (config && !config.enabled) return null;

  if (session?.user) {
    return (
      <div className={styles.navAuth}>
        <AccountMenu />
        {error ? (
          <p className={styles.navError} role="status">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  if (isPending || !config) {
    return <span className={styles.menuSkeleton} aria-busy="true" aria-label="Loading sign-in" />;
  }

  const signInHref = `/sign-in?next=${encodeURIComponent(callbackURL)}`;

  return (
    <div className={styles.navAuth}>
      {config.methods.github ? (
        <button
          type="button"
          className={styles.navSignIn}
          disabled={busy}
          onClick={() => void handleGitHub()}
        >
          Sign in
        </button>
      ) : (
        <a className={styles.navSignIn} href={signInHref}>
          Sign in
        </a>
      )}
      {error ? (
        <p className={styles.navError} role="status">
          {error}
        </p>
      ) : null}
    </div>
  );
}
