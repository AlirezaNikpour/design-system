import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/auth/http';
import { requireAtlasSession } from '../../../lib/auth/session';

export const prerender = false;

/** Placeholder for hosted team snapshots — requires a signed-in session. */
export const POST: APIRoute = async (context) => {
  const sessionOrResponse = await requireAtlasSession(context);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;

  return jsonResponse(
    {
      ok: false,
      message: 'Hosted snapshot storage is not enabled yet.',
      userId: sessionOrResponse.user.id,
    },
    { status: 501 },
  );
};