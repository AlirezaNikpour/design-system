import type { APIRoute } from 'astro';
import {
  grantRecipientError,
  isProjectId,
  parseGrantRequest,
} from '../../../../../lib/atlas/access';
import { getProjectStore, toGrantSummary } from '../../../../../lib/atlas/projects-db';
import { createRateLimiter } from '../../../../../lib/atlas/rate-limit';
import { jsonError, jsonResponse } from '../../../../../lib/auth/http';
import { requireAtlasSession } from '../../../../../lib/auth/session';

export const prerender = false;

const allowGrant = createRateLimiter(30, 60_000);

function sessionEmail(email: string | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

async function ownedProject(userId: string, projectId: string | undefined) {
  if (!isProjectId(projectId)) return null;
  const store = await getProjectStore();
  const project = await store.getById(projectId);
  if (!project || project.ownerUserId !== userId) return null;
  return { store, project };
}

export const GET: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  try {
    const owned = await ownedProject(sessionOrResponse.user.id, context.params.id);
    if (!owned) return jsonError(404, 'NotFound', { message: 'That project is not available.' });
    const grants = await owned.store.listGrants(owned.project.id);
    return jsonResponse({ grants: grants.map(toGrantSummary) });
  } catch {
    return jsonError(500, 'GrantListFailed', { message: 'Could not load access grants.' });
  }
};

export const POST: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  if (!allowGrant(sessionOrResponse.user.id)) {
    return jsonError(429, 'TooManyRequests', {
      message: 'Wait a moment, then grant access again.',
    });
  }

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonError(400, 'InvalidRequest', { message: 'Expected a JSON body.' });
  }
  const parsed = parseGrantRequest(body);
  if (!parsed) {
    return jsonError(400, 'InvalidRequest', {
      message: 'Provide an email address to grant access.',
    });
  }
  const blocked = grantRecipientError(sessionEmail(sessionOrResponse.user.email), parsed.email);
  if (blocked) return jsonError(400, 'InvalidRequest', { message: blocked });

  try {
    const owned = await ownedProject(sessionOrResponse.user.id, context.params.id);
    if (!owned) return jsonError(404, 'NotFound', { message: 'That project is not available.' });
    const granteeUserId = await owned.store.findUserIdByEmail(parsed.email);
    const result = await owned.store.createGrant({
      id: crypto.randomUUID(),
      projectId: owned.project.id,
      email: parsed.email,
      granteeUserId,
      createdBy: sessionOrResponse.user.id,
      now: new Date().toISOString(),
    });
    return jsonResponse(
      { grant: toGrantSummary(result.grant), created: result.created },
      { status: result.created ? 201 : 200 },
    );
  } catch {
    return jsonError(500, 'GrantCreateFailed', { message: 'Could not grant access.' });
  }
};
