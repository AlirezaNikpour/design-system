import type { APIRoute } from 'astro';
import { jsonError } from '../../../lib/auth/http';
import { getAuth, isAuthOperational } from '../../../lib/auth/server';

export const prerender = false;

export const ALL: APIRoute = async (ctx) => {
  if (!isAuthOperational()) {
    return jsonError(503, 'AuthNotConfigured');
  }

  const forwarded = ctx.clientAddress;
  if (forwarded) {
    ctx.request.headers.set('x-forwarded-for', forwarded);
  }

  return getAuth().handler(ctx.request);
};