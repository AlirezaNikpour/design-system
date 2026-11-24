# Guide A: Starting a New Client Project in 10 Minutes

Follow this workflow to spin up a new static client website from `project-starter` powered by `@agency/tokens`, `@agency/components`, and `@agency/content`.

## 1. Clone and Configure Package Registry Access (2 min)

Clone `project-starter` as a standalone repository for the client project:

```bash
git clone <project-starter-repo-url> client-acme-site
cd client-acme-site
```

Ensure GitHub Packages authentication is available in your environment (`NODE_AUTH_TOKEN` with `read:packages` scope). `project-starter/.npmrc` already pins the `@agency` scope to `https://npm.pkg.github.com`:

```ini
@agency:registry=https://npm.pkg.github.com
strict-peer-dependencies=false
```

> **Local Monorepo Testing (Before Publishing)**: From `design-system/`, run `pnpm verify:consumer` to pack local `@agency/*` tarballs, serve them over an ephemeral local registry, install cleanly into `project-starter`, and run full typecheck/lint/build/a11y verification.

Install dependencies:

```bash
pnpm install
```

## 2. Configure Brand Identity & SEO (`site.config.ts`) (3 min)

Open `site.config.ts` and customize:

- `siteName`, `tagline`, `siteUrl`, `organization` (`name`, `email`, `url`)
- `defaultTheme`: choose `'default'`, `'dark'`, `'client-x'`, or `'client-y'` (or add custom CSS custom property overrides in `src/styles/global.css`)
- `seo`: `defaultTitle`, `titleTemplate`, `defaultDescription`, `defaultOgImage`
- `navigation`: top-level navigation items rendered by `src/layouts/BaseLayout.astro`

Update `.env` (copied from `.env.example`) with `SITE_URL=https://client-acme.example.com`.

## 3. Swap Sample Brand Assets and Content (3 min)

1. Replace the sample SVGs in `src/assets/` and `public/og-default.svg` with client photography/illustrations.
2. Edit Markdown/MDX/YAML entries in:
   - `src/content/pages/home.md` & `src/content/pages/about.md`
   - `src/content/services/*.yaml`
   - `src/content/posts/*.{md,mdx}`
3. Every image field is validated by Astro's `image()` helper plus mandatory non-empty `alt` text (`src/schemas/index.ts`).

## 4. Verify & Deploy (2 min)

Run the full verification pipeline:

```bash
pnpm check    # Runs astro sync && astro check, eslint ., and astro build
```

Deploy `dist/` to Cloudflare Pages, Vercel, or any static CDN.
