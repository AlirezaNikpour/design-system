import { afterEach, describe, expect, it } from 'vitest';
import { getAuthPublicConfig, resolveAuthConfig, resolveBaseUrl } from './config';

const env = { ...process.env };

afterEach(() => {
  process.env = { ...env };
});

describe('resolveAuthConfig', () => {
  it('disables auth in production without secrets', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.BETTER_AUTH_EMAIL_PASSWORD;
    const cfg = resolveAuthConfig();
    expect(cfg.enabled).toBe(false);
    expect(getAuthPublicConfig().enabled).toBe(false);
  });

  it('enables GitHub when credentials exist', () => {
    process.env.NODE_ENV = 'production';
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32);
    process.env.GITHUB_CLIENT_ID = 'id';
    process.env.GITHUB_CLIENT_SECRET = 'secret';
    delete process.env.BETTER_AUTH_EMAIL_PASSWORD;
    const cfg = resolveAuthConfig();
    expect(cfg.enabled).toBe(true);
    expect(cfg.public.methods.github).toBe(true);
    expect(cfg.public.methods.email).toBe(false);
  });

  it('does not allow public sign-up in production without explicit flag or allowlist', () => {
    process.env.NODE_ENV = 'production';
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32);
    process.env.BETTER_AUTH_EMAIL_PASSWORD = '1';
    delete process.env.BETTER_AUTH_ALLOW_SIGN_UP;
    delete process.env.BETTER_AUTH_ALLOWED_EMAILS;
    const cfg = resolveAuthConfig();
    expect(cfg.public.signUpAllowed).toBe(false);
    expect(cfg.allowedEmails).toEqual([]);
  });

  it('allows sign-up UI when an email allowlist is set, without publishing the list', () => {
    process.env.NODE_ENV = 'production';
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32);
    process.env.BETTER_AUTH_EMAIL_PASSWORD = '1';
    process.env.BETTER_AUTH_ALLOWED_EMAILS = 'Owner@Example.com';
    delete process.env.BETTER_AUTH_ALLOW_SIGN_UP;
    const cfg = resolveAuthConfig();
    expect(cfg.public.signUpAllowed).toBe(true);
    expect(cfg.allowedEmails).toEqual(['owner@example.com']);
    expect(JSON.stringify(getAuthPublicConfig())).not.toContain('owner@example.com');
  });

  it('uses VERCEL_URL when BETTER_AUTH_URL is unset', () => {
    delete process.env.BETTER_AUTH_URL;
    process.env.VERCEL_URL = 'atlas-preview-123.vercel.app';
    expect(resolveBaseUrl()).toBe('https://atlas-preview-123.vercel.app');
  });

  it('includes production and preview hosts in trusted origins', () => {
    process.env.NODE_ENV = 'production';
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32);
    process.env.BETTER_AUTH_EMAIL_PASSWORD = '1';
    process.env.BETTER_AUTH_URL = 'https://atlas-alirezanikpours-projects.vercel.app';
    process.env.BETTER_AUTH_TRUSTED_ORIGINS = 'https://design-system-reference-tau.vercel.app';
    process.env.VERCEL_URL = 'atlas-preview.vercel.app';
    const cfg = resolveAuthConfig();
    expect(cfg.trustedOrigins).toEqual([
      'https://atlas-alirezanikpours-projects.vercel.app',
      'https://design-system-reference-tau.vercel.app',
      'https://atlas-preview.vercel.app',
    ]);
  });
});
