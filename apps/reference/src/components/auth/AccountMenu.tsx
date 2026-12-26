import { useCallback, useEffect, useRef, useState } from 'react';
import { signOut, useSession } from '../../lib/auth-client';
import { toPublicUser, type PublicUser } from '../../lib/auth/user';
import styles from '../../styles/Auth.module.css';
import { useAtlasAccount } from './useAtlasAccount';

function displayName(user: PublicUser): string {
  return user.name?.trim() || user.email.split('@')[0] || 'Account';
}

export default function AccountMenu() {
  const { data: session, isPending } = useSession();
  const account = useAtlasAccount();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const sessionUser = session?.user ? toPublicUser(session.user) : null;
  const user = account.user ?? sessionUser;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const handleSignOut = useCallback(async () => {
    setBusy(true);
    try {
      await signOut();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }, []);

  if (isPending && !user) {
    return <span className={styles.menuSkeleton} aria-hidden="true" />;
  }

  if (!user) return null;

  const label = displayName(user);

  return (
    <div className={styles.menuRoot} ref={rootRef}>
      <button
        type="button"
        className={styles.menuTrigger}
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
      >
        {user.image ? (
          <img className={styles.menuAvatar} src={user.image} alt="" width={28} height={28} />
        ) : (
          <span className={styles.menuAvatarFallback} aria-hidden="true">
            {label.charAt(0).toUpperCase()}
          </span>
        )}
        <span className={styles.menuLabel}>{label}</span>
      </button>
      {open ? (
        <div className={styles.menuPopover} role="menu">
          <p className={styles.menuMeta}>{user.email}</p>
          {(account.ready ? account.isAdmin : user.role === 'admin') ? (
            <a role="menuitem" className={styles.menuItem} href="/admin">
              Admin
            </a>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            disabled={busy}
            onClick={() => void handleSignOut()}
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
