import { describe, expect, it } from 'vitest';
import {
  createCmsAdapter,
  createMarkdownAdapter,
  presentBlogListing,
  presentHomePage,
  presentPostDetail,
  presentServices,
  type WordPressRestPage,
  type WordPressRestPost,
  type WordPressRestService,
} from './index.js';

/**
 * Mandatory architectural test:
 * Runs identical page-level presentation logic against:
 * 1. `markdownAdapter` backed by local Markdown/YAML-like collection entries.
 * 2. `cmsAdapter` backed by mocked WordPress REST API payloads.
 * 3. `cmsAdapter` backed by mocked GraphQL API payloads.
 * Asserts identical output with zero page/component/layout differences.
 */
describe('Adapter parity across Markdown, WordPress REST, and GraphQL CMS', () => {
  const markdownAdapter = createMarkdownAdapter({
    async getPostsEntries() {
      return [
        {
          id: 'migrating-from-elementor.md',
          data: {
            title: 'Migrating from Elementor to Static Astro',
            excerpt: 'A sample architecture walkthrough for agency builds.',
            publishedAt: '2026-10-10T09:00:00.000Z',
            author: { name: 'Agency Sample Author', role: 'Frontend Architect' },
            tags: ['Astro', 'Architecture'],
            featuredImage: {
              src: '/sample-assets/post-architecture.svg',
              alt: 'Diagram illustrating Astro static islands and token layers',
            },
            draft: false,
          },
          bodyHtml: '<p>Sample article body demonstrating adapter parity.</p>',
        },
        {
          id: 'token-themes-in-practice.md',
          data: {
            title: 'Token Themes in Practice',
            excerpt: 'How semantic tokens isolate client visual identity.',
            publishedAt: '2026-10-02T09:00:00.000Z',
            author: { name: 'Agency Sample Author', role: 'Design Systems Lead' },
            tags: ['Tokens'],
            featuredImage: {
              src: '/sample-assets/post-tokens.svg',
              alt: 'Color swatches demonstrating semantic CSS token overrides',
            },
            draft: false,
          },
          bodyHtml: '<p>Sample article body covering semantic CSS themes.</p>',
        },
      ];
    },
    async getPagesEntries() {
      return [
        {
          id: 'home.md',
          data: {
            title: 'Sample Agency Home',
            summary: 'Reusable client websites powered by a shared design system.',
            sections: [
              {
                type: 'hero',
                eyebrow: 'Sample Agency Platform',
                heading: 'Fast client sites without duplicated component code.',
                body: 'Built on Astro static rendering and semantic tokens.',
                ctaLabel: 'Explore Services',
                ctaHref: '#services',
              },
            ],
          },
          bodyHtml: '<p>Home page sample narrative.</p>',
        },
      ];
    },
    async getServicesEntries() {
      return [
        {
          id: 'design-system-migration.yaml',
          data: {
            title: 'Design System Migration',
            summary: 'Standardize client UI libraries into semantic tokens and Astro components.',
            category: 'Engineering',
            deliverables: ['Token architecture', 'Component library', 'Accessibility CI'],
            startingTimeline: '4 weeks',
            featuredImage: {
              src: '/sample-assets/service-system.svg',
              alt: 'Modular design system blocks arranged in three layers',
            },
            order: 1,
          },
          bodyHtml: '',
        },
      ];
    },
  });

  const wpPosts: WordPressRestPost[] = [
    {
      id: 'migrating-from-elementor.md',
      slug: 'migrating-from-elementor',
      date_gmt: '2026-10-10T09:00:00.000Z',
      title: { rendered: 'Migrating from Elementor to Static Astro' },
      excerpt: { rendered: '<p>A sample architecture walkthrough for agency builds.</p>' },
      content: { rendered: '<p>Sample article body demonstrating adapter parity.</p>' },
      status: 'publish',
      _embedded: {
        author: [{ name: 'Agency Sample Author', description: 'Frontend Architect' }],
        'wp:featuredmedia': [
          {
            source_url: '/sample-assets/post-architecture.svg',
            alt_text: 'Diagram illustrating Astro static islands and token layers',
          },
        ],
        'wp:term': [
          [
            { name: 'Astro', taxonomy: 'post_tag' },
            { name: 'Architecture', taxonomy: 'post_tag' },
          ],
        ],
      },
    },
    {
      id: 'token-themes-in-practice.md',
      slug: 'token-themes-in-practice',
      date_gmt: '2026-10-02T09:00:00.000Z',
      title: { rendered: 'Token Themes in Practice' },
      excerpt: { rendered: '<p>How semantic tokens isolate client visual identity.</p>' },
      content: { rendered: '<p>Sample article body covering semantic CSS themes.</p>' },
      status: 'publish',
      _embedded: {
        author: [{ name: 'Agency Sample Author', description: 'Design Systems Lead' }],
        'wp:featuredmedia': [
          {
            source_url: '/sample-assets/post-tokens.svg',
            alt_text: 'Color swatches demonstrating semantic CSS token overrides',
          },
        ],
        'wp:term': [[{ name: 'Tokens', taxonomy: 'post_tag' }]],
      },
    },
  ];

  const wpPages: WordPressRestPage[] = [
    {
      id: 'home.md',
      slug: 'home',
      title: { rendered: 'Sample Agency Home' },
      excerpt: { rendered: '<p>Reusable client websites powered by a shared design system.</p>' },
      content: { rendered: '<p>Home page sample narrative.</p>' },
      acf: {
        sections: [
          {
            type: 'hero',
            eyebrow: 'Sample Agency Platform',
            heading: 'Fast client sites without duplicated component code.',
            body: 'Built on Astro static rendering and semantic tokens.',
            ctaLabel: 'Explore Services',
            ctaHref: '#services',
          },
        ],
      },
    },
  ];

  const wpServices: WordPressRestService[] = [
    {
      id: 'design-system-migration.yaml',
      slug: 'design-system-migration',
      menu_order: 1,
      title: { rendered: 'Design System Migration' },
      excerpt: {
        rendered:
          '<p>Standardize client UI libraries into semantic tokens and Astro components.</p>',
      },
      acf: {
        category: 'Engineering',
        deliverables: ['Token architecture', 'Component library', 'Accessibility CI'],
        startingTimeline: '4 weeks',
      },
      _embedded: {
        'wp:featuredmedia': [
          {
            source_url: '/sample-assets/service-system.svg',
            alt_text: 'Modular design system blocks arranged in three layers',
          },
        ],
      },
    },
  ];

  const wpRestAdapter = createCmsAdapter({
    url: 'https://cms.example.com/wp-json/wp/v2',
    protocol: 'rest',
    dialect: 'wordpress',
    fetchImpl: (async (url: RequestInfo | URL) => {
      const target = String(url);
      if (target.includes('/posts')) return new Response(JSON.stringify(wpPosts), { status: 200 });
      if (target.includes('/pages')) return new Response(JSON.stringify(wpPages), { status: 200 });
      if (target.includes('/services')) {
        return new Response(JSON.stringify(wpServices), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    }) as typeof fetch,
  });

  const graphqlAdapter = createCmsAdapter({
    url: 'https://cms.example.com/graphql',
    protocol: 'graphql',
    dialect: 'generic',
    fetchImpl: (async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { query?: string };
      const q = body.query ?? '';
      if (q.includes('AgencyContentPosts')) {
        return new Response(
          JSON.stringify({
            data: {
              posts: await markdownAdapter.getPosts({ includeDrafts: true }),
            },
          }),
          { status: 200 },
        );
      }
      if (q.includes('AgencyContentPages')) {
        return new Response(
          JSON.stringify({
            data: {
              pages: await markdownAdapter.getPages(),
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            services: await markdownAdapter.getServices(),
          },
        }),
        { status: 200 },
      );
    }) as typeof fetch,
  });

  it('produces identical Home, Blog listing, Blog detail, and Services presentation output across all adapters', async () => {
    const [mdHome, wpHome, gqlHome] = await Promise.all([
      presentHomePage(markdownAdapter),
      presentHomePage(wpRestAdapter),
      presentHomePage(graphqlAdapter),
    ]);

    expect(wpHome).toEqual(mdHome);
    expect(gqlHome).toEqual(mdHome);

    const [mdList, wpList, gqlList] = await Promise.all([
      markdownAdapter.getPosts().then(presentBlogListing),
      wpRestAdapter.getPosts().then(presentBlogListing),
      graphqlAdapter.getPosts().then(presentBlogListing),
    ]);

    expect(wpList).toEqual(mdList);
    expect(gqlList).toEqual(mdList);

    const [mdDetail, wpDetail, gqlDetail] = await Promise.all([
      markdownAdapter
        .getPost('migrating-from-elementor')
        .then((p) => (p ? presentPostDetail(p) : null)),
      wpRestAdapter
        .getPost('migrating-from-elementor')
        .then((p) => (p ? presentPostDetail(p) : null)),
      graphqlAdapter
        .getPost('migrating-from-elementor')
        .then((p) => (p ? presentPostDetail(p) : null)),
    ]);

    expect(mdDetail).not.toBeNull();
    expect(wpDetail).toEqual(mdDetail);
    expect(gqlDetail).toEqual(mdDetail);

    const [mdServices, wpServicesVm, gqlServicesVm] = await Promise.all([
      markdownAdapter.getServices().then(presentServices),
      wpRestAdapter.getServices().then(presentServices),
      graphqlAdapter.getServices().then(presentServices),
    ]);

    expect(wpServicesVm).toEqual(mdServices);
    expect(gqlServicesVm).toEqual(mdServices);
  });
});
