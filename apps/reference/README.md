# `@agency/reference` — Design System Reference & Structure Explorer

Static Astro 7 documentation website (`output: 'static'`) for browsing components, design tokens, interactive previews, accessibility audit data, and repository architecture.

## Build-Time Generators (`pnpm generate:data`)

1. `scripts/generate-props-ast.mjs` — Parses every component `.astro` / `Props` type with `ts-morph` to emit structured prop names, types, defaults, required flags, and JSDoc descriptions into `src/generated/props-ast.json`.
2. `scripts/render-story-fixtures.mjs` — Pre-renders every `.story.ts` default and variant using `astro/container` so previews reflect authentic build-time Astro HTML output.
3. `scripts/build-structure.mjs` — Scans the monorepo (`packages/`, `apps/`, `scripts/`, `tooling/`) and emits `src/generated/structure.json` with folder descriptions, file line counts, import/dependent edges, and component doc links.

## Interactive Islands Strategy

Pure documentation routes remain zero-JS HTML. Client hydration is restricted to three purposeful islands:

- `SearchBar.tsx` (`client:idle`) — Instant keyboard-accessible filter across components and pages.
- `ThemeSwitcher.tsx` (`client:idle`) — Live switching across `default`, `dark`, `client-x`, and `client-y` themes.
- `ComponentPlayground.tsx` (`client:visible`) — Story variant selector, viewport width preview (`390px`, `768px`, `1440px`), and CodeMirror 6 HTML/CSS editor rendering into `<iframe sandbox="allow-scripts">` (without `allow-same-origin`) protected by a restrictive CSP.
- `StructureExplorer.tsx` (`client:visible`) — Searchable Tree View + 2D SVG Dependency Graph synchronized via `#path=...` URL hashes.

## Commands

```bash
pnpm --filter @agency/reference dev
pnpm --filter @agency/reference generate:data
pnpm --filter @agency/reference build
pnpm --filter @agency/reference check
```
