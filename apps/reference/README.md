# `@agency/reference` — Design System Reference & Project Atlas

Static Astro 7 documentation website (`output: 'static'`) for browsing components, design tokens, interactive previews, accessibility audit data, and any project's architecture through Atlas.

## Build-Time Generators (`pnpm generate:data`)

1. `scripts/generate-props-ast.mjs` — Parses every component `.astro` / `Props` type with `ts-morph` to emit structured prop names, types, defaults, required flags, and JSDoc descriptions into `src/generated/props-ast.json`.
2. `scripts/render-story-fixtures.mjs` — Pre-renders every `.story.ts` default and variant using `astro/container` so previews reflect authentic build-time Astro HTML output.
3. `../../scripts/build-structure.mjs` — Scans the monorepo (`packages/`, `apps/`, `scripts/`, `tooling/`) with `@agency/atlas`, emitting `src/generated/structure.json` for the homepage constellation and the Atlas demo manifest (with sources) under `public/atlas/`.

## Interactive Islands Strategy

Documentation routes ship as static HTML plus a small shared motion layer (`src/scripts/motion.ts`: Lenis smooth scroll, GSAP reveals, View Transitions), all disabled under `prefers-reduced-motion`. Client hydration is restricted to purposeful islands:

- `CommandPalette.tsx` (`client:idle`) — **Ctrl/Cmd + K** search across components, tokens and pages.
- `ThemeSwitcher.tsx` (`client:idle`) — Live preview switching across `default`, `dark`, `client-x`, and `client-y` themes. The cinematic site chrome stays fixed; only previews change.
- `ComponentPlayground.tsx` (`client:visible`) — Story variant selector, viewport width preview (`390px`, `768px`, `1440px`), and CodeMirror 6 HTML/CSS editor rendering into `<iframe sandbox="allow-scripts">` (without `allow-same-origin`) protected by a restrictive CSP.
- `atlas/AtlasApp.tsx` (`client:load`, `/structure` only) — Project Atlas: folder/ZIP/snapshot ingest, Galaxy, Tree and Flow 3D views (React Three Fiber, lazy-loaded), accessible tree list, Inspector, Project Story and optional BYOK AI. See [Guide D](../../docs/guide-d-atlas.md).

The homepage constellation (`src/scripts/constellation.ts`) starts on idle only when hardware-accelerated WebGL is available; otherwise its pre-rendered SVG poster remains.

## Commands

```bash
pnpm --filter @agency/reference dev
pnpm --filter @agency/reference generate:data
pnpm --filter @agency/reference build
pnpm --filter @agency/reference check
```
