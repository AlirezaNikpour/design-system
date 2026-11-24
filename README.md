# Agency Design System Monorepo

Production frontend design system, accessible Astro 7 component library, content adapter SDK, interactive reference site, and automated CI quality platform.

## Packages and Apps

- `packages/tokens` (`@agency/tokens`): Canonical TypeScript primitive & semantic tokens, 4 themes (`default`, `dark`, `client-x`, `client-y`), generated CSS stylesheets, and JSON token catalog.
- `packages/content` (`@agency/content`): Zod v4 schemas (`PostSchema`, `PageSchema`, `ServiceSchema`, `MediaAssetSchema`), injected-provider Markdown adapter, REST/GraphQL headless CMS adapter (including WordPress REST & WPGraphQL mapping), and shared view-model presenters.
- `packages/components` (`@agency/components`): Layered Astro components across `ui/` (`Button`, `Card`), `blocks/` (`MediaCard`), and `sections/` (`Hero`, `FAQ`, `CtaBanner`) using CSS Modules and semantic tokens.
- `apps/reference` (`@agency/reference`): Static-first Astro documentation site with live search, token explorer, theme/viewport switchers, AST-extracted TypeScript props docs, interactive CodeMirror 6 + CSP-sandboxed `<iframe>` playground, accessibility audit summaries, and `/structure` Tree + 2D Dependency Graph explorer.

## Architectural Rules

1. **Token discipline**: Components and pages consume semantic CSS tokens (`var(--color-primary)`, `var(--space-4)`, etc.) exclusively. Stylelint rejects hardcoded colors, spacing, radii, shadows, fonts, z-index values, durations, and `--primitive-*` leaks.
2. **Component layers**: `ui` -> tokens only; `blocks` -> `ui` + tokens; `sections` -> `blocks` + `ui` + tokens. Enforced via `dependency-cruiser` and `scripts/check-boundaries.mjs`.
3. **Content boundary**: Shared packages never import `astro:content`. Consumers isolate all `astro:content` reads inside `src/lib/content.ts`.
4. **Honest interactive previews**: Build-time rendering generates real Astro HTML fixtures via `astro/container`; CodeMirror 6 playground edits execute inside `<iframe sandbox="allow-scripts">` (omitting `allow-same-origin`) with a strict Content Security Policy.
5. **Scope note on `/structure`**: The `/structure` explorer delivers a searchable collapsible Tree View and interactive 2D SVG Dependency Graph synced via `#path=...` URL hashes. A WebGL/3D graph view was intentionally deferred to keep static JS bundles lightweight and maintain Lighthouse Performance scores above 95 (`97–100` verified).

## Common Commands

```bash
pnpm install                 # Install workspace dependencies
pnpm dev                     # Start reference documentation site dev server
pnpm build                   # Build packages, generate AST/structure/fixtures, build reference site
pnpm lint                    # Run ESLint, Stylelint semantic-token checks, and Prettier check
pnpm typecheck               # Run TypeScript + astro check across workspace packages
pnpm check:boundaries        # Verify dependency-cruiser + Astro layer boundary rules
pnpm test                    # Run Vitest unit, token contrast, Astro Container, generator, and parity suites
pnpm test:e2e                # Run Playwright axe-core WCAG AA, keyboard Tab order, reference, structure, and visual tests
pnpm test:visual:update      # Refresh committed visual regression baselines across 390px, 768px, 1440px
pnpm test:lighthouse         # Run Lighthouse audit (>= 95 gate across all 4 categories)
pnpm validate:packages       # Pack @agency/* tarballs and check contents for zero test/story leaks
pnpm verify:consumer         # Pack tarballs, serve via ephemeral npm registry, install & build ../project-starter
pnpm new:component Name --type ui|blocks|sections  # Scaffold a new component + story + test + barrel export
```

## Guides

- [Guide A: Starting a New Client Project in 10 Minutes](./docs/guide-a-new-project.md)
- [Guide B: Adding a New Component to the Design System](./docs/guide-b-add-component.md)
- [Guide C: Switching a Starter Site from Markdown to a Headless CMS](./docs/guide-c-content-sources.md)

## Release & Deployment Configuration

- **GitHub Packages (`@agency/*`)**: Uses Changesets (`.changeset/config.json`) via `.github/workflows/release.yml`. Publishing requires `GITHUB_TOKEN` (with `packages: write`) and consumer installs authenticate against `https://npm.pkg.github.com` via `NODE_AUTH_TOKEN`.
- **Cloudflare Pages**: `.github/workflows/pr.yml` deploys PR previews and `.github/workflows/release.yml` deploys production `apps/reference/dist` when `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets are configured. Live deploys and registry publishes remain gated on those external credentials.
