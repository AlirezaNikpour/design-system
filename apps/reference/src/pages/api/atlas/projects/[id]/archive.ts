import type { APIRoute } from 'astro';
import { isProjectId } from '../../../../../lib/atlas/access';
import { downloadGitHubZipball, GitHubApiError } from '../../../../../lib/atlas/github';
import { resolveGitHubAccessToken } from '../../../../../lib/atlas/github-account';
import { getProjectStore } from '../../../../../lib/atlas/projects-db';
import { createRateLimiter } from '../../../../../lib/atlas/rate-limit';
import { jsonError } from '../../../../../lib/auth/http';
import { requireAtlasSession } from '../../../../../lib/auth/session';

export const prerender = false;

const allowArchive = createRateLimiter(20, 60_000);

function sessionEmail(email: string | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

function githubFailure(error: unknown): Response {
  if (error instanceof GitHubApiError) {
    const status =
      error.code === 'too_large'
        ? 413
        : error.code === 'unauthorized'
          ? 409
          : error.code === 'forbidden'
            ? 403
            : error.code === 'not_found'
              ? 404
              : 502;
    const name =
      error.code === 'too_large'
        ? 'ArchiveTooLarge'
        : error.code === 'unauthorized'
          ? 'GitHubReconnectRequired'
          : error.code === 'not_found'
            ? 'NotFound'
            : 'GitHubUnavailable';
    return jsonError(status, name, { message: error.message });
  }
  return jsonError(502, 'GitHubUnavailable', { message: 'GitHub could not be reached.' });
}

function zipName(fullName: string): string {
  const safe = fullName.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${safe || 'repository'}.zip`;
}

export const GET: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  const projectId = context.params.id;
  if (!isProjectId(projectId)) {
    return jsonError(400, 'InvalidRequest', { message: 'Unknown project.' });
  }
  if (!allowArchive(`${sessionOrResponse.user.id}:${projectId}`)) {
    return jsonError(429, 'TooManyRequests', {
      message: 'Wait a moment, then map this project again.',
    });
  }

  try {
    const store = await getProjectStore();
    const access = await store.getAccess(
      sessionOrResponse.user.id,
      sessionEmail(sessionOrResponse.user.email),
      projectId,
    );
    if (!access) return jsonError(404, 'NotFound', { message: 'That project is not available.' });

    const token = await resolveGitHubAccessToken({
      userId: access.project.ownerUserId,
      sessionUserId: sessionOrResponse.user.id,
      request: context.request,
    });
    if (!token) {
      return jsonError(409, 'GitHubNotConnected', {
        message:
          'The project owner needs to reconnect GitHub before this repository can be mapped.',
      });
    }

    let bytes: Uint8Array;
    try {
      bytes = await downloadGitHubZipball(
        token.accessToken,
        access.project.repoOwner,
        access.project.repoName,
        access.project.defaultBranch,
      );
    } catch (error) {
      if (
        !access.project.private &&
        error instanceof GitHubApiError &&
        (error.code === 'unauthorized' || error.code === 'forbidden')
      ) {
        bytes = await downloadGitHubZipball(
          null,
          access.project.repoOwner,
          access.project.repoName,
          access.project.defaultBranch,
        );
      } else {
        throw error;
      }
    }

    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        'content-type': 'application/zip',
        'content-disposition': `attachment; filename="${zipName(access.project.fullName)}"`,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch (error) {
    if (error instanceof GitHubApiError) return githubFailure(error);
    return jsonError(500, 'ArchiveFailed', { message: 'Could not download that repository.' });
  }
};
