import type { GitHubRepoSummary } from './types';

export const GITHUB_API = 'https://api.github.com';
export const MAX_GITHUB_ARCHIVE_BYTES = 80 * 1024 * 1024;
export const MAX_GITHUB_REPO_PAGES = 5;

const ARCHIVE_HOSTS = new Set([
  'api.github.com',
  'codeload.github.com',
  'github.com',
  'objects.githubusercontent.com',
]);

export type GitHubFailureCode =
  'unauthorized' | 'forbidden' | 'not_found' | 'too_large' | 'unavailable';

export class GitHubApiError extends Error {
  readonly status: number;
  readonly code: GitHubFailureCode;

  constructor(status: number, message: string, code: GitHubFailureCode) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.code = code;
  }
}

export function nextGitHubPage(link: string | null): string | null {
  if (!link) return null;
  for (const part of link.split(',')) {
    const match = /<([^>]+)>;\s*rel="next"/.exec(part);
    const href = match?.[1];
    if (!href) continue;
    try {
      const url = new URL(href);
      if (url.protocol !== 'https:' || url.hostname !== 'api.github.com') return null;
      return url.toString();
    } catch {
      return null;
    }
  }
  return null;
}

function clip(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

export function mapGitHubRepo(raw: unknown): GitHubRepoSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as {
    name?: unknown;
    full_name?: unknown;
    private?: unknown;
    description?: unknown;
    default_branch?: unknown;
    updated_at?: unknown;
    language?: unknown;
    archived?: unknown;
    fork?: unknown;
    html_url?: unknown;
    owner?: { login?: unknown };
  };
  const name = typeof row.name === 'string' ? row.name : '';
  const owner = typeof row.owner?.login === 'string' ? row.owner.login : '';
  if (!name || !owner) return null;
  const fullName =
    typeof row.full_name === 'string' && row.full_name.includes('/')
      ? row.full_name
      : `${owner}/${name}`;
  const updated = typeof row.updated_at === 'string' ? row.updated_at : null;
  return {
    owner,
    name,
    fullName,
    private: row.private === true,
    description: clip(row.description, 500),
    defaultBranch: clip(row.default_branch, 250),
    updatedAt: updated,
    language: clip(row.language, 80),
    archived: row.archived === true,
    fork: row.fork === true,
    htmlUrl: typeof row.html_url === 'string' ? row.html_url : null,
  };
}

function githubHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Project-Atlas',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function errorFromResponse(response: Response): Promise<GitHubApiError> {
  if (response.status === 401) {
    return new GitHubApiError(
      401,
      'GitHub rejected the saved sign-in. Connect GitHub again.',
      'unauthorized',
    );
  }
  if (response.status === 403) {
    return new GitHubApiError(
      403,
      'GitHub refused this repository. Grant repository access and try again.',
      'forbidden',
    );
  }
  if (response.status === 404) {
    return new GitHubApiError(
      404,
      'That repository is not available to the connected GitHub account.',
      'not_found',
    );
  }
  return new GitHubApiError(response.status, 'GitHub could not be reached.', 'unavailable');
}

export async function listGitHubRepos(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ repos: GitHubRepoSummary[]; oauthScopes: string | null }> {
  const seen = new Set<string>();
  const repos: GitHubRepoSummary[] = [];
  let url: string | null =
    `${GITHUB_API}/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member`;
  let oauthScopes: string | null = null;
  let page = 0;

  while (url && page < MAX_GITHUB_REPO_PAGES) {
    page += 1;
    const response = await fetchImpl(url, { headers: githubHeaders(token) });
    if (!response.ok) throw await errorFromResponse(response);
    if (page === 1) oauthScopes = response.headers.get('x-oauth-scopes');
    const body: unknown = await response.json();
    if (!Array.isArray(body)) {
      throw new GitHubApiError(
        502,
        'GitHub returned an unexpected repository list.',
        'unavailable',
      );
    }
    for (const item of body) {
      const repo = mapGitHubRepo(item);
      if (!repo || seen.has(repo.fullName)) continue;
      seen.add(repo.fullName);
      repos.push(repo);
    }
    url = nextGitHubPage(response.headers.get('link'));
  }

  repos.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
  return { repos, oauthScopes };
}

export async function fetchGitHubRepo(
  token: string,
  owner: string,
  name: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GitHubRepoSummary> {
  const url = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const response = await fetchImpl(url, { headers: githubHeaders(token) });
  if (!response.ok) throw await errorFromResponse(response);
  const repo = mapGitHubRepo(await response.json());
  if (!repo) {
    throw new GitHubApiError(502, 'GitHub returned an unexpected repository.', 'unavailable');
  }
  return repo;
}

function isZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

async function readCapped(response: Response): Promise<Uint8Array> {
  const declared = Number(response.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > MAX_GITHUB_ARCHIVE_BYTES) {
    throw new GitHubApiError(
      413,
      'That repository archive is larger than 80 MB. Map it from a folder or ZIP on this device instead.',
      'too_large',
    );
  }
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    if (buffer.byteLength > MAX_GITHUB_ARCHIVE_BYTES) {
      throw new GitHubApiError(
        413,
        'That repository archive is larger than 80 MB. Map it from a folder or ZIP on this device instead.',
        'too_large',
      );
    }
    if (!isZip(buffer)) {
      throw new GitHubApiError(502, 'GitHub did not return a ZIP archive.', 'unavailable');
    }
    return buffer;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_GITHUB_ARCHIVE_BYTES) {
        await reader.cancel();
        throw new GitHubApiError(
          413,
          'That repository archive is larger than 80 MB. Map it from a folder or ZIP on this device instead.',
          'too_large',
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (!isZip(bytes)) {
    throw new GitHubApiError(502, 'GitHub did not return a ZIP archive.', 'unavailable');
  }
  return bytes;
}

export async function downloadGitHubZipball(
  token: string | null,
  owner: string,
  name: string,
  branch: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<Uint8Array> {
  const ref = branch ? `/${encodeURIComponent(branch)}` : '';
  let url = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/zipball${ref}`;

  for (let hop = 0; hop < 5; hop += 1) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !ARCHIVE_HOSTS.has(parsed.hostname)) {
      throw new GitHubApiError(502, 'The archive host was not recognized.', 'unavailable');
    }
    const headers = githubHeaders(parsed.hostname === 'api.github.com' ? token : null);
    const response = await fetchImpl(url, { headers, redirect: 'manual' });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new GitHubApiError(502, 'GitHub did not provide an archive.', 'unavailable');
      }
      url = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) throw await errorFromResponse(response);
    return readCapped(response);
  }
  throw new GitHubApiError(502, 'GitHub redirected too many times.', 'unavailable');
}
