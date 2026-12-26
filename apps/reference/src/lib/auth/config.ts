import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAllowedEmails } from './allowlist';

function loadLocalEnvFile() {
  if (process.env.VITEST) return;
  const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '.env');
  if (!existsSync(envPath)) return;
  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    if (process.env[key] !== undefined) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

export type AuthCaptchaPublicConfig = {
  provider: 'cloudflare-turnstile';
  siteKey: string;
} | null;

export type AuthPublicConfig = {
  enabled: boolean;
  methods: {
    github: boolean;
    google: boolean;
    email: boolean;
  };
  /** Email self-serve registration (allowlisted, or public when Turnstile is configured). */
  signUpAllowed: boolean;
  captcha: AuthCaptchaPublicConfig;
};

export type ResolvedAuthConfig = {
  enabled: boolean;
  isProduction: boolean;
  baseUrl: string;
  secret: string;
  trustedOrigins: string[];
  allowedEmails: string[];
  adminEmails: string[];
  /** True when an allowlist is set and public sign-up is not active. */
  allowlistEnforced: boolean;
  /** True only when the public-sign-up flag is on and Turnstile is fully configured. */
  publicSignUpEnabled: boolean;
  captcha: {
    configured: boolean;
    siteKey: string | null;
    secretKey: string | null;
  };
  github: { clientId: string; clientSecret: string } | null;
  google: { clientId: string; clientSecret: string } | null;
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

function resolveTurnstile(): { siteKey: string; secretKey: string } | null {
  const siteKey =
    trim(process.env.PUBLIC_TURNSTILE_SITE_KEY) ?? trim(process.env.TURNSTILE_SITE_KEY);
  const secretKey = trim(process.env.TURNSTILE_SECRET_KEY);
  if (!siteKey || !secretKey) return null;
  return { siteKey, secretKey };
}

export function parseTrustedOrigins(baseUrl: string): string[] {
  const list: string[] = [];
  const add = (value: string | undefined) => {
    const origin = value?.replace(/\/$/, '');
    if (origin && !list.includes(origin)) list.push(origin);
  };

  add(baseUrl);
  addLoopbackPair(baseUrl, add);
  const extra = trim(process.env.BETTER_AUTH_TRUSTED_ORIGINS);
  if (extra) {
    for (const part of extra.split(',')) add(part.trim());
  }
  add(vercelHttpsOrigin(process.env.VERCEL_URL));
  add(vercelHttpsOrigin(process.env.VERCEL_BRANCH_URL));
  add(vercelHttpsOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL));
  // Keep the legacy production alias on the same cookie host as the canonical Atlas URL.
  if (baseUrl === 'https://atlas-alirezanikpours-projects.vercel.app') {
    add('https://design-system-reference-tau.vercel.app');
  }
  return list;
}

function addLoopbackPair(baseUrl: string, add: (value: string | undefined) => void) {
  try {
    const url = new URL(baseUrl);
    if (url.hostname === '127.0.0.1') {
      url.hostname = 'localhost';
      add(url.origin);
    } else if (url.hostname === 'localhost') {
      url.hostname = '127.0.0.1';
      add(url.origin);
    }
  } catch {
    // Ignore an unparseable base URL; the original value is already trusted.
  }
}

export function resolveAuthConfig(): ResolvedAuthConfig {
  loadLocalEnvFile();
  const isProduction = process.env.NODE_ENV === 'production';
  const baseUrl = resolveBaseUrl();
  const secret = resolveSecret(isProduction);
  const allowedEmails = parseAllowedEmails(process.env.BETTER_AUTH_ALLOWED_EMAILS);
  const adminEmails = parseAllowedEmails(process.env.BETTER_AUTH_ADMIN_EMAILS);
  const turnstile = resolveTurnstile();
  const captchaConfigured = Boolean(turnstile);

  const githubId = trim(process.env.GITHUB_CLIENT_ID);
  const githubSecret = trim(process.env.GITHUB_CLIENT_SECRET);
  const github =
    githubId && githubSecret ? { clientId: githubId, clientSecret: githubSecret } : null;

  const googleId = trim(process.env.GOOGLE_CLIENT_ID);
  const googleSecret = trim(process.env.GOOGLE_CLIENT_SECRET);
  const google =
    googleId && googleSecret ? { clientId: googleId, clientSecret: googleSecret } : null;

  const emailExplicit = process.env.BETTER_AUTH_EMAIL_PASSWORD === '1';
  const emailDevFallback = !isProduction && !github && !google;
  const emailEnabled = emailExplicit || emailDevFallback;

  const publicSignUpRequested =
    process.env.BETTER_AUTH_PUBLIC_SIGN_UP === '1' || process.env.BETTER_AUTH_ALLOW_SIGN_UP === '1';
  // Fail-safe: never open public sign-up without a working Turnstile pair.
  const publicSignUpEnabled = publicSignUpRequested && captchaConfigured;
  const allowlistEnforced = allowedEmails.length > 0 && !publicSignUpEnabled;
  const devOpenSignUp =
    !isProduction && (process.env.BETTER_AUTH_ALLOW_SIGN_UP === '1' || emailDevFallback);

  const signUpAllowed =
    emailEnabled && (publicSignUpEnabled || allowedEmails.length > 0 || devOpenSignUp);

  const hasProvider = Boolean(github || google || emailEnabled);
  const enabled = Boolean(secret && hasProvider);

  const publicCaptcha: AuthCaptchaPublicConfig = turnstile
    ? { provider: 'cloudflare-turnstile', siteKey: turnstile.siteKey }
    : null;

  const publicConfig: AuthPublicConfig = {
    enabled,
    methods: {
      github: Boolean(github),
      google: Boolean(google),
      email: emailEnabled,
    },
    signUpAllowed,
    captcha: publicCaptcha,
  };

  return {
    enabled,
    isProduction,
    baseUrl,
    secret: secret ?? DEV_FALLBACK_SECRET,
    trustedOrigins: parseTrustedOrigins(baseUrl),
    allowedEmails,
    adminEmails,
    allowlistEnforced,
    publicSignUpEnabled,
    captcha: {
      configured: captchaConfigured,
      siteKey: turnstile?.siteKey ?? null,
      secretKey: turnstile?.secretKey ?? null,
    },
    github,
    google,
    email: {
      enabled: emailEnabled,
      signUpAllowed,
      minPasswordLength: 12,
    },
    public: publicConfig,
  };
}

/** Env-only snapshot for APIs and client bootstrapping (no secrets, no allowlist or admin emails). */
export function getAuthPublicConfig(): AuthPublicConfig {
  const { public: publicConfig } = resolveAuthConfig();
  return publicConfig;
}
