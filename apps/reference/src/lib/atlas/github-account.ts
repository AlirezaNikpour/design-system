import { symmetricDecrypt } from 'better-auth/crypto';
import { toIsoDate } from '../auth/admin';
import { resolveAuthConfig } from '../auth/config';
import { getAuth } from '../auth/server';
import { tokenNeedsRefresh } from './access';
import { getSql, type SqlRow } from './sql';

type AccessTokenResult = {
  accessToken?: string | null;
  scopes?: string[];
};

type GitHubAccess = {
  accessToken: string;
  scope: string;
};

function text(row: SqlRow, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function looksLikeGitHubToken(token: string): boolean {
  return (
    token.startsWith('gho_') ||
    token.startsWith('ghu_') ||
    token.startsWith('github_pat_') ||
    /^[a-f0-9]{40}$/i.test(token)
  );
}

async function revealToken(token: string): Promise<string> {
  if (!token || looksLikeGitHubToken(token)) return token;
  try {
    return await symmetricDecrypt({ key: resolveAuthConfig().secret, data: token });
  } catch {
    return token;
  }
}

async function readAccount(userId: string): Promise<{
  id: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string | null;
  scope: string;
} | null> {
  const rows = await getSql().all(
    `SELECT
       id,
       "accessToken" AS "accessToken",
       "refreshToken" AS "refreshToken",
       "accessTokenExpiresAt" AS "accessTokenExpiresAt",
       scope
     FROM account
     WHERE "userId" = ? AND "providerId" = 'github'
     ORDER BY "updatedAt" DESC
     LIMIT 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  const accessToken = await revealToken(text(row, 'accessToken'));
  if (!accessToken) return null;
  return {
    id: text(row, 'id'),
    accessToken,
    refreshToken: await revealToken(text(row, 'refreshToken')),
    expiresAt: toIsoDate(row.accessTokenExpiresAt),
    scope: text(row, 'scope'),
  };
}

async function refreshAccount(account: {
  id: string;
  refreshToken: string;
  scope: string;
}): Promise<GitHubAccess | null> {
  const github = resolveAuthConfig().github;
  if (!github || !account.refreshToken) return null;
  const body = new URLSearchParams({
    client_id: github.clientId,
    client_secret: github.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: account.refreshToken,
  });
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Project-Atlas',
    },
    body,
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!payload.access_token) return null;
  const expiresAt =
    typeof payload.expires_in === 'number'
      ? new Date(Date.now() + payload.expires_in * 1000).toISOString()
      : null;
  const scope = payload.scope?.trim() ? payload.scope : account.scope;
  const refreshToken = payload.refresh_token || account.refreshToken;
  await getSql().all(
    `UPDATE account
     SET "accessToken" = ?, "refreshToken" = ?, "accessTokenExpiresAt" = ?, scope = ?, "updatedAt" = ?
     WHERE id = ?`,
    [payload.access_token, refreshToken, expiresAt, scope, new Date().toISOString(), account.id],
  );
  return { accessToken: payload.access_token, scope };
}

async function sessionAccessToken(request: Request): Promise<GitHubAccess | null> {
  const auth = getAuth() as {
    api: {
      getAccessToken: (args: {
        body: { providerId: string };
        headers: Headers;
      }) => Promise<AccessTokenResult>;
    };
  };
  try {
    const tokens = await auth.api.getAccessToken({
      body: { providerId: 'github' },
      headers: request.headers,
    });
    if (!tokens.accessToken) return null;
    return {
      accessToken: tokens.accessToken,
      scope: (tokens.scopes ?? []).join(','),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/account not found/i.test(message)) return null;
    return null;
  }
}

/**
 * Resolves a GitHub access token for `userId`.
 * The signed-in user's token goes through Better Auth (refresh + decrypt).
 * A project owner's token, used when someone they invited opens the map, is read
 * from the account table and never returned to the browser.
 */
export async function resolveGitHubAccessToken(args: {
  userId: string;
  sessionUserId: string;
  request: Request;
}): Promise<GitHubAccess | null> {
  if (args.userId === args.sessionUserId) {
    const fromSession = await sessionAccessToken(args.request);
    if (fromSession) return fromSession;
  }
  const account = await readAccount(args.userId);
  if (!account) return null;
  if (account.refreshToken && tokenNeedsRefresh(account.expiresAt)) {
    const refreshed = await refreshAccount(account);
    if (refreshed) return refreshed;
  }
  return { accessToken: account.accessToken, scope: account.scope };
}
