# `@agency/reference` — Design System Reference & Project Atlas

Astro 7 documentation website (`output: 'server'`, Node adapter) for browsing components, design tokens, interactive previews, accessibility audit data, and any project's architecture through Atlas. Most pages are prerendered; auth and team APIs are server routes.

## Build-Time Generators (`pnpm generate:data`)

1. `scripts/generate-props-ast.mjs` — Parses every component `.astro` / `Props` type with `ts-morph` to emit structured prop names, types, defaults, required flags, and JSDoc descriptions into `src/generated/props-ast.json`.
2. `scripts/render-story-fixtures.mjs` — Pre-renders every `.story.ts` default and variant using `astro/container` so previews reflect authentic build-time Astro HTML output.
3. `../../scripts/build-structure.mjs` — Scans the monorepo (`packages/`, `apps/`, `scripts/`, `tooling/`) with `@agency/atlas`, emitting `src/generated/structure.json` for the homepage constellation and the Atlas demo manifest (with sources) under `public/atlas/`.

## Interactive Islands Strategy

Documentation routes ship as static HTML plus a small shared motion layer (`src/scripts/motion.ts`: Lenis smooth scroll, GSAP reveals, View Transitions), all disabled under `prefers-reduced-motion`. Client hydration is restricted to purposeful islands:

- `CommandPalette.tsx` (`client:idle`) — **Ctrl/Cmd + K** search across components, tokens and pages.
- `ThemeSwitcher.tsx` (`client:idle`) — Live preview switching across `default`, `dark`, `client-x`, and `client-y` themes. The cinematic site chrome stays fixed; only previews change.
- `ComponentPlayground.tsx` (`client:visible`) — Story variant selector, viewport width preview (`390px`, `768px`, `1440px`), and CodeMirror 6 HTML/CSS editor rendering into `<iframe sandbox="allow-scripts">` (without `allow-same-origin`) protected by a restrictive CSP.
- `atlas/AtlasApp.tsx` (`client:load`, `/structure` only) — Project Atlas: GitHub repository picker, folder/ZIP/snapshot ingest, access grants, Galaxy, Tree and Flow 3D views (React Three Fiber, lazy-loaded), accessible tree list, Inspector, Project Story and optional BYOK AI. See [Guide D](../../docs/guide-d-atlas.md).

The homepage constellation (`src/scripts/constellation.ts`) starts on idle only when hardware-accelerated WebGL is available; otherwise its pre-rendered SVG poster remains.

## Authentication (optional)

Atlas remains **local-first without login**. The auth stack lives under `src/lib/auth/` ([Better Auth](https://www.better-auth.com/)):

| Piece              | Role                                               |
| ------------------ | -------------------------------------------------- |
| `config.ts`        | Typed env, production gates, public method flags   |
| `server.ts`        | Lazy Better Auth instance, secure cookies in prod  |
| `session.ts`       | `getAtlasSession` / `requireAtlasSession` for APIs |
| `redirect.ts`      | Open-redirect-safe `?next=` handling               |
| `components/auth/` | Nav menu, account popover, sign-in page            |

**Setup (automated)**

```bash
pnpm --filter @agency/reference dev
```

`auth:setup` creates `apps/reference/.env` (secret + dev email auth) and runs migrations. Full checklist: [`docs/auth-setup.md`](../../docs/auth-setup.md).

**Production defaults:** auth stays **off** until secret + provider are set; email sign-up is allowlist-only unless `BETTER_AUTH_PUBLIC_SIGN_UP=1` **and** Cloudflare Turnstile is configured; min password length 12; new users get role `user` (emails in `BETTER_AUTH_ADMIN_EMAILS` get `admin`). APIs return structured JSON errors (`401`, `503`) with `cache-control: no-store`.

**Routes:** `/api/auth/*`, `GET /api/atlas/config`, `GET /api/atlas/me`, `GET /api/atlas/github/repos`, `GET`/`POST /api/atlas/projects`, `GET /api/atlas/projects/:id/archive`, project access grants under `/api/atlas/projects/:id/grants`, `POST /api/atlas/snapshots` (session-gated stub), `/admin` and `GET`/`POST /api/atlas/admin/users` (admin-only).

## Commands

```bash
pnpm --filter @agency/reference dev
pnpm --filter @agency/reference auth:migrate
pnpm --filter @agency/reference generate:data
pnpm --filter @agency/reference build
pnpm --filter @agency/reference check
```
