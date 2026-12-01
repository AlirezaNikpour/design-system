import type { APIContext } from 'astro';
import type { Session, User } from 'better-auth';
import { jsonError } from './http';
import { parseUserRole } from './roles';
import { getAuth, isAuthOperational } from './server';
import { toPublicUser, type PublicUser } from './user';

export type AtlasSession = {
  user: User;
  session: Session;
};

export { toPublicUser, type PublicUser };

export async function getAtlasSession(request: Request): Promise<AtlasSession | null> {
  if (!isAuthOperational()) return null;
  try {
    const result = await getAuth().api.getSession({ headers: request.headers });
    if (!result?.user || !result.session) return null;
    return { user: result.user, session: result.session };
  } catch {
    return null;
  }
}

export async function requireAtlasSession(context: APIContext): Promise<AtlasSession | Response> {
  if (!isAuthOperational()) {
    return jsonError(503, 'AuthNotConfigured', {
      message: 'Authentication is not configured on this deployment.',
    });
  }
  const session = await getAtlasSession(context.request);
  if (!session) return jsonError(401, 'Unauthorized');
  return session;
}

/** Restricts a route to users whose stored role is admin. */
export async function requireAtlasAdmin(context: APIContext): Promise<AtlasSession | Response> {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  if (parseUserRole((sessionOrResponse.user as { role?: unknown }).role) !== 'admin') {
    return jsonError(403, 'Forbidden', {
      message: 'Administrator access required.',
    });
  }
  return sessionOrResponse;
}
