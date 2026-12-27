# `@agency/reference` — Project Atlas

Astro 7 site (`output: 'server'`, Node adapter) that hosts Project Atlas. Auth and team APIs are server routes; the guide and a few supporting pages are prerendered.

## Build-Time Generators (`pnpm generate:data`)

`../../scripts/build-structure.mjs` scans the monorepo (`packages/`, `apps/`, `scripts/`, `tooling/`) with `@agency/atlas`, emitting `src/generated/structure.json` and the Atlas demo manifest (with sources) under `public/atlas/`.

## Interactive Islands

- `atlas/AtlasApp.tsx` (`client:load`, `/`) — Project Atlas: GitHub repository picker, folder/ZIP/snapshot ingest, access grants, Galaxy, Tree and Flow 3D views (React Three Fiber, lazy-loaded), accessible tree list, Inspector, Project Story and optional BYOK AI. See [Guide D](../../docs/guide-d-atlas.md).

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
