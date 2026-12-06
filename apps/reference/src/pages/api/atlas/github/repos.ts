import type { APIRoute } from 'astro';
import { scopeGrantsRepos } from '../../../../lib/atlas/access';
import { GitHubApiError, listGitHubRepos } from '../../../../lib/atlas/github';
import { resolveGitHubAccessToken } from '../../../../lib/atlas/github-account';
import { createRateLimiter } from '../../../../lib/atlas/rate-limit';
import { resolveAuthConfig } from '../../../../lib/auth/config';
import { jsonError, jsonResponse } from '../../../../lib/auth/http';
import { requireAtlasSession } from '../../../../lib/auth/session';

export const prerender = false;

const allowList = createRateLimiter(60, 60_000);

function githubFailure(error: unknown): Response {
  if (error instanceof GitHubApiError && error.code === 'unauthorized') {
    return jsonResponse({
      connected: false,
      needsRepoScope: false,
      reason: 'token_invalid',
      repos: [],
    });
  }
  const message = error instanceof GitHubApiError ? error.message : 'GitHub could not be reached.';
  return jsonError(502, 'GitHubUnavailable', { message });
}

export const GET: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  if (!allowList(sessionOrResponse.user.id)) {
    return jsonError(429, 'TooManyRequests', { message: 'Wait a moment, then refresh the list.' });
  }

  if (!resolveAuthConfig().github) {
    return jsonResponse({
      connected: false,
      needsRepoScope: false,
      reason: 'github_disabled',
      repos: [],
    });
  }

  const access = await resolveGitHubAccessToken({
    userId: sessionOrResponse.user.id,
    sessionUserId: sessionOrResponse.user.id,
    request: context.request,
  });
  if (!access) {
    return jsonResponse({
      connected: false,
      needsRepoScope: false,
      reason: 'not_linked',
      repos: [],
    });
  }

  try {
    const listed = await listGitHubRepos(access.accessToken);
    const needsRepoScope = !scopeGrantsRepos(listed.oauthScopes) && !scopeGrantsRepos(access.scope);
    return jsonResponse({
      connected: true,
      needsRepoScope,
      reason: null,
      repos: listed.repos,
    });
  } catch (error) {
    return githubFailure(error);
  }
};
