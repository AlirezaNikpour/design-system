import { describe, expect, it } from 'vitest';
import {
  downloadGitHubZipball,
  GitHubApiError,
  listGitHubRepos,
  mapGitHubRepo,
  MAX_GITHUB_ARCHIVE_BYTES,
  nextGitHubPage,
} from './github';

const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]);

describe('nextGitHubPage', () => {
  it('follows only the next page on api.github.com', () => {
    expect(
      nextGitHubPage(
        '<https://api.github.com/user/repos?page=2>; rel="next", <https://api.github.com/user/repos?page=4>; rel="last"',
      ),
    ).toBe('https://api.github.com/user/repos?page=2');
    expect(nextGitHubPage('<https://evil.example/repos?page=2>; rel="next"')).toBeNull();
    expect(nextGitHubPage(null)).toBeNull();
  });
});

describe('mapGitHubRepo', () => {
  it('keeps the fields the picker shows', () => {
    expect(
      mapGitHubRepo({
        name: 'app',
        full_name: 'acme/app',
        private: true,
        description: '  Atlas  ',
        default_branch: 'main',
        updated_at: '2026-02-02T00:00:00Z',
        language: 'TypeScript',
        archived: false,
        fork: true,
        html_url: 'https://github.com/acme/app',
        owner: { login: 'acme' },
      }),
    ).toMatchObject({
      owner: 'acme',
      name: 'app',
      fullName: 'acme/app',
      private: true,
      description: 'Atlas',
      fork: true,
    });
    expect(mapGitHubRepo({ name: 'app' })).toBeNull();
  });
});

describe('listGitHubRepos', () => {
  it('pages through the authenticated repository list', async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async (input) => {
      calls += 1;
      const url = String(input);
      if (calls === 1) {
        expect(url).toContain('/user/repos');
        return new Response(
          JSON.stringify([
            {
              name: 'app',
              full_name: 'acme/app',
              private: true,
              owner: { login: 'acme' },
              updated_at: '2026-01-02T00:00:00Z',
            },
          ]),
          {
            status: 200,
            headers: {
              'x-oauth-scopes': 'read:user, user:email',
              link: '<https://api.github.com/user/repos?page=2>; rel="next"',
            },
          },
        );
      }
      return new Response(
        JSON.stringify([
          {
            name: 'web',
            full_name: 'acme/web',
            private: false,
            owner: { login: 'acme' },
            updated_at: '2026-03-02T00:00:00Z',
          },
        ]),
        { status: 200 },
      );
    };
    const listed = await listGitHubRepos('gho_test', fetchImpl);
    expect(listed.oauthScopes).toBe('read:user, user:email');
    expect(listed.repos.map((repo) => repo.fullName)).toEqual(['acme/web', 'acme/app']);
  });
});

describe('downloadGitHubZipball', () => {
  it('follows a GitHub archive redirect and does not send the token off api.github.com', async () => {
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      if (url.includes('api.github.com/repos/acme/app/zipball/main')) {
        expect(headers.get('authorization')).toBe('Bearer gho_test');
        return new Response(null, {
          status: 302,
          headers: { location: 'https://codeload.github.com/acme/app/legacy.zip/main' },
        });
      }
      expect(headers.get('authorization')).toBeNull();
      return new Response(ZIP, { status: 200 });
    };
    const bytes = await downloadGitHubZipball('gho_test', 'acme', 'app', 'main', fetchImpl);
    expect(bytes[0]).toBe(0x50);
  });

  it('refuses a redirect away from GitHub', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(null, {
        status: 302,
        headers: { location: 'https://evil.example/archive.zip' },
      });
    await expect(
      downloadGitHubZipball('gho_test', 'acme', 'app', null, fetchImpl),
    ).rejects.toBeInstanceOf(GitHubApiError);
  });

  it('stops when the archive is larger than the cap', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(ZIP, {
        status: 200,
        headers: { 'content-length': String(MAX_GITHUB_ARCHIVE_BYTES + 1) },
      });
    await expect(
      downloadGitHubZipball('gho_test', 'acme', 'app', 'main', fetchImpl),
    ).rejects.toMatchObject({
      code: 'too_large',
    });
  });
});
