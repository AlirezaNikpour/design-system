import { parseAllowedEmails } from './allowlist';

export type AuthPublicConfig = {
  enabled: boolean;
  methods: {
    github: boolean;
    email: boolean;
  };
  /** Email self-serve registration (off in production unless allowlisted or explicitly enabled). */
  signUpAllowed: boolean;
};

export type ResolvedAuthConfig = {
  enabled: boolean;
  isProduction: boolean;
  baseUrl: string;
  secret: string;
  trustedOrigins: string[];
  allowedEmails: string[];
  github: { clientId: string; clientSecret: string } | null;
  email: {
    enabled: boolean;
    signUpAllowed: boolean;
    minPasswordLength: number;
  };
  public: AuthPublicConfig;
};

const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-min-32-chars!!';

function trim(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v ? v : undefined;
}

function vercelHttpsOrigin(host: string | undefined): string | undefined {
  const raw = trim(host);
  if (!raw) return undefined;
  const withoutProtocol = raw.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return withoutProtocol ? `https://${withoutProtocol}` : undefined;
}

export function resolveBaseUrl(): string {
  const fromEnv = trim(process.env.BETTER_AUTH_URL);
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const fromVercel = vercelHttpsOrigin(process.env.VERCEL_URL);
  if (fromVercel) return fromVercel;
  return 'http://127.0.0.1:4321';
}

function resolveSecret(isProduction: boolean): string | null {
  const fromEnv = trim(process.env.BETTER_AUTH_SECRET);
  if (fromEnv && fromEnv.length >= 32) return fromEnv;
  if (isProduction || process.env.BETTER_AUTH_SECRET_REQUIRED === '1') return null;
  return DEV_FALLBACK_SECRET;
}

export function parseTrustedOrigins(baseUrl: string): string[] {
  const list: string[] = [];
  const add = (value: string | undefined) => {
    const origin = value?.replace(/\/$/, '');
    if (origin && !list.includes(origin)) list.push(origin);
  };

  add(baseUrl);
  const extra = trim(process.env.BETTER_AUTH_TRUSTED_ORIGINS);
  if (extra) {
    for (const part of extra.split(',')) add(part.trim());
  }
  add(vercelHttpsOrigin(process.env.VERCEL_URL));
  add(vercelHttpsOrigin(process.env.VERCEL_BRANCH_URL));
  add(vercelHttpsOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL));
  return list;
}

export function resolveAuthConfig(): ResolvedAuthConfig {
  const isProduction = process.env.NODE_ENV === 'production';
  const baseUrl = resolveBaseUrl();
  const secret = resolveSecret(isProduction);
  const allowedEmails = parseAllowedEmails(process.env.BETTER_AUTH_ALLOWED_EMAILS);

  const githubId = trim(process.env.GITHUB_CLIENT_ID);
  const githubSecret = trim(process.env.GITHUB_CLIENT_SECRET);
  const github =
    githubId && githubSecret ? { clientId: githubId, clientSecret: githubSecret } : null;

  const emailExplicit = process.env.BETTER_AUTH_EMAIL_PASSWORD === '1';
  const emailDevFallback = !isProduction && !github;
  const emailEnabled = emailExplicit || emailDevFallback;

  const signUpAllowed =
    emailEnabled &&
    (allowedEmails.length > 0 ||
      process.env.BETTER_AUTH_ALLOW_SIGN_UP === '1' ||
      (!isProduction && emailDevFallback));

  const hasProvider = Boolean(github || emailEnabled);
  const enabled = Boolean(secret && hasProvider);

  const publicConfig: AuthPublicConfig = {
    enabled,
    methods: {
      github: Boolean(github),
      email: emailEnabled,
    },
    signUpAllowed,
  };

  return {
    enabled,
    isProduction,
    baseUrl,
    secret: secret ?? DEV_FALLBACK_SECRET,
    trustedOrigins: parseTrustedOrigins(baseUrl),
    allowedEmails,
    github,
    email: {
      enabled: emailEnabled,
      signUpAllowed,
      minPasswordLength: 12,
    },
    public: publicConfig,
  };
}

/** Env-only snapshot for APIs and client bootstrapping (no database, no allowlist emails). */
export function getAuthPublicConfig(): AuthPublicConfig {
  return resolveAuthConfig().public;
}
