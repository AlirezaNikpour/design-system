import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/auth/http';
import { getAtlasSession } from '../../../lib/auth/session';
import { toPublicUser } from '../../../lib/auth/user';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const session = await getAtlasSession(request);
  return jsonResponse(session ? { user: toPublicUser(session.user) } : { user: null });
};