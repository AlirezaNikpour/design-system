import type { APIRoute } from 'astro';
import { listAdminUsers, canModerateUser } from '../../../../lib/auth/admin';
import { jsonError, jsonResponse } from '../../../../lib/auth/http';
import { getAuth } from '../../../../lib/auth/server';
import { requireAtlasAdmin } from '../../../../lib/auth/session';

export const prerender = false;

type BanAction = { action: 'ban' | 'unban'; userId: string };

function parseAction(body: unknown): BanAction | null {
  if (!body || typeof body !== 'object') return null;
  const action = (body as { action?: unknown }).action;
  const userId = (body as { userId?: unknown }).userId;
  if ((action !== 'ban' && action !== 'unban') || typeof userId !== 'string' || !userId.trim()) {
    return null;
  }
  return { action, userId: userId.trim() };
}

export const GET: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasAdmin(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;
  try {
    const list = await listAdminUsers();
    return jsonResponse(list);
  } catch {
    return jsonError(500, 'AdminListFailed', { message: 'Could not load users.' });
  }
};

export const POST: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasAdmin(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonError(400, 'InvalidRequest', { message: 'Expected a JSON body.' });
  }
  const parsed = parseAction(body);
  if (!parsed) {
    return jsonError(400, 'InvalidRequest', {
      message: 'Provide action (ban or unban) and userId.',
    });
  }
  if (!canModerateUser(sessionOrResponse.user.id, parsed.userId)) {
    return jsonError(403, 'Forbidden', {
      message: 'You cannot ban or change your own account.',
    });
  }

  const auth = getAuth() as ReturnType<typeof getAuth> & {
    api: {
      banUser: (args: {
        body: { userId: string; banReason?: string };
        headers: Headers;
      }) => Promise<unknown>;
      unbanUser: (args: { body: { userId: string }; headers: Headers }) => Promise<unknown>;
    };
  };

  try {
    if (parsed.action === 'ban') {
      await auth.api.banUser({
        body: {
          userId: parsed.userId,
          banReason: 'Banned by an administrator',
        },
        headers: context.request.headers,
      });
    } else {
      await auth.api.unbanUser({
        body: { userId: parsed.userId },
        headers: context.request.headers,
      });
    }
    const list = await listAdminUsers();
    return jsonResponse({ ok: true, ...list });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The request could not be completed.';
    return jsonError(400, 'AdminActionFailed', { message });
  }
};
