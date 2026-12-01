import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { resolveAuthConfig } from './config';
import { getAuthDatabase } from './database';

let authInstance: ReturnType<typeof betterAuth> | null = null;

export function isAuthOperational(): boolean {
  return resolveAuthConfig().enabled;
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
      advanced: {
        useSecureCookies: config.isProduction,
      },
    } satisfies BetterAuthOptions;

    authInstance = betterAuth(options);
  }
  return authInstance;
}