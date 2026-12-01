import { describe, expect, it } from 'vitest';
import { parseAllowedEmails } from './allowlist';
import {
  effectiveRole,
  isAdminEmail,
  isAtlasAdmin,
  parseUserRole,
  resolveUserRole,
  shouldPromoteStoredRole,
} from './roles';

describe('isAdminEmail', () => {
  it('returns false when the admin list is empty', () => {
    expect(isAdminEmail('owner@example.com', [])).toBe(false);
    expect(isAdminEmail(undefined, [])).toBe(false);
  });

  it('matches exact emails and domain entries case-insensitively', () => {
    const admins = parseAllowedEmails('Owner@Example.com, @agency.io');
    expect(isAdminEmail('owner@example.com', admins)).toBe(true);
    expect(isAdminEmail('  OWNER@example.com  ', admins)).toBe(true);
    expect(isAdminEmail('dev@agency.io', admins)).toBe(true);
    expect(isAdminEmail('other@example.com', admins)).toBe(false);
    expect(isAdminEmail(undefined, admins)).toBe(false);
  });
});

describe('resolveUserRole', () => {
  it('assigns admin only to listed emails', () => {
    const admins = parseAllowedEmails('admin@example.com');
    expect(resolveUserRole('admin@example.com', admins)).toBe('admin');
    expect(resolveUserRole('user@example.com', admins)).toBe('user');
    expect(resolveUserRole('admin@example.com', [])).toBe('user');
  });
});

describe('parseUserRole', () => {
  it('defaults unknown values to user', () => {
    expect(parseUserRole('admin')).toBe('admin');
    expect(parseUserRole('user')).toBe('user');
    expect(parseUserRole('superadmin')).toBe('user');
    expect(parseUserRole(undefined)).toBe('user');
    expect(parseUserRole(null)).toBe('user');
  });
});

describe('effectiveRole and isAtlasAdmin', () => {
  const admins = parseAllowedEmails('AlirezaNikpourStan@gmail.com');

  it('treats listed emails as admin even when the stored role is null or user', () => {
    expect(effectiveRole({ email: 'alirezanikpourstan@gmail.com', role: null }, admins)).toBe(
      'admin',
    );
    expect(effectiveRole({ email: '  ALIREZANIKPOURSTAN@GMAIL.COM ', role: 'user' }, admins)).toBe(
      'admin',
    );
    expect(isAtlasAdmin({ email: 'alirezanikpourstan@gmail.com', role: null }, admins)).toBe(true);
  });

  it('keeps a stored admin role and does not promote unrelated users', () => {
    expect(effectiveRole({ email: 'other@example.com', role: 'admin' }, admins)).toBe('admin');
    expect(effectiveRole({ email: 'other@example.com', role: null }, admins)).toBe('user');
    expect(isAtlasAdmin({ email: 'other@example.com', role: 'user' }, admins)).toBe(false);
  });
});

describe('shouldPromoteStoredRole', () => {
  const admins = parseAllowedEmails('admin@example.com');

  it('is true only when the env list says admin but the stored role does not', () => {
    expect(shouldPromoteStoredRole({ email: 'admin@example.com', role: null }, admins)).toBe(true);
    expect(shouldPromoteStoredRole({ email: 'admin@example.com', role: 'user' }, admins)).toBe(true);
    expect(shouldPromoteStoredRole({ email: 'admin@example.com', role: 'admin' }, admins)).toBe(
      false,
    );
    expect(shouldPromoteStoredRole({ email: 'other@example.com', role: 'user' }, admins)).toBe(
      false,
    );
  });
});