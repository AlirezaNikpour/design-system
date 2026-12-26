import { describe, expect, it } from 'vitest';
import { canonicalAuthRedirect, sanitizeNextPath } from './redirect';

describe('sanitizeNextPath', () => {
  it('keeps safe relative paths', () => {
    expect(sanitizeNextPath('/guide')).toBe('/guide');
    expect(sanitizeNextPath('/?demo')).toBe('/?demo');
    expect(sanitizeNextPath('/#path=foo')).toBe('/#path=foo');
  });

  it('rejects open redirects', () => {
    expect(sanitizeNextPath('https://evil.test')).toBe('/');
    expect(sanitizeNextPath('//evil.test')).toBe('/');
    expect(sanitizeNextPath('/\\evil')).toBe('/');
    expect(sanitizeNextPath(null)).toBe('/');
  });
});

describe('canonicalAuthRedirect', () => {
  const canonical = 'https://atlas-alirezanikpours-projects.vercel.app';
  const trusted = [
    canonical,
    'https://design-system-reference-tau.vercel.app',
  ];

  it('sends a trusted alias host to the canonical auth origin', () => {
    expect(
      canonicalAuthRedirect({
        requestUrl: 'https://design-system-reference-tau.vercel.app/sign-in?next=%2F',
        method: 'GET',
        canonicalBaseUrl: canonical,
        trustedOrigins: trusted,
      }),
    ).toBe('https://atlas-alirezanikpours-projects.vercel.app/sign-in?next=%2F');
  });

  it('leaves the canonical host and untrusted hosts alone', () => {
    expect(
      canonicalAuthRedirect({
        requestUrl: `${canonical}/`,
        method: 'GET',
        canonicalBaseUrl: canonical,
        trustedOrigins: trusted,
      }),
    ).toBeNull();
    expect(
      canonicalAuthRedirect({
        requestUrl: 'https://evil.test/sign-in',
        method: 'GET',
        canonicalBaseUrl: canonical,
        trustedOrigins: trusted,
      }),
    ).toBeNull();
  });

  it('does not rewrite POST requests', () => {
    expect(
      canonicalAuthRedirect({
        requestUrl: 'https://design-system-reference-tau.vercel.app/api/auth/sign-in/social',
        method: 'POST',
        canonicalBaseUrl: canonical,
        trustedOrigins: trusted,
      }),
    ).toBeNull();
  });
});