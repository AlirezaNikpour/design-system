import type { APIContext } from 'astro';
import type { Session, User } from 'better-auth';
import { promoteStoredAdminRole } from './admin';
import { resolveAuthConfig } from './config';
import { jsonError } from './http';
import { effectiveRole, isAtlasAdmin } from './roles';
import { getAuth, isAuthOperational } from './server';
import { toPublicUser, type PublicUser } from './user';

export type AtlasSession = {
  user: User;
  session: Session;
};

export { toPublicUser, type PublicUser };

type SessionUser = User & { email?: string; role?: unknown };

async function withEffectiveAdminRole(user: SessionUser): Promise<SessionUser> {
  const adminEmails = resolveAuthConfig().adminEmails;
  let role = effectiveRole(user, adminEmails);
  try {
    role = await promoteStoredAdminRole({
      id: user.id,
      email: user.email,
      role: user.role,
    });
  } catch {
    // Still treat listed emails as admin for this request if the write fails.
  }
  return { ...user, role };
}

export async function getAtlasSession(request: Request): Promise<AtlasSession | null> {
  if (!isAuthOperational()) return null;
  try {
    const result = await getAuth().api.getSession({ headers: request.headers });
    if (!result?.user || !result.session) return null;
    const user = await withEffectiveAdminRole(result.user as SessionUser);
    return { user, session: result.session };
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

/** Restricts a route to admins: stored role or BETTER_AUTH_ADMIN_EMAILS (case-insensitive). */
export async function requireAtlasAdmin(context: APIContext): Promise<AtlasSession | Response> {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  const user = sessionOrResponse.user as SessionUser;
  if (!isAtlasAdmin(user, resolveAuthConfig().adminEmails)) {
    return jsonError(403, 'Forbidden', {
      message: 'Administrator access required.',
    });
  }
  return sessionOrResponse;
}
