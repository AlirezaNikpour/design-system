# Guide C: Switching a Starter Site from Markdown to a Headless CMS

Because all application pages and layouts in `project-starter` read exclusively through `src/lib/content.ts` (enforced via ESLint `no-restricted-imports`), migrating from local Markdown/MDX/YAML to a headless CMS requires **zero changes to pages, components, or styles**.

## 1. Understand the Content Boundary

- `src/content.config.ts` registers local collections (`posts`, `pages`, `services`) for Markdown mode.
- `src/lib/content.ts` is the **only** application file permitted to import `astro:content`. It constructs an injected `MarkdownCollectionProvider` and passes it to `resolveContentAdapter(siteConfig.content, astroMarkdownProvider)` from `@agency/content`.
- Pages (`src/pages/index.astro`, `src/pages/about/index.astro`, `src/pages/blog/*.astro`) only call helpers exported from `src/lib/content.ts`.

## 2. Configure CMS Environment Variables

Set these variables in `.env` (or your CI/CD build environment):

```ini
CONTENT_SOURCE=cms
CMS_URL=https://cms.example.com/wp-json/wp/v2
CMS_PROTOCOL=rest            # 'rest' or 'graphql'
CMS_DIALECT=wordpress        # 'generic' or 'wordpress'
CMS_TOKEN=your-read-only-token
CMS_TIMEOUT_MS=8000
```

## 3. Supported Endpoints & Field Mapping

### Generic REST (`CMS_PROTOCOL=rest`, `CMS_DIALECT=generic`)

- `GET {CMS_URL}/posts` -> JSON array matching `PostSchema`
- `GET {CMS_URL}/pages` -> JSON array matching `PageSchema`
- `GET {CMS_URL}/services` -> JSON array matching `ServiceSchema`

### WordPress REST (`CMS_PROTOCOL=rest`, `CMS_DIALECT=wordpress`)

Fetches `/{resource}?_embed=1&per_page=100` (where resources are `posts`, `pages`, `services`) and maps:

- `title.rendered` -> `title` (HTML stripped)
- `excerpt.rendered` -> `excerpt` / `summary`
- `content.rendered` -> `bodyHtml`
- `_embedded['wp:featuredmedia'][0]` -> `{ src: source_url, alt: alt_text }`
- `acf.sections`, `acf.category`, `acf.deliverables`, `acf.startingTimeline` -> structured page/service blocks

### GraphQL / WPGraphQL (`CMS_PROTOCOL=graphql`)

Sends GraphQL queries (`posts`, `pages`, `services`) with Bearer authorization when `CMS_TOKEN` is set, maps WordPress GraphQL nodes when `CMS_DIALECT=wordpress`, caches build-time requests, and validates every record through Zod v4 (`PostSchema`, `PageSchema`, `ServiceSchema`). Missing required fields (such as blank image `alt` text) fail loudly at build time with typed `ContentAdapterError` errors.

## 4. Rebuild & Verify Parity

```bash
pnpm check
```

All existing pages (`/`, `/about`, `/blog`, `/blog/[slug]`) consume identical `HomePageViewModel`, `PostCardViewModel`, `PostDetailViewModel`, and `ServiceCardViewModel` contracts from `@agency/content`.
