import { describe, expect, it } from 'vitest';
import { sanitizeNextPath } from './redirect';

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