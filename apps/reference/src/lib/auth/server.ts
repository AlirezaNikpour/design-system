import { APIError, createAuthMiddleware } from 'better-auth/api';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { isEmailAllowed } from './allowlist';
import { resolveAuthConfig } from './config';
import { getAuthDatabase } from './database';

let authInstance: ReturnType<typeof betterAuth> | null = null;

export function isAuthOperational(): boolean {
  return resolveAuthConfig().enabled;
}

const EMAIL_NOT_ALLOWED = 'This email is not allowed to use this application.';

function assertEmailAllowed(email: string | undefined, allowed: readonly string[]): void {
  if (allowed.length === 0) return;
  if (!isEmailAllowed(email, allowed)) {
    throw new APIError('FORBIDDEN', { message: EMAIL_NOT_ALLOWED });
  }
}

export function getAuth() {
  const config = resolveAuthConfig();
  if (!config.enabled) {
    throw new Error('Auth is not configured. Set BETTER_AUTH_SECRET and a provider (GitHub or email).');
  }
  if (!authInstance) {
    const options = {
      appName: 'Project Atlas',
      baseURL: config.baseUrl,
      secret: config.secret,
      database: getAuthDatabase() as BetterAuthOptions['database'],
      emailAndPassword: config.email.enabled
        ? {
            enabled: true,
            minPasswordLength: config.email.minPasswordLength,
            disableSignUp: !config.email.signUpAllowed,
          }
        : { enabled: false },
      socialProviders: config.github
        ? {
            github: {
              clientId: config.github.clientId,
              clientSecret: config.github.clientSecret,
            },
          }
        : undefined,
      trustedOrigins: config.trustedOrigins,
      rateLimit: {
        enabled: true,
        window: 60,
        max: 20,
        customRules: {
          '/sign-in/email': { window: 60, max: 5 },
          '/sign-up/email': { window: 60, max: 5 },
        },
      },
      hooks: {
        before: createAuthMiddleware(async (ctx) => {
          const allowed = resolveAuthConfig().allowedEmails;
          if (allowed.length === 0) return;
          const path = ctx.path ?? '';
          if (path === '/sign-up/email' || path === '/sign-in/email') {
            const email =
              ctx.body && typeof ctx.body === 'object' && 'email' in ctx.body
                ? String((ctx.body as { email?: unknown }).email ?? '')
                : undefined;
            assertEmailAllowed(email, allowed);
          }
        }),
      },
      databaseHooks: {
        user: {
          create: {
            before: async (user) => {
              assertEmailAllowed(user.email, resolveAuthConfig().allowedEmails);
            },
          },
        },
      },
      advanced: {
        useSecureCookies: config.isProduction,
      },
    } satisfies BetterAuthOptions;

    authInstance = betterAuth(options);
  }
  return authInstance;
}
