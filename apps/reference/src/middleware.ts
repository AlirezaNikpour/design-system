import { defineMiddleware } from 'astro:middleware';
import { resolveAuthConfig } from './lib/auth/config';
import { decideAtlasAccess } from './lib/auth/gate';
import { canonicalAuthRedirect } from './lib/auth/redirect';
import { getAtlasSession } from './lib/auth/session';
import { isAuthOperational } from './lib/auth/server';

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.user = null;
  context.locals.session = null;

  if (!context.isPrerendered) {
    const config = resolveAuthConfig();
    const canonical = canonicalAuthRedirect({
      requestUrl: context.request.url,
      method: context.request.method,
      canonicalBaseUrl: config.baseUrl,
      trustedOrigins: config.trustedOrigins,
    });
    if (canonical) return context.redirect(canonical, 302);
  }

  if (context.isPrerendered || !isAuthOperational()) {
    return next();
  }

  const path = new URL(context.request.url).pathname;
  const shouldResolveSession =
    path === '/' ||
    path.startsWith('/api/atlas/') ||
    path === '/sign-in' ||
    path.startsWith('/admin') ||
    path.startsWith('/api/auth/');

  if (!shouldResolveSession) {
    return next();
  }

  const session = await getAtlasSession(context.request);
  if (session) {
    context.locals.user = session.user;
    context.locals.session = session.session;
  }

  const atlas = decideAtlasAccess({
    authOperational: true,
    hasSession: Boolean(session),
    pathname: path,
  });
  if (atlas.status === 'redirect') {
    return context.redirect(atlas.location);
  }

  return next();
});
