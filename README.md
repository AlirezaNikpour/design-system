# Agency Design System Monorepo

Production frontend design system, accessible Astro 7 component library, content adapter SDK, interactive reference site, and automated CI quality platform.

## Packages and Apps

- `packages/tokens` (`@agency/tokens`): Canonical TypeScript primitive & semantic tokens, 4 themes (`default`, `dark`, `client-x`, `client-y`), generated CSS stylesheets, and JSON token catalog.
- `packages/content` (`@agency/content`): Zod v4 schemas (`PostSchema`, `PageSchema`, `ServiceSchema`, `MediaAssetSchema`), injected-provider Markdown adapter, REST/GraphQL headless CMS adapter (including WordPress REST & WPGraphQL mapping), and shared view-model presenters.
- `packages/components` (`@agency/components`): Layered Astro components across `ui/` (`Button`, `Card`), `blocks/` (`MediaCard`), and `sections/` (`Hero`, `FAQ`, `CtaBanner`) using CSS Modules and semantic tokens.
- `packages/atlas` (`@agency/atlas`): Framework-aware project analyzer. Turns any file list into a manifest of roles, import edges, request flow, stack detection, hotspots and plain-language explanations. Runs in Node (`pnpm atlas:scan`) and in a browser Web Worker.
- `apps/reference` (`@agency/reference`): Static-first Astro documentation site with a dark cinematic interface, command-palette search, token explorer, theme/viewport switchers, AST-extracted TypeScript props docs, interactive CodeMirror 6 + CSP-sandboxed `<iframe>` playground, accessibility audit summaries, and the `/structure` Atlas: drop any project folder or ZIP to explore it as a 3D map.

## Architectural Rules

1. **Token discipline**: Components and pages consume semantic CSS tokens (`var(--color-primary)`, `var(--space-4)`, etc.) exclusively. Stylelint rejects hardcoded colors, spacing, radii, shadows, fonts, z-index values, durations, and `--primitive-*` leaks.
2. **Component layers**: `ui` -> tokens only; `blocks` -> `ui` + tokens; `sections` -> `blocks` + `ui` + tokens. Enforced via `dependency-cruiser` and `scripts/check-boundaries.mjs`.
3. **Content boundary**: Shared packages never import `astro:content`. Consumers isolate all `astro:content` reads inside `src/lib/content.ts`.
4. **Honest interactive previews**: Build-time rendering generates real Astro HTML fixtures via `astro/container`; CodeMirror 6 playground edits execute inside `<iframe sandbox="allow-scripts">` (omitting `allow-same-origin`) with a strict Content Security Policy.
5. **Atlas stays local and lazy**: `/structure` reads dropped projects entirely in the browser (Web Workers + IndexedDB cache; nothing is uploaded). Three.js and the 3D scenes load only on that route, with an accessible tree list and a 2D fallback when WebGL is unavailable. Optional AI explanations are bring-your-own-key, session-scoped by default, and always show a consent preview of the exact payload. See [Guide D](./docs/guide-d-atlas.md).

## Common Commands

```bash
pnpm install                 # Install workspace dependencies
pnpm dev                     # Start reference documentation site dev server
pnpm build                   # Build packages, generate AST/structure/fixtures, build reference site
pnpm lint                    # Run ESLint, Stylelint semantic-token checks, and Prettier check
pnpm typecheck               # Run TypeScript + astro check across workspace packages
pnpm check:boundaries        # Verify dependency-cruiser + Astro layer boundary rules
pnpm test                    # Run Vitest unit, token contrast, Astro Container, generator, and parity suites
pnpm test:e2e                # Run Playwright axe-core WCAG AA, keyboard Tab order, reference, Atlas ingest, and visual tests
pnpm test:visual:update      # Refresh committed visual regression baselines across 390px, 768px, 1440px
pnpm test:lighthouse         # Run Lighthouse audit (>= 95 gate across all 4 categories; /structure performance >= 90)
pnpm atlas:scan <folder>     # Analyze any local project with @agency/atlas and print its stack, flow, routes and hotspots
pnpm validate:packages       # Pack @agency/* tarballs and check contents for zero test/story leaks
pnpm verify:consumer         # Pack tarballs, serve via ephemeral npm registry, install & build ../project-starter
pnpm new:component Name --type ui|blocks|sections  # Scaffold a new component + story + test + barrel export
```

## Guides

- [Guide A: Starting a New Client Project in 10 Minutes](./docs/guide-a-new-project.md)
- [Guide B: Adding a New Component to the Design System](./docs/guide-b-add-component.md)
- [Guide C: Switching a Starter Site from Markdown to a Headless CMS](./docs/guide-c-content-sources.md)
- [Guide D: Understanding a Project with Atlas](./docs/guide-d-atlas.md)

## Release & Deployment Configuration

- **GitHub Packages (`@agency/*`)**: Uses Changesets (`.changeset/config.json`) via `.github/workflows/release.yml`. Publishing requires `GITHUB_TOKEN` (with `packages: write`) and consumer installs authenticate against `https://npm.pkg.github.com` via `NODE_AUTH_TOKEN`.
- **Cloudflare Pages**: `.github/workflows/pr.yml` deploys PR previews and `.github/workflows/release.yml` deploys production `apps/reference/dist` when `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets are configured. Live deploys and registry publishes remain gated on those external credentials.
