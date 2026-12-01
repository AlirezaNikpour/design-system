import { afterEach, describe, expect, it } from 'vitest';
import { getAuthPublicConfig, resolveAuthConfig } from './config';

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

  it('does not allow public sign-up in production without explicit flag', () => {
    process.env.NODE_ENV = 'production';
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32);
    process.env.BETTER_AUTH_EMAIL_PASSWORD = '1';
    delete process.env.BETTER_AUTH_ALLOW_SIGN_UP;
    const cfg = resolveAuthConfig();
    expect(cfg.public.signUpAllowed).toBe(false);
  });
});