import { describe, expect, it, vi } from 'vitest';
import {
  ContentAdapterError,
  createCmsAdapter,
  createMarkdownAdapter,
  resolveContentAdapter,
} from './index.js';

describe('@agency/content adapters and validation', () => {
  it('rejects Markdown entries missing required image alt text', async () => {
    const adapter = createMarkdownAdapter({
      async getPostsEntries() {
        return [
          {
            id: 'missing-alt.md',
            data: {
              title: 'Sample Post',
              excerpt: 'Sample excerpt text.',
              publishedAt: '2026-10-15T12:00:00.000Z',
              author: { name: 'Editorial Sample' },
              featuredImage: { src: '/sample/cover.svg', alt: '   ' },
            },
            bodyHtml: '<p>Body</p>',
          },
        ];
      },
      async getPagesEntries() {
        return [];
      },
      async getServicesEntries() {
        return [];
      },
    });

    await expect(adapter.getPosts()).rejects.toThrowError(/alt text is required/i);
  });

  it('filters drafts, filters tags, limits results, and sorts posts descending', async () => {
    const adapter = createMarkdownAdapter({
      async getPostsEntries() {
        return [
          {
            id: 'older.md',
            data: {
              title: 'Older Sample',
              excerpt: 'Older excerpt.',
              publishedAt: '2026-01-01T00:00:00.000Z',
              author: { name: 'Author A' },
              tags: ['Astro'],
              featuredImage: { src: '/sample/1.svg', alt: 'Sample graphic 1' },
              draft: false,
            },
            bodyHtml: '<p>Older</p>',
          },
          {
            id: 'draft.md',
            data: {
              title: 'Draft Sample',
              excerpt: 'Hidden draft.',
              publishedAt: '2026-11-01T00:00:00.000Z',
              author: { name: 'Author A' },
              tags: ['Astro'],
              featuredImage: { src: '/sample/2.svg', alt: 'Sample graphic 2' },
              draft: true,
            },
            bodyHtml: '<p>Draft</p>',
          },
          {
            id: 'newer.md',
            data: {
              title: 'Newer Sample',
              excerpt: 'Newer excerpt.',
              publishedAt: '2026-09-15T00:00:00.000Z',
              author: { name: 'Author B' },
              tags: ['Tokens'],
              featuredImage: { src: '/sample/3.svg', alt: 'Sample graphic 3' },
              draft: false,
            },
            bodyHtml: '<p>Newer</p>',
          },
        ];
      },
      async getPagesEntries() {
        return [];
      },
      async getServicesEntries() {
        return [];
      },
    });

    const published = await adapter.getPosts();
    expect(published.map((p) => p.slug)).toEqual(['newer', 'older']);

    const astroOnly = await adapter.getPosts({ tag: 'astro' });
    expect(astroOnly.map((p) => p.slug)).toEqual(['older']);

    const withDrafts = await adapter.getPosts({ includeDrafts: true, limit: 2 });
    expect(withDrafts.map((p) => p.slug)).toEqual(['draft', 'newer']);
  });

  it('caches CMS responses during build, sends auth bearer token, and handles HTTP/GraphQL/timeout errors', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer secret-token-test');
      return new Response(
        JSON.stringify([
          {
            id: '10',
            slug: 'sample-cms-post',
            title: 'Sample CMS Post',
            excerpt: 'CMS excerpt.',
            bodyHtml: '<p>CMS body</p>',
            publishedAt: '2026-10-01T10:00:00.000Z',
            author: { name: 'Sample Author' },
            tags: ['CMS'],
            featuredImage: { src: 'https://cms.example.com/img.png', alt: 'CMS sample image' },
            draft: false,
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const adapter = createCmsAdapter({
      url: 'https://cms.example.com/api',
      token: 'secret-token-test',
      protocol: 'rest',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const first = await adapter.getPosts();
    const second = await adapter.getPost('sample-cms-post');
    expect(first).toHaveLength(1);
    expect(second?.title).toBe('Sample CMS Post');
    // Second call hits build-time cache
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const errorAdapter = createCmsAdapter({
      url: 'https://cms.example.com/api',
      protocol: 'rest',
      fetchImpl: (async () =>
        new Response('Server Error', { status: 503, statusText: 'Unavailable' })) as typeof fetch,
    });

    await expect(errorAdapter.getPages()).rejects.toMatchObject({
      name: 'ContentAdapterError',
      code: 'HTTP_ERROR',
    });

    const timeoutAdapter = createCmsAdapter({
      url: 'https://cms.example.com/api',
      protocol: 'rest',
      timeoutMs: 100,
      fetchImpl: (async () => {
        const err = new Error('Timed out');
        err.name = 'TimeoutError';
        throw err;
      }) as typeof fetch,
    });

    await expect(timeoutAdapter.getServices()).rejects.toMatchObject({
      name: 'ContentAdapterError',
      code: 'TIMEOUT_ERROR',
    });

    const graphqlErrorAdapter = createCmsAdapter({
      url: 'https://cms.example.com/graphql',
      protocol: 'graphql',
      fetchImpl: (async () =>
        new Response(JSON.stringify({ errors: [{ message: 'Invalid query field' }] }), {
          status: 200,
        })) as typeof fetch,
    });

    await expect(graphqlErrorAdapter.getPosts()).rejects.toBeInstanceOf(ContentAdapterError);
  });

  it('rejects CMS source configuration when CMS URL is missing', () => {
    expect(() => resolveContentAdapter({ source: 'cms', cms: { url: '' } })).toThrowError(
      /CMS_URL/i,
    );
  });

  it('normalizes callable Astro 7 SVG component metadata returned by image()', async () => {
    const svgComponentStub = Object.assign(() => '<svg />', {
      src: '/_astro/hero-sample.hash.svg',
      width: 800,
      height: 500,
      format: 'svg',
    });

    const adapter = createMarkdownAdapter({
      async getPostsEntries() {
        return [
          {
            id: 'svg-post.md',
            data: {
              title: 'SVG Image Post',
              excerpt: 'Uses Astro 7 callable SVG asset metadata.',
              publishedAt: '2026-10-20T12:00:00.000Z',
              author: { name: 'Editorial Sample' },
              featuredImage: {
                src: svgComponentStub,
                alt: 'Sample SVG illustration',
              },
            },
            bodyHtml: '<p>Body</p>',
          },
        ];
      },
      async getPagesEntries() {
        return [];
      },
      async getServicesEntries() {
        return [];
      },
    });

    const posts = await adapter.getPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.featuredImage.src).toEqual({
      src: '/_astro/hero-sample.hash.svg',
      width: 800,
      height: 500,
      format: 'svg',
    });
  });
});
