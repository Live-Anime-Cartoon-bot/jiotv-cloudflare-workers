# Deployment and operations

## Prerequisites

- A Cloudflare account with Workers and D1 enabled.
- Node.js 20+ and npm.
- Wrangler CLI (installed by this project's dev dependency).
- An HTTPS domain/Worker route you control.
- A Jio account for the OTP login flow and a ShrinkMe API key for verification links.

## 1. Install and create D1

```bash
npm install
npx wrangler login
npx wrangler d1 create jiotv-admin-security
```

Copy the returned `database_id` into `wrangler.jsonc`, replacing `REPLACE_WITH_D1_DATABASE_ID`. Do not commit account IDs or secrets if your repository is public.

Apply schema locally and remotely:

```bash
npm run db:local
npm run db:remote
```

## 2. Configure the Worker

Edit `wrangler.jsonc`:

- `PUBLIC_BASE_URL`: exact canonical HTTPS origin, for example `https://tv.example.com` (no path or trailing slash).
- `JIO_CHANNELS_URL`: defaults to the channel catalogue URL used by the source project's playlist implementation.
- `SHORTLINK_API_URL`: defaults to `https://shrinkme.io/api`.
- `compatibility_date`: keep current unless you intentionally test a newer date.

Workers Assets serve `public/`. D1 is bound as `env.DB`; static assets as `env.ASSETS`. Cron runs daily at 00:17 UTC (05:47 India Standard Time). The Worker enforces the exact one-hour TTL independently of cron, so cleanup timing does not extend access.

## 3. Set secrets (never put values in frontend files)

Generate a strong admin password and an AES-GCM key:

```bash
openssl rand -base64 32
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put JIO_ENCRYPTION_KEY
```

For `JIO_ENCRYPTION_KEY`, paste the base64 output from `openssl rand -base64 32` (32 random bytes). For `ADMIN_PASSWORD`, use a unique password of at least 14 characters. The initial admin record is bootstrapped from this secret on the first `/admin` request. The secret itself is not stored in D1.

Optional alternative for the ShrinkMe key: set `SHORTLINK_API_KEY` as a Worker secret. Recommended operation is to log in at `/admin` and save it through Admin → Shortlink API Settings; the key is then stored in D1 and never returned to the browser. The admin form requires same-origin POST and CSRF token.

Do not set `JIO_ENCRYPTION_KEY` to the sample placeholder. Do not upload the old `secret.key`, `admin-password.hash`, token JSON, access JSON, or old shortlink JSON into `public/`.

## 4. Deploy

```bash
npx wrangler deploy
```

Attach your custom domain/route in Cloudflare if it is not automatically configured. Confirm `PUBLIC_BASE_URL` exactly matches that HTTPS origin. Verification shortlinks are constructed from this configured origin, not the request Host or forwarding headers.

## 5. First-run setup

1. Open `https://YOUR-DOMAIN/admin` and log in with `ADMIN_PASSWORD`.
2. Save the ShrinkMe API key in the Shortlink API Settings form.
3. Open `https://YOUR-DOMAIN/app/login/`, enter your Jio mobile number, request OTP and verify it. Jio credentials are encrypted using `JIO_ENCRYPTION_KEY` and persisted in D1.
4. Open the homepage and click **Get verification link**. Open the shortlink in the same browser where it was created. The callback must include the original `jtv_verify_sid` cookie. A click from another browser/device does not grant access.
5. Protected live/EPG/playlist routes return 403 after the 3,600-second access window expires.

## 6. Local development

Create `.dev.vars` from `.dev.vars.example` and replace both values. `.dev.vars` is local-only and must never be committed.

```bash
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

Wrangler local development commonly uses localhost. `.dev.vars.example` enables the explicit localhost-only `ALLOW_INSECURE_LOCAL=true` exception for local HTTP. Do not set this variable in production. Cookies remain Secure; use an HTTPS local origin/tunnel for complete cookie-flow testing. Set `PUBLIC_BASE_URL` to the HTTPS origin you use for local tests if testing the shortlink provider. Do not test a real ShrinkMe shortlink with an HTTP public origin.

## 7. Testing checklist

Automated local checks in this ZIP:

```bash
npm run check
npm test
```

These are source/schema contract checks only. They do not prove Cloudflare deployment, Jio OTP success, ShrinkMe account validity, actual Jio live playback, or D1 concurrency behavior.

Manual integration checks after deployment:

| Test | Expected result |
|---|---|
| Homepage | HTML and Workers Assets load |
| Admin login | Valid secret authenticates; invalid password rejected |
| Admin settings | Key saved; key never returned in page/API response |
| Shortlink creation | POST returns provider shortlink; no key/token hash exposed |
| Verification return | Same browser cookie + active token grants access |
| Invalid token | Redirect to `/?verification=failed`; no access row |
| Token reuse | Second return fails because `consumed_at` is already set |
| One-hour expiry | `expires_at` is checked on every guarded request; expires at grant time + 3600 seconds |
| Session ownership | Different browser cookie cannot consume token |
| D1 persistence | Admin, verification and Jio credential records persist across Worker restarts |
| Cron cleanup | Trigger a scheduled event in Wrangler or wait for daily UTC schedule; expired rows are deleted |
| Live route | Requires active access and valid Jio credentials; upstream may reject unavailable/changed channel IDs |
| Catch-up route | EPG route is implemented; episode playback returns explicit 501 until provider playback logic is ported and verified |

For local scheduled-event testing, use Wrangler's scheduled-event support for your installed Wrangler version or temporarily invoke the exported `scheduled` handler in a Worker test harness. The ZIP does not claim that a production cron has run.

## 8. D1 inspection

```bash
npx wrangler d1 execute jiotv-admin-security --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
npx wrangler d1 execute jiotv-admin-security --remote --command "SELECT count(*) AS active_tokens FROM verification_tokens WHERE consumed_at IS NULL AND expires_at > unixepoch();"
```

Never select or print API keys, credential ciphertext, admin hashes, or token hashes into public logs.

## 9. Rollback

1. Keep the prior PHP host/archive intact until Worker acceptance testing is complete.
2. In Cloudflare, disable the Worker route/custom-domain mapping or point DNS/route back to the prior PHP host.
3. Do not delete D1 until you have exported any records you need. Export carefully; the DB contains credential ciphertext and API keys.
4. If reverting to PHP, restore its protected data directory only on a PHP-capable host, outside the public web root, with restrictive permissions. Rotate the admin password, ShrinkMe API key, and any Jio credentials if the old ZIP or host was exposed.
5. D1 migrations are additive in this release. Do not drop tables as part of a routine rollback.

## Security notes

- HTTPS is required by production deployment and all verification/admin cookies are Secure, HttpOnly and SameSite=Lax.
- Worker does not use user-supplied Host or `X-Forwarded-*` headers to build verification destinations.
- D1 access uses prepared statements. Token values are never stored; only SHA-256 hashes are stored. Issued hashes are retained permanently to prevent reuse.
- The token callback requires the browser-bound cookie, token hash, matching browser hash, unexpired token and unused state. It does not trust the fact that a shortlink was clicked.
- Do not enable broad CORS for private routes. Stream responses are limited to known Jio CDN hosts.
