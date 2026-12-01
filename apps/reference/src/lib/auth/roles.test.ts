import { describe, expect, it } from 'vitest';
import { parseAllowedEmails } from './allowlist';
import { isAdminEmail, parseUserRole, resolveUserRole } from './roles';

describe('isAdminEmail', () => {
  it('returns false when the admin list is empty', () => {
    expect(isAdminEmail('owner@example.com', [])).toBe(false);
    expect(isAdminEmail(undefined, [])).toBe(false);
  });

  it('matches exact emails and domain entries', () => {
    const admins = parseAllowedEmails('Owner@Example.com, @agency.io');
    expect(isAdminEmail('owner@example.com', admins)).toBe(true);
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
  });
});
