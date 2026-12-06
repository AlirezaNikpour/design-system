import type { APIRoute } from 'astro';
import { isProjectId } from '../../../../../../lib/atlas/access';
import { getProjectStore } from '../../../../../../lib/atlas/projects-db';
import { jsonError, jsonResponse } from '../../../../../../lib/auth/http';
import { requireAtlasSession } from '../../../../../../lib/auth/session';

export const prerender = false;

export const DELETE: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  const projectId = context.params.id;
  const grantId = context.params.grantId;
  if (!isProjectId(projectId) || !isProjectId(grantId)) {
    return jsonError(400, 'InvalidRequest', { message: 'Unknown access grant.' });
  }

  try {
    const store = await getProjectStore();
    const project = await store.getById(projectId);
    if (!project || project.ownerUserId !== sessionOrResponse.user.id) {
      return jsonError(404, 'NotFound', { message: 'That project is not available.' });
    }
    const revoked = await store.revokeGrant(projectId, grantId, new Date().toISOString());
    if (!revoked)
      return jsonError(404, 'NotFound', { message: 'That access grant is already revoked.' });
    return jsonResponse({ ok: true });
  } catch {
    return jsonError(500, 'GrantRevokeFailed', { message: 'Could not revoke access.' });
  }
};
