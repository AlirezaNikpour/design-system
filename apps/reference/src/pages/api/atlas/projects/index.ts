import type { APIRoute } from 'astro';
import { parseRepoCoordinates } from '../../../../lib/atlas/access';
import { fetchGitHubRepo, GitHubApiError } from '../../../../lib/atlas/github';
import { resolveGitHubAccessToken } from '../../../../lib/atlas/github-account';
import { getProjectStore, toProjectSummary } from '../../../../lib/atlas/projects-db';
import { createRateLimiter } from '../../../../lib/atlas/rate-limit';
import { jsonError, jsonResponse } from '../../../../lib/auth/http';
import { requireAtlasSession } from '../../../../lib/auth/session';

export const prerender = false;

const allowWrite = createRateLimiter(30, 60_000);

function sessionEmail(email: string | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

function githubFailure(error: unknown): Response {
  if (error instanceof GitHubApiError) {
    const status =
      error.code === 'unauthorized'
        ? 409
        : error.code === 'forbidden'
          ? 403
          : error.code === 'not_found'
            ? 404
            : 502;
    const name =
      error.code === 'unauthorized'
        ? 'GitHubReconnectRequired'
        : error.code === 'forbidden'
          ? 'GitHubForbidden'
          : error.code === 'not_found'
            ? 'NotFound'
            : 'GitHubUnavailable';
    return jsonError(status, name, { message: error.message });
  }
  return jsonError(502, 'GitHubUnavailable', { message: 'GitHub could not be reached.' });
}

export const GET: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  try {
    const store = await getProjectStore();
    const list = await store.listForUser(
      sessionOrResponse.user.id,
      sessionEmail(sessionOrResponse.user.email),
    );
    return jsonResponse(list);
  } catch {
    return jsonError(500, 'ProjectListFailed', { message: 'Could not load projects.' });
  }
};

export const POST: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  if (!allowWrite(sessionOrResponse.user.id)) {
    return jsonError(429, 'TooManyRequests', { message: 'Wait a moment, then try again.' });
  }

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonError(400, 'InvalidRequest', { message: 'Expected a JSON body.' });
  }
  const coords = parseRepoCoordinates(body);
  if (!coords) {
    return jsonError(400, 'InvalidRequest', { message: 'Provide a repository owner and name.' });
  }

  const access = await resolveGitHubAccessToken({
    userId: sessionOrResponse.user.id,
    sessionUserId: sessionOrResponse.user.id,
    request: context.request,
  });
  if (!access) {
    return jsonError(409, 'GitHubNotConnected', {
      message: 'Connect GitHub before mapping a repository.',
    });
  }

  try {
    const remote = await fetchGitHubRepo(access.accessToken, coords.owner, coords.name);
    const store = await getProjectStore();
    const now = new Date().toISOString();
    const project = await store.upsert({
      id: crypto.randomUUID(),
      ownerUserId: sessionOrResponse.user.id,
      repoOwner: remote.owner,
      repoName: remote.name,
      fullName: remote.fullName,
      defaultBranch: remote.defaultBranch,
      private: remote.private,
      description: remote.description,
      now,
    });
    return jsonResponse({ project: toProjectSummary(project, 'owner') });
  } catch (error) {
    if (error instanceof GitHubApiError) return githubFailure(error);
    return jsonError(500, 'ProjectSaveFailed', { message: 'Could not save that repository.' });
  }
};
