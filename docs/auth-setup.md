# Auth setup (Project Atlas / reference app)

## Already automated locally

```bash
pnpm --filter @agency/reference dev
```

`pnpm dev` runs **`auth:setup`** once: creates `apps/reference/.env` (if missing), generates `BETTER_AUTH_SECRET`, enables dev email sign-in, and migrates the SQLite schema.

Sign in at [/sign-in](http://127.0.0.1:4321/sign-in) → **Create an account** (password ≥ 12 characters). Local sign-up does not require Turnstile.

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

| Variable                                    | Value                                                         |
| ------------------------------------------- | ------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`                        | `openssl rand -base64 32`                                     |
| `BETTER_AUTH_URL`                           | `https://atlas-alirezanikpours-projects.vercel.app`           |
| `BETTER_AUTH_SECRET_REQUIRED`               | `1`                                                           |
| `BETTER_AUTH_TRUSTED_ORIGINS`               | production URL, plus the legacy alias if it is still attached |
| `DATABASE_URL`                              | `postgresql://…`                                              |
| `DATABASE_SSL`                              | `1`                                                           |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | OAuth app (production callback)                               |

After env vars are set, redeploy. Run migrations in CI via `pnpm --filter @agency/reference auth:migrate` (uses `DATABASE_URL` when Postgres).

### Email on production

Start with an allowlist so only named people can create an account:

```env
BETTER_AUTH_EMAIL_PASSWORD=1
BETTER_AUTH_ALLOWED_EMAILS=you@example.com
```

`BETTER_AUTH_ALLOWED_EMAILS` is a comma-separated list of exact emails (and optional `@domain.com` entries). Anyone else is rejected server-side.

To open **public** email sign-up, Cloudflare Turnstile must be fully configured. Public sign-up is honored only when both the site key and the secret are present:

```env
PUBLIC_TURNSTILE_SITE_KEY=0x...
TURNSTILE_SECRET_KEY=0x...
BETTER_AUTH_PUBLIC_SIGN_UP=1
BETTER_AUTH_ADMIN_EMAILS=you@example.com
```

If `BETTER_AUTH_PUBLIC_SIGN_UP=1` (or the legacy `BETTER_AUTH_ALLOW_SIGN_UP=1`) is set without a working Turnstile pair, sign-up stays restricted to the allowlist. Never open production sign-up without captcha. Do not set public sign-up until the Turnstile widget hostnames include the production host and any live aliases.

Register these hostnames on the Turnstile widget:

- `atlas-alirezanikpours-projects.vercel.app`
- `design-system-reference-tau.vercel.app` (legacy alias, while it is still attached)
- `*.alirezanikpours-projects.vercel.app` (preview deployments, if the widget allows a wildcard)
- `localhost` (optional, for local widget testing)

The site key is exposed to the browser via `GET /api/atlas/config` (`captcha.siteKey`). The secret stays server-side only.

New users get the `user` role. Emails in `BETTER_AUTH_ADMIN_EMAILS` are always treated as `admin`, case-insensitively, including accounts that already exist (the stored role is reconciled on sign-in and session load). The role cannot be set from the sign-up form. `/admin` is admin-only: logged-out visitors are redirected to `/sign-in`, and a signed-in plain user receives 403. The page lists accounts and last activity (from the session table) and can ban or unban a user (Better Auth admin plugin; ban revokes sessions). An admin cannot ban or demote themselves. `GET`/`POST /api/atlas/admin/users` use `requireAtlasAdmin`. `POST /api/atlas/snapshots` still requires any signed-in session, not an admin role.

Password minimum remains 12 characters. Rate limits stay at 20 requests / 60s globally, and 5 / 60s for `/sign-in/email` and `/sign-up/email`. Turnstile also protects `/request-password-reset`, `/forget-password`, and `/reset-password` when keys are configured.

## Verify

```bash
curl -s https://atlas-alirezanikpours-projects.vercel.app/api/atlas/config
# {"enabled":true,"methods":{"github":false,"email":true},"signUpAllowed":true,"captcha":{"provider":"cloudflare-turnstile","siteKey":"0x..."}}
```

A sign-up POST without `x-captcha-response` must be rejected once Turnstile is on.
