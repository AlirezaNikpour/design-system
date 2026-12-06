import { useCallback, useEffect, useMemo, useState } from 'react';
import { GITHUB_REPO_SCOPES } from '../../lib/atlas/github-scopes';
import type { AtlasProjectSummary, GitHubRepoSummary } from '../../lib/atlas/types';
import { authClient, signIn } from '../../lib/auth-client';
import { sanitizeNextPath } from '../../lib/auth/redirect';
import { useAuthConfig } from '../auth/useAuthConfig';
import { loadGitHubProject } from './loader';
import { useAtlas } from './store';
import styles from './Atlas.module.css';

type RepoPayload = {
  connected: boolean;
  needsRepoScope: boolean;
  reason: string | null;
  repos: GitHubRepoSummary[];
};

function callbackURL(): string {
  return sanitizeNextPath(
    window.location.pathname + window.location.search + window.location.hash,
    '/',
  );
}

function isRepo(value: unknown): value is GitHubRepoSummary {
  if (!value || typeof value !== 'object') return false;
  const row = value as GitHubRepoSummary;
  return (
    typeof row.fullName === 'string' &&
    typeof row.owner === 'string' &&
    typeof row.name === 'string'
  );
}

function isProject(value: unknown): value is AtlasProjectSummary {
  if (!value || typeof value !== 'object') return false;
  const row = value as AtlasProjectSummary;
  return (
    typeof row.id === 'string' &&
    typeof row.fullName === 'string' &&
    (row.access === 'owner' || row.access === 'view')
  );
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

function updatedLabel(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function GitHubProjects({ open }: { open: boolean }) {
  const { config } = useAuthConfig();
  const setShareTarget = useAtlas((s) => s.setShareTarget);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [mine, setMine] = useState<AtlasProjectSummary[]>([]);
  const [shared, setShared] = useState<AtlasProjectSummary[]>([]);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [needsRepoScope, setNeedsRepoScope] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [repoResponse, projectResponse] = await Promise.all([
        fetch('/api/atlas/github/repos', {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        }),
        fetch('/api/atlas/projects', {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        }),
      ]);
      if (repoResponse.status === 401 || projectResponse.status === 401) {
        throw new Error('Sign in again to load GitHub repositories.');
      }
      if (!repoResponse.ok)
        throw new Error(await readMessage(repoResponse, 'Could not list GitHub repositories.'));
      const repoBody = (await repoResponse.json()) as Partial<RepoPayload>;
      setConnected(Boolean(repoBody.connected));
      setNeedsRepoScope(Boolean(repoBody.needsRepoScope));
      setReason(typeof repoBody.reason === 'string' ? repoBody.reason : null);
      setRepos(Array.isArray(repoBody.repos) ? repoBody.repos.filter(isRepo) : []);

      if (projectResponse.ok) {
        const projectBody = (await projectResponse.json()) as {
          mine?: unknown;
          shared?: unknown;
        };
        setMine(Array.isArray(projectBody.mine) ? projectBody.mine.filter(isProject) : []);
        setShared(Array.isArray(projectBody.shared) ? projectBody.shared.filter(isProject) : []);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not list GitHub repositories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  const mapped = useMemo(() => new Set(mine.map((project) => project.fullName)), [mine]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return repos;
    return repos.filter((repo) => {
      const haystack =
        `${repo.fullName} ${repo.description ?? ''} ${repo.language ?? ''}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [query, repos]);

  const connect = async (mode: 'link' | 'reauth') => {
    setAuthBusy(true);
    setError(null);
    const next = callbackURL();
    const scopes = [...GITHUB_REPO_SCOPES];
    try {
      if (mode === 'link') {
        const linked = await authClient.linkSocial({
          provider: 'github',
          callbackURL: next,
          scopes,
        });
        if (linked?.error) {
          await signIn.social({ provider: 'github', callbackURL: next, scopes });
        }
      } else {
        await signIn.social({ provider: 'github', callbackURL: next, scopes });
      }
    } catch {
      setError('Could not start GitHub authorization.');
      setAuthBusy(false);
    }
  };

  const saveProject = async (repo: GitHubRepoSummary): Promise<AtlasProjectSummary> => {
    const existing = mine.find((project) => project.fullName === repo.fullName);
    if (existing) return existing;
    const response = await fetch('/api/atlas/projects', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ owner: repo.owner, name: repo.name }),
    });
    if (!response.ok)
      throw new Error(await readMessage(response, 'Could not save that repository.'));
    const body = (await response.json()) as { project?: unknown };
    const project = body.project;
    if (!isProject(project)) throw new Error('Could not save that repository.');
    setMine((current) => [project, ...current.filter((item) => item.id !== project.id)]);
    return project;
  };

  const mapRepo = async (repo: GitHubRepoSummary) => {
    setBusy(repo.fullName);
    setError(null);
    try {
      const project = await saveProject(repo);
      await loadGitHubProject({
        id: project.id,
        fullName: project.fullName,
        access: 'owner',
        private: project.private,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not map that repository.');
    } finally {
      setBusy(null);
    }
  };

  const shareRepo = async (repo: GitHubRepoSummary) => {
    setBusy(`share:${repo.fullName}`);
    setError(null);
    try {
      const project = await saveProject(repo);
      setShareTarget({ id: project.id, fullName: project.fullName });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not open sharing for that repository.',
      );
    } finally {
      setBusy(null);
    }
  };

  const githubEnabled = config?.methods.github === true;
  if (!githubEnabled && shared.length === 0) return null;

  return (
    <section
      className={styles.loaderSection}
      data-atlas-github-panel
      aria-busy={loading || undefined}
    >
      {githubEnabled ? (
        <>
          <div className={styles.loaderSectionHead}>
            <h3 className={styles.loaderSectionTitle}>Your GitHub</h3>
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => void load()}
              disabled={loading}
            >
              Refresh
            </button>
          </div>
          <p className={styles.loaderNote}>
            Pick a repository to map. The archive is downloaded for this session and is not stored.
            Share a mapped project by granting access to someone else&apos;s email.
          </p>

          {error ? (
            <p className={styles.banner} role="alert">
              {error}
            </p>
          ) : null}

          {githubEnabled && connected === false && reason !== 'github_disabled' ? (
            <div className={styles.banner}>
              <p>
                {reason === 'token_invalid'
                  ? 'GitHub rejected the saved connection. Authorize it again to list repositories.'
                  : 'Connect GitHub to list the repositories you can map.'}
              </p>
              <button
                type="button"
                className={styles.primaryButtonSm}
                disabled={authBusy}
                onClick={() => void connect(reason === 'token_invalid' ? 'reauth' : 'link')}
              >
                {reason === 'token_invalid' ? 'Reconnect GitHub' : 'Connect GitHub'}
              </button>
            </div>
          ) : null}

          {githubEnabled && needsRepoScope ? (
            <div className={styles.banner}>
              <p>Private repositories stay hidden until you grant Atlas repository access.</p>
              <button
                type="button"
                className={styles.ghostButtonSm}
                disabled={authBusy}
                onClick={() => void connect('reauth')}
              >
                Grant repository access
              </button>
            </div>
          ) : null}

          {githubEnabled && connected ? (
            <>
              <label className={styles.field} htmlFor="atlas-github-search">
                Filter repositories
                <input
                  id="atlas-github-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="owner/name"
                  autoComplete="off"
                />
              </label>
              {loading && repos.length === 0 ? (
                <p className={styles.loaderNote}>Loading repositories…</p>
              ) : visible.length === 0 ? (
                <p className={styles.loaderNote}>
                  {repos.length === 0
                    ? 'No repositories were returned for this GitHub account.'
                    : 'No repositories match that filter.'}
                </p>
              ) : (
                <ul className={styles.repoList} data-atlas-github-list>
                  {visible.map((repo) => (
                    <li key={repo.fullName} className={styles.repoRow}>
                      <div className={styles.repoMain}>
                        <p className={styles.repoName}>{repo.fullName}</p>
                        <p className={styles.repoMeta}>
                          {repo.private ? (
                            <span className={styles.repoBadge}>Private</span>
                          ) : (
                            <span>Public</span>
                          )}
                          {repo.archived ? <span>Archived</span> : null}
                          {repo.fork ? <span>Fork</span> : null}
                          {repo.language ? <span>{repo.language}</span> : null}
                          {updatedLabel(repo.updatedAt) ? (
                            <span>{updatedLabel(repo.updatedAt)}</span>
                          ) : null}
                          {mapped.has(repo.fullName) ? (
                            <span className={styles.repoBadge}>Mapped</span>
                          ) : null}
                        </p>
                      </div>
                      <div className={styles.repoActions}>
                        <button
                          type="button"
                          className={styles.ghostButtonSm}
                          disabled={busy !== null}
                          onClick={() => void shareRepo(repo)}
                        >
                          Share
                        </button>
                        <button
                          type="button"
                          className={styles.primaryButtonSm}
                          disabled={busy !== null}
                          onClick={() => void mapRepo(repo)}
                        >
                          {busy === repo.fullName ? 'Mapping…' : 'Map'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </>
      ) : null}

      {shared.length > 0 ? (
        <div className={styles.loaderSection}>
          <h3 className={styles.loaderSectionTitle}>Shared with you</h3>
          <ul className={styles.repoList}>
            {shared.map((project) => (
              <li key={project.id} className={styles.repoRow}>
                <div className={styles.repoMain}>
                  <p className={styles.repoName}>{project.fullName}</p>
                  <p className={styles.repoMeta}>
                    {project.private ? (
                      <span className={styles.repoBadge}>Private</span>
                    ) : (
                      <span>Public</span>
                    )}
                    {project.sharedBy?.email ? <span>From {project.sharedBy.email}</span> : null}
                  </p>
                </div>
                <div className={styles.repoActions}>
                  <button
                    type="button"
                    className={styles.primaryButtonSm}
                    disabled={busy !== null}
                    onClick={() =>
                      void loadGitHubProject({
                        id: project.id,
                        fullName: project.fullName,
                        access: 'view',
                        private: project.private,
                      })
                    }
                  >
                    Map
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
