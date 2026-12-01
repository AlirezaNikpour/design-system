/**
 * Better Auth CLI entry (`pnpm auth:migrate`). Intentionally minimal — schema only.
 */
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { admin } from 'better-auth/plugins';
import { resolveAuthConfig } from './config';
import { getAuthDatabase } from './database';
import { userAdditionalFields } from './schema';

const config = resolveAuthConfig();

export const auth = betterAuth({
  appName: 'Project Atlas',
  baseURL: config.baseUrl,
  secret: config.secret,
  database: getAuthDatabase() as BetterAuthOptions['database'],
  user: {
    additionalFields: userAdditionalFields,
  },
  plugins: [
    admin({
      defaultRole: 'user',
      adminRoles: ['admin'],
    }),
  ],
} satisfies BetterAuthOptions);
