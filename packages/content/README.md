# @agency/content

Shared Zod v4 content schemas, unified `ContentAdapter` interface, injected-provider Markdown adapter, and REST/GraphQL headless CMS adapters (with WordPress REST & WPGraphQL mapping support).

## Public API

- `PostSchema`, `PageSchema`, `ServiceSchema`, `MediaAssetSchema`, `SiteContentConfigSchema`
- `createMarkdownAdapter(provider)` — reads Markdown/MDX/YAML entries injected from a consumer's `src/lib/content.ts` without coupling this package to `astro:content`.
- `createCmsAdapter(options)` — native `fetch` REST and GraphQL client with `AbortSignal.timeout`, Bearer auth, build-time response caching, WordPress field mappers, and Zod schema validation.
- `resolveContentAdapter(config, markdownProvider?)` — resolves active adapter from `siteConfig.content`.
- `presentHomePage`, `presentBlogListing`, `presentPostDetail`, `presentServices` — shared presentation helpers.

## WordPress / Headless CMS Mapping

When `dialect: 'wordpress'` and `protocol: 'rest'` are configured, `createCmsAdapter` fetches `/${resource}?_embed=1&per_page=100` and maps:

- `title.rendered` -> `title` (HTML stripped)
- `excerpt.rendered` -> `excerpt` / `summary`
- `content.rendered` -> `bodyHtml`
- `_embedded['wp:featuredmedia'][0]` -> `{ src: source_url, alt: alt_text }` (non-empty `alt_text` required)
- `acf.*` -> structured fields such as `sections`, `category`, `deliverables`, and `startingTimeline`.

## Commands

```bash
pnpm --filter @agency/content build
pnpm --filter @agency/content typecheck
pnpm --filter @agency/content test
```
