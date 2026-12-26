import { APIError, createAuthMiddleware } from 'better-auth/api';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { admin, captcha } from 'better-auth/plugins';
import { isEmailAllowed } from './allowlist';
import { resolveAuthConfig } from './config';
import { promoteAdminRoleByUserId } from './admin';
import { getAuthDatabase } from './database';
import { resolveUserRole } from './roles';
import { GITHUB_REPO_SCOPES } from '../atlas/github-scopes';
import { userAdditionalFields } from './schema';

let authInstance: ReturnType<typeof betterAuth> | null = null;

export function isAuthOperational(): boolean {
  return resolveAuthConfig().enabled;
}

const EMAIL_NOT_ALLOWED = 'This email is not allowed to use this application.';

const CAPTCHA_ENDPOINTS = [
  '/sign-up/email',
  '/sign-in/email',
  '/request-password-reset',
  '/forget-password',
  '/reset-password',
];

function assertEmailAllowed(email: string | undefined, allowed: readonly string[]): void {
  if (allowed.length === 0) return;
  if (!isEmailAllowed(email, allowed)) {
    throw new APIError('FORBIDDEN', { message: EMAIL_NOT_ALLOWED });
  }
}

export function getAuth() {
  const config = resolveAuthConfig();
  if (!config.enabled) {
    throw new Error(
      'Auth is not configured. Set BETTER_AUTH_SECRET and a provider (GitHub, Google, or email).',
    );
  }
  if (!authInstance) {
    const options = {
      appName: 'Project Atlas',
      baseURL: config.baseUrl,
      secret: config.secret,
      database: getAuthDatabase() as BetterAuthOptions['database'],
      user: {
        additionalFields: userAdditionalFields,
      },
      emailAndPassword: config.email.enabled
        ? {
            enabled: true,
            minPasswordLength: config.email.minPasswordLength,
            disableSignUp: !config.email.signUpAllowed,
          }
        : { enabled: false },
      socialProviders:
        config.github || config.google
          ? {
              ...(config.github
                ? {
                    github: {
                      clientId: config.github.clientId,
                      clientSecret: config.github.clientSecret,
                      // Lets Atlas list and download private repositories the user can already access.
                      scope: [...GITHUB_REPO_SCOPES],
                    },
                  }
                : {}),
              ...(config.google
                ? {
                    google: {
                      clientId: config.google.clientId,
                      clientSecret: config.google.clientSecret,
                    },
                  }
                : {}),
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
      plugins: [
        admin({
          defaultRole: 'user',
          adminRoles: ['admin'],
        }),
        ...(config.captcha.configured && config.captcha.secretKey
          ? [
              captcha({
                provider: 'cloudflare-turnstile',
                secretKey: config.captcha.secretKey,
                endpoints: CAPTCHA_ENDPOINTS,
              }),
            ]
          : []),
      ],
      hooks: {
        before: createAuthMiddleware(async (ctx) => {
          const latest = resolveAuthConfig();
          if (!latest.allowlistEnforced) return;
          const path = ctx.path ?? '';
          if (path === '/sign-up/email' || path === '/sign-in/email') {
            const email =
              ctx.body && typeof ctx.body === 'object' && 'email' in ctx.body
                ? String((ctx.body as { email?: unknown }).email ?? '')
                : undefined;
            assertEmailAllowed(email, latest.allowedEmails);
          }
        }),
      },
      databaseHooks: {
        user: {
          create: {
            before: async (user) => {
              const latest = resolveAuthConfig();
              if (latest.allowlistEnforced) {
                assertEmailAllowed(user.email, latest.allowedEmails);
              }
              return {
                data: {
                  ...user,
                  role: resolveUserRole(user.email, latest.adminEmails),
                },
              };
            },
          },
        },
        session: {
          create: {
            after: async (session) => {
              try {
                await promoteAdminRoleByUserId(session.userId);
              } catch {
                // Do not block sign-in if the stored-role write fails.
              }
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
