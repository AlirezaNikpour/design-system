import { useCallback, useMemo, useState } from 'react';
import type { AdminUserRow } from '../../lib/auth/admin';
import { canModerateUser } from '../../lib/auth/admin';
import pageStyles from '../../styles/Pages.module.css';
import styles from '../../styles/Admin.module.css';

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function AdminUsersPanel({
  total,
  users: initialUsers,
  currentUserId,
}: {
  total: number;
  users: AdminUserRow[];
  currentUserId: string;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [count, setCount] = useState(total);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirmUser, setConfirmUser] = useState<AdminUserRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAction = useCallback(async (userId: string, action: 'ban' | 'unban') => {
    setPendingId(userId);
    setError(null);
    try {
      const res = await fetch('/api/atlas/admin/users', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ userId, action }),
      });
      const data = (await res.json()) as {
        users?: AdminUserRow[];
        total?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.message || data.error || 'The request failed.');
      }
      if (data.users) setUsers(data.users);
      if (typeof data.total === 'number') setCount(data.total);
      setConfirmUser(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The request failed.');
    } finally {
      setPendingId(null);
    }
  }, []);

  const rows = useMemo(() => users, [users]);

  return (
    <div className={styles.root}>
      <p className={styles.stat}>
        <span className={styles.statValue}>{count}</span>
        <span className={styles.statLabel}>{count === 1 ? 'user' : 'users'}</span>
      </p>

      <div className={pageStyles.tableWrap}>
        <table className={pageStyles.table}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Role</th>
              <th scope="col">Signed up</th>
              <th scope="col">Last active</th>
              <th scope="col">Access</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6}>No users yet.</td>
              </tr>
            ) : (
              rows.map((user) => {
                const self = !canModerateUser(currentUserId, user.id);
                return (
                  <tr key={user.id}>
                    <td>{user.name ?? '—'}</td>
                    <td>{user.email}</td>
                    <td>
                      <span className={user.role === 'admin' ? styles.roleAdmin : styles.roleUser}>
                        {user.role}
                      </span>
                    </td>
                    <td>{formatDate(user.createdAt)}</td>
                    <td>{formatDate(user.lastActiveAt)}</td>
                    <td>
                      {self ? (
                        <span className={styles.you}>You</span>
                      ) : user.banned ? (
                        <button
                          type="button"
                          className={styles.action}
                          disabled={pendingId === user.id}
                          onClick={() => void runAction(user.id, 'unban')}
                        >
                          Unban
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={styles.actionDanger}
                          disabled={pendingId === user.id}
                          onClick={() => {
                            setError(null);
                            setConfirmUser(user);
                          }}
                        >
                          Ban
                        </button>
                      )}
                      {user.banned ? <span className={styles.banned}>Banned</span> : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {confirmUser ? (
        <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="ban-title">
          <div className={styles.dialogCard}>
            <h2 id="ban-title" className={styles.dialogTitle}>
              Ban this user?
            </h2>
            <p className={styles.dialogText}>
              {confirmUser.email} will be signed out and will not be able to sign in until you unban
              them.
            </p>
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.action}
                disabled={pendingId === confirmUser.id}
                onClick={() => setConfirmUser(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.actionDanger}
                disabled={pendingId === confirmUser.id}
                onClick={() => void runAction(confirmUser.id, 'ban')}
              >
                Ban user
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
