import { resolveAuthConfig } from './config';
import { isAtlasAdmin } from './roles';
import { getAtlasSession, type AtlasSession } from './session';
import { isAuthOperational } from './server';

export type AdminPageAccess =
  | { status: 'ok'; session: AtlasSession }
  | { status: 'redirect'; location: string }
  | { status: 'forbidden' };

export function decideAdminPageAccess(args: {
  authOperational: boolean;
  role: unknown;
  email?: string;
  adminEmails?: readonly string[];
  hasSession: boolean;
  nextPath?: string;
}): Exclude<AdminPageAccess, { status: 'ok' }> | { status: 'ok' } {
  const nextPath = args.nextPath && args.nextPath.startsWith('/') ? args.nextPath : '/admin';
  const location = `/sign-in?next=${encodeURIComponent(nextPath)}`;
  if (!args.authOperational || !args.hasSession) {
    return { status: 'redirect', location };
  }
  if (!isAtlasAdmin({ role: args.role, email: args.email }, args.adminEmails ?? [])) {
    return { status: 'forbidden' };
  }
  return { status: 'ok' };
}

export async function resolveAdminPageAccess(
  request: Request,
  nextPath = '/admin',
): Promise<AdminPageAccess> {
  if (!isAuthOperational()) {
    const decision = decideAdminPageAccess({
      authOperational: false,
      hasSession: false,
      role: undefined,
      nextPath,
    });
    if (decision.status === 'ok') {
      return { status: 'redirect', location: `/sign-in?next=${encodeURIComponent(nextPath)}` };
    }
    return decision;
  }

  const session = await getAtlasSession(request);
  const user = session?.user as { email?: string; role?: unknown } | undefined;
  const next = decideAdminPageAccess({
    authOperational: true,
    hasSession: Boolean(session),
    role: user?.role,
    email: user?.email,
    adminEmails: resolveAuthConfig().adminEmails,
    nextPath,
  });
  if (next.status === 'ok') {
    if (!session) {
      return {
        status: 'redirect',
        location: `/sign-in?next=${encodeURIComponent(nextPath.startsWith('/') ? nextPath : '/admin')}`,
      };
    }
    return { status: 'ok', session };
  }
  return next;
}