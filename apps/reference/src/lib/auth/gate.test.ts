import { describe, expect, it } from 'vitest';
import { decideAdminPageAccess, decideAtlasAccess } from './gate';

describe('decideAtlasAccess', () => {
  it('sends anonymous visitors on / to sign-in', () => {
    expect(
      decideAtlasAccess({ authOperational: true, hasSession: false, pathname: '/' }),
    ).toEqual({ status: 'redirect', location: '/sign-in?next=%2F' });
  });

  it('lets a signed-in user open Atlas', () => {
    expect(decideAtlasAccess({ authOperational: true, hasSession: true, pathname: '/' })).toEqual({
      status: 'ok',
    });
  });

  it('does not gate the guide', () => {
    expect(
      decideAtlasAccess({ authOperational: true, hasSession: false, pathname: '/guide' }),
    ).toEqual({ status: 'ok' });
  });
});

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
