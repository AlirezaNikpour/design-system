import { describe, expect, it } from 'vitest';
import { isEmailAllowed, parseAllowedEmails } from './allowlist';

describe('parseAllowedEmails', () => {
  it('returns an empty list when unset', () => {
    expect(parseAllowedEmails(undefined)).toEqual([]);
    expect(parseAllowedEmails('')).toEqual([]);
    expect(parseAllowedEmails('  ,  ')).toEqual([]);
  });

  it('splits, trims, lowercases, and dedupes', () => {
    expect(parseAllowedEmails('  Ali@Example.com, ali@example.com, @agency.io ')).toEqual([
      'ali@example.com',
      '@agency.io',
    ]);
  });
});

describe('isEmailAllowed', () => {
  it('allows any email when no allowlist is configured', () => {
    expect(isEmailAllowed('anyone@example.com', [])).toBe(true);
    expect(isEmailAllowed(undefined, [])).toBe(true);
  });

  it('matches exact emails case-insensitively', () => {
    const allowed = parseAllowedEmails('Owner@Example.com');
    expect(isEmailAllowed('owner@example.com', allowed)).toBe(true);
    expect(isEmailAllowed(' Owner@Example.com ', allowed)).toBe(true);
    expect(isEmailAllowed('other@example.com', allowed)).toBe(false);
    expect(isEmailAllowed(undefined, allowed)).toBe(false);
  });

  it('matches domain entries', () => {
    const allowed = parseAllowedEmails('@agency.io, internal.dev');
    expect(isEmailAllowed('dev@agency.io', allowed)).toBe(true);
    expect(isEmailAllowed('a@internal.dev', allowed)).toBe(true);
    expect(isEmailAllowed('dev@elsewhere.io', allowed)).toBe(false);
  });
});
