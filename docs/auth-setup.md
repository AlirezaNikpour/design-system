# Auth setup (Project Atlas / reference app)

## Already automated locally

```bash
pnpm --filter @agency/reference dev
```

`pnpm dev` runs **`auth:setup`** once: creates `apps/reference/.env` (if missing), generates `BETTER_AUTH_SECRET`, enables dev email sign-in, and migrates the SQLite schema.

Sign in at [/sign-in](http://127.0.0.1:4321/sign-in) → **Create an account** (password ≥ 12 characters).

## GitHub OAuth (recommended for teams)

1. GitHub → **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App**
2. **Homepage URL:** `http://127.0.0.1:4321` (or your production URL)
3. **Callback URL:** `{BETTER_AUTH_URL}/api/auth/callback/github`
4. Add to `apps/reference/.env`:

```env
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
```

Restart `pnpm dev`.

## Vercel production

Auth on Vercel needs a **persistent database** (SQLite is local-only). Use Vercel Postgres, Neon, or Supabase and set:

| Variable | Value |
| -------- | ----- |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | `https://design-system-reference-tau.vercel.app` (or your custom `atlas.*` alias) |
| `BETTER_AUTH_SECRET_REQUIRED` | `1` |
| `BETTER_AUTH_TRUSTED_ORIGINS` | same as `BETTER_AUTH_URL` |
| `DATABASE_URL` | `postgresql://…` |
| `DATABASE_SSL` | `1` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | OAuth app (production callback) |

After env vars are set, redeploy. Run migrations in CI via `pnpm --filter @agency/reference auth:migrate` (uses `DATABASE_URL` when Postgres).

Optional email on production:

```env
BETTER_AUTH_EMAIL_PASSWORD=1
BETTER_AUTH_ALLOW_SIGN_UP=0
```

## Verify

```bash
curl -s http://127.0.0.1:4321/api/atlas/config
# {"enabled":true,"methods":{"github":false,"email":true},"signUpAllowed":true}
```