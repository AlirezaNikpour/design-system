import { parseUserRole } from './roles';
import { getAtlasSession, type AtlasSession } from './session';
import { isAuthOperational } from './server';

export type AdminPageAccess =
  | { status: 'ok'; session: AtlasSession }
  | { status: 'redirect'; location: string }
  | { status: 'forbidden' };

export function decideAdminPageAccess(args: {
  authOperational: boolean;
  role: unknown;
  hasSession: boolean;
  nextPath?: string;
}): Exclude<AdminPageAccess, { status: 'ok' }> | { status: 'ok' } {
  const nextPath = args.nextPath && args.nextPath.startsWith('/') ? args.nextPath : '/admin';
  const location = `/sign-in?next=${encodeURIComponent(nextPath)}`;
  if (!args.authOperational || !args.hasSession) {
    return { status: 'redirect', location };
  }
  if (parseUserRole(args.role) !== 'admin') {
    return { status: 'forbidden' };
  }
  return { status: 'ok' };
}

export async function resolveAdminPageAccess(
  request: Request,
  nextPath = '/admin',
): Promise<AdminPageAccess> {
  const decision = decideAdminPageAccess({
    authOperational: isAuthOperational(),
    hasSession: false,
    role: undefined,
    nextPath,
  });
  if (!isAuthOperational()) return decision;

  const session = await getAtlasSession(request);
  const next = decideAdminPageAccess({
    authOperational: true,
    hasSession: Boolean(session),
    role: session ? (session.user as { role?: unknown }).role : undefined,
    nextPath,
  });
  if (next.status === 'ok' && session) {
    return { status: 'ok', session };
  }
  return next;
}
