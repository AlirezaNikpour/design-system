import { describe, expect, it } from 'vitest';
import { decideAdminPageAccess } from './gate';

describe('decideAdminPageAccess', () => {
  it('redirects logged-out visitors to sign-in with a safe next path', () => {
    expect(
      decideAdminPageAccess({ authOperational: true, hasSession: false, role: undefined }),
    ).toEqual({ status: 'redirect', location: '/sign-in?next=%2Fadmin' });
  });

  it('redirects when auth is not configured', () => {
    expect(
      decideAdminPageAccess({ authOperational: false, hasSession: true, role: 'admin' }),
    ).toEqual({ status: 'redirect', location: '/sign-in?next=%2Fadmin' });
  });

  it('forbids a signed-in plain user', () => {
    expect(
      decideAdminPageAccess({ authOperational: true, hasSession: true, role: 'user' }),
    ).toEqual({ status: 'forbidden' });
  });

  it('allows a signed-in admin', () => {
    expect(
      decideAdminPageAccess({ authOperational: true, hasSession: true, role: 'admin' }),
    ).toEqual({ status: 'ok' });
  });
});
