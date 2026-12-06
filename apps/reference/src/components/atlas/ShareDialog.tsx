import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { AccessGrantSummary } from '../../lib/atlas/types';
import { useAtlas } from './store';
import styles from './Atlas.module.css';

function isGrant(value: unknown): value is AccessGrantSummary {
  if (!value || typeof value !== 'object') return false;
  const row = value as AccessGrantSummary;
  return typeof row.id === 'string' && typeof row.email === 'string';
}

async function readMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown };
    if (typeof body.message === 'string' && body.message.trim()) return body.message;
  } catch {
    // Not JSON.
  }
  return fallback;
}

export default function ShareDialog() {
  const target = useAtlas((s) => s.shareTarget);
  const setTarget = useAtlas((s) => s.setShareTarget);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState('');
  const [grants, setGrants] = useState<AccessGrantSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (target && !dialog.open) dialog.showModal();
    if (!target && dialog.open) dialog.close();
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const projectId = target.id;
    let cancelled = false;
    setEmail('');
    setGrants([]);
    setError(null);
    setLoading(true);
    void (async () => {
      try {
        const response = await fetch(
          `/api/atlas/projects/${encodeURIComponent(projectId)}/grants`,
          {
            credentials: 'same-origin',
            headers: { accept: 'application/json' },
          },
        );
        if (!response.ok)
          throw new Error(await readMessage(response, 'Could not load access grants.'));
        const body = (await response.json()) as { grants?: unknown };
        if (!cancelled) setGrants(Array.isArray(body.grants) ? body.grants.filter(isGrant) : []);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : 'Could not load access grants.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [target]);

  const grantAccess = async (event: FormEvent) => {
    event.preventDefault();
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/atlas/projects/${encodeURIComponent(target.id)}/grants`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) throw new Error(await readMessage(response, 'Could not grant access.'));
      const body = (await response.json()) as { grant?: unknown };
      if (isGrant(body.grant)) {
        const grant = body.grant;
        setGrants((current) =>
          current.some((item) => item.id === grant.id) ? current : [...current, grant],
        );
      }
      setEmail('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not grant access.');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (grantId: string) => {
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/atlas/projects/${encodeURIComponent(target.id)}/grants/${encodeURIComponent(grantId)}`,
        { method: 'DELETE', credentials: 'same-origin', headers: { accept: 'application/json' } },
      );
      if (!response.ok) throw new Error(await readMessage(response, 'Could not revoke access.'));
      setGrants((current) => current.filter((grant) => grant.id !== grantId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not revoke access.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.settingsDialog}
      data-atlas-share
      aria-labelledby="atlas-share-title"
      onClose={() => setTarget(null)}
    >
      <form className={styles.settingsForm} onSubmit={(event) => void grantAccess(event)}>
        <div className={styles.loaderHead}>
          <div>
            <p className={styles.kicker}>Access grants</p>
            <h2 id="atlas-share-title" className={styles.loaderTitle}>
              {target?.fullName ?? 'Share project'}
            </h2>
          </div>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => setTarget(null)}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <p className={styles.loaderNote}>
          Invite someone by email. After they sign in with that address, the repository appears
          under Shared with you. Atlas fetches it with your GitHub connection and does not store the
          files. Revoke a grant to stop that access.
        </p>
        {error ? (
          <p className={styles.banner} role="alert">
            {error}
          </p>
        ) : null}
        <label className={styles.field} htmlFor="atlas-grant-email">
          Email
          <input
            id="atlas-grant-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="teammate@example.com"
          />
        </label>
        <div className={styles.loaderActions}>
          <button type="submit" className={styles.primaryButtonSm} disabled={busy || !target}>
            Grant access
          </button>
        </div>
        {loading ? <p className={styles.loaderNote}>Loading grants…</p> : null}
        {!loading && grants.length === 0 ? (
          <p className={styles.loaderNote}>No one else can open this project yet.</p>
        ) : null}
        {grants.length > 0 ? (
          <ul className={styles.grantList}>
            {grants.map((grant) => (
              <li key={grant.id} className={styles.grantRow}>
                <span>
                  {grant.email}
                  <span className={styles.repoMeta}>
                    {grant.pending ? 'Pending sign-in' : 'Active'}
                  </span>
                </span>
                <button
                  type="button"
                  className={styles.ghostButtonSm}
                  disabled={busy}
                  onClick={() => void revoke(grant.id)}
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>
    </dialog>
  );
}
