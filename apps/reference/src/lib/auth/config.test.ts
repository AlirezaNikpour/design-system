import { afterEach, describe, expect, it } from 'vitest';
import { getAuthPublicConfig, resolveAuthConfig, resolveBaseUrl } from './config';

const env = { ...process.env };

afterEach(() => {
  process.env = { ...env };
});

function productionEmailEnv() {
  process.env.NODE_ENV = 'production';
  process.env.BETTER_AUTH_SECRET = 'a'.repeat(32);
  process.env.BETTER_AUTH_EMAIL_PASSWORD = '1';
  delete process.env.BETTER_AUTH_ALLOW_SIGN_UP;
  delete process.env.BETTER_AUTH_PUBLIC_SIGN_UP;
  delete process.env.BETTER_AUTH_ALLOWED_EMAILS;
  delete process.env.BETTER_AUTH_ADMIN_EMAILS;
  delete process.env.PUBLIC_TURNSTILE_SITE_KEY;
  delete process.env.TURNSTILE_SITE_KEY;
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.GITHUB_CLIENT_ID;
  delete process.env.GITHUB_CLIENT_SECRET;
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
}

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
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.BETTER_AUTH_EMAIL_PASSWORD;
    const cfg = resolveAuthConfig();
    expect(cfg.enabled).toBe(true);
    expect(cfg.public.methods.github).toBe(true);
    expect(cfg.public.methods.google).toBe(false);
    expect(cfg.public.methods.email).toBe(false);
  });

  it('enables Google when credentials exist', () => {
    process.env.NODE_ENV = 'production';
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32);
    process.env.GOOGLE_CLIENT_ID = 'google-id';
    process.env.GOOGLE_CLIENT_SECRET = 'google-secret';
    delete process.env.BETTER_AUTH_EMAIL_PASSWORD;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;
    const cfg = resolveAuthConfig();
    expect(cfg.enabled).toBe(true);
    expect(cfg.public.methods.google).toBe(true);
    expect(cfg.public.methods.github).toBe(false);
    expect(cfg.public.methods.email).toBe(false);
    expect(JSON.stringify(getAuthPublicConfig())).not.toContain('google-secret');
  });

  it('does not allow public sign-up in production without explicit flag or allowlist', () => {
    productionEmailEnv();
    const cfg = resolveAuthConfig();
    expect(cfg.public.signUpAllowed).toBe(false);
    expect(cfg.publicSignUpEnabled).toBe(false);
    expect(cfg.allowedEmails).toEqual([]);
    expect(cfg.public.captcha).toBeNull();
  });

  it('allows sign-up UI when an email allowlist is set, without publishing the list', () => {
    productionEmailEnv();
    process.env.BETTER_AUTH_ALLOWED_EMAILS = 'Owner@Example.com';
    const cfg = resolveAuthConfig();
    expect(cfg.public.signUpAllowed).toBe(true);
    expect(cfg.allowlistEnforced).toBe(true);
    expect(cfg.publicSignUpEnabled).toBe(false);
    expect(cfg.allowedEmails).toEqual(['owner@example.com']);
    expect(JSON.stringify(getAuthPublicConfig())).not.toContain('owner@example.com');
  });

  it('keeps the allowlist in force when public sign-up is requested without Turnstile', () => {
    productionEmailEnv();
    process.env.BETTER_AUTH_ALLOWED_EMAILS = 'Owner@Example.com';
    process.env.BETTER_AUTH_PUBLIC_SIGN_UP = '1';
    process.env.PUBLIC_TURNSTILE_SITE_KEY = 'site-only';
    const cfg = resolveAuthConfig();
    expect(cfg.captcha.configured).toBe(false);
    expect(cfg.publicSignUpEnabled).toBe(false);
    expect(cfg.allowlistEnforced).toBe(true);
    expect(cfg.public.signUpAllowed).toBe(true);
    expect(cfg.public.captcha).toBeNull();
  });

  it('does not open production sign-up from ALLOW_SIGN_UP without Turnstile', () => {
    productionEmailEnv();
    process.env.BETTER_AUTH_ALLOW_SIGN_UP = '1';
    const cfg = resolveAuthConfig();
    expect(cfg.publicSignUpEnabled).toBe(false);
    expect(cfg.public.signUpAllowed).toBe(false);
  });

  it('opens public sign-up only when Turnstile site key and secret are both set', () => {
    productionEmailEnv();
    process.env.BETTER_AUTH_PUBLIC_SIGN_UP = '1';
    process.env.BETTER_AUTH_ALLOWED_EMAILS = 'Owner@Example.com';
    process.env.BETTER_AUTH_ADMIN_EMAILS = 'Admin@Example.com';
    process.env.PUBLIC_TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
    process.env.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA';
    const cfg = resolveAuthConfig();
    expect(cfg.captcha.configured).toBe(true);
    expect(cfg.publicSignUpEnabled).toBe(true);
    expect(cfg.allowlistEnforced).toBe(false);
    expect(cfg.public.signUpAllowed).toBe(true);
    expect(cfg.public.captcha).toEqual({
      provider: 'cloudflare-turnstile',
      siteKey: '1x00000000000000000000AA',
    });
    const published = JSON.stringify(getAuthPublicConfig());
    expect(published).toContain('1x00000000000000000000AA');
    expect(published).not.toContain('1x0000000000000000000000000000000AA');
    expect(published).not.toContain('admin@example.com');
    expect(published).not.toContain('owner@example.com');
    expect(cfg.adminEmails).toEqual(['admin@example.com']);
  });

  it('does not treat a site key or secret alone as a working captcha', () => {
    productionEmailEnv();
    process.env.BETTER_AUTH_PUBLIC_SIGN_UP = '1';
    process.env.PUBLIC_TURNSTILE_SITE_KEY = 'site-key';
    let cfg = resolveAuthConfig();
    expect(cfg.captcha.configured).toBe(false);
    expect(cfg.publicSignUpEnabled).toBe(false);

    delete process.env.PUBLIC_TURNSTILE_SITE_KEY;
    process.env.TURNSTILE_SECRET_KEY = 'secret-key';
    cfg = resolveAuthConfig();
    expect(cfg.captcha.configured).toBe(false);
    expect(cfg.publicSignUpEnabled).toBe(false);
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

  it('trusts the matching loopback host so local OAuth cookies stay on one origin', () => {
    process.env.BETTER_AUTH_URL = 'http://127.0.0.1:4321';
    delete process.env.BETTER_AUTH_TRUSTED_ORIGINS;
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_BRANCH_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    expect(resolveAuthConfig().trustedOrigins).toEqual([
      'http://127.0.0.1:4321',
      'http://localhost:4321',
    ]);
  });
});
