import { useMemo } from 'react';
import { useSession } from '../../lib/auth-client';
import { sanitizeNextPath } from '../../lib/auth/redirect';
import styles from '../../styles/Auth.module.css';
import AccountMenu from './AccountMenu';
import { useAuthConfig } from './useAuthConfig';

export default function AuthMenu() {
  const { config } = useAuthConfig();
  const { data: session, isPending } = useSession();

  const callbackURL = useMemo(() => {
    if (typeof window === 'undefined') return '/';
    return sanitizeNextPath(
      window.location.pathname + window.location.search + window.location.hash,
      '/',
    );
  }, []);

  if (config && !config.enabled) return null;

  if (session?.user) {
    return (
      <div className={styles.navAuth}>
        <AccountMenu />
      </div>
    );
  }

  if (isPending || !config) {
    return <span className={styles.menuSkeleton} aria-busy="true" aria-label="Loading sign-in" />;
  }

  const signInHref = `/sign-in?next=${encodeURIComponent(callbackURL)}`;

  return (
    <div className={styles.navAuth}>
      <a className={styles.navSignIn} href={signInHref}>
        Sign in
      </a>
    </div>
  );
}
