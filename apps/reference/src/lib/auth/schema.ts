import type { BetterAuthOptions } from 'better-auth';

/** Shared with `cli-export.ts` so `auth:migrate` creates the role column. */
export const userAdditionalFields = {
  role: {
    type: 'string',
    required: false,
    defaultValue: 'user',
    input: false,
  },
} as const satisfies NonNullable<NonNullable<BetterAuthOptions['user']>['additionalFields']>;
