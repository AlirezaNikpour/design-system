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

  it('allows a listed admin email even when the stored role is null', () => {
    expect(
      decideAdminPageAccess({
        authOperational: true,
        hasSession: true,
        role: null,
        email: '  ALIREZANIKPOURSTAN@GMAIL.COM ',
        adminEmails: ['alirezanikpourstan@gmail.com'],
      }),
    ).toEqual({ status: 'ok' });
  });

  it('forbids a signed-in user whose email is not on the admin list', () => {
    expect(
      decideAdminPageAccess({
        authOperational: true,
        hasSession: true,
        role: null,
        email: 'other@example.com',
        adminEmails: ['alirezanikpourstan@gmail.com'],
      }),
    ).toEqual({ status: 'forbidden' });
  });
});
