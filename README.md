# JioTV Admin Security — Cloudflare Workers migration

This is a JavaScript Cloudflare Worker migration of the uploaded PHP project. PHP is not executed by Workers. The PHP routes have been reimplemented as Worker handlers, and the original CSS/JS player assets are retained under `public/assets/` for compatibility/reference. The project is deliberately not represented as a byte-for-byte PHP port.

## What is migrated

- Cloudflare Worker entry point and explicit route table; Wrangler JSONC configuration.
- D1 schema for admin credentials, admin sessions, verification tokens, permanently issued token hashes, browser sessions, one-hour access, shortlink settings, rate limits, encrypted Jio credentials, and OTP challenges.
- 8-character verification tokens, browser-session binding, SHA-256-only token storage, one-time conditional consumption, exact 3,600-second access grants, secure HttpOnly SameSite cookies, expiry checks on every protected route, endpoint rate limits, and scheduled cleanup.
- Admin login with PBKDF2 password hashing and D1-backed session/CSRF token; ShrinkMe key saved server-side in D1.
- Jio OTP send/verify and refresh flows based on the uploaded PHP source. Jio credentials are AES-GCM encrypted before being stored in D1.
- Channel catalogue retrieval, search/filter UI, M3U playlist generation, live playback URL acquisition and allowlisted HLS segment proxy, EPG retrieval.
- Original `player.css`, `search.js`, and `button.js` copied to `public/assets/`.

## Known migration limits — read before deploying

1. **Catch-up episode playback is not yet migrated.** The source's `cpapi.php`, `cpstream.php`, `cpauth.php`, and Sony-specific proxy depend on provider-specific URL rewriting, cookie formats, and upstream contracts. The Worker provides the EPG route and catch-up guide view, but `/app/catchup/cpapi.php` returns HTTP 501 with an explicit explanation instead of returning a fake playlist. The original PHP sources remain in the uploaded archive for reference.
2. **The original home page's full PHP-rendered markup was not copied as executable PHP.** The new `public/index.html` preserves the dark/purple channel-browsing concept and implements channel listing/search/filter, verification link creation, login and admin navigation. It does not retain every original modal, animation, or channel-detail layout.
3. **The original TS-JioTV nested package contains more PHP route behavior than can be run in Workers.** Legacy `.php` routes are mapped where implemented; unsupported behavior is explicitly returned as 501/404 rather than pretending PHP runs.
4. Live streaming depends on the current Jio account credentials, upstream API availability, and Jio's current playback response. The Worker cannot guarantee that a Jio endpoint or account remains compatible. The stream proxy permits only the Jio CDN hostnames observed in the source.
5. Jio's OTP and playback endpoints are third-party, undocumented/unstable integrations. Verify that use complies with Jio's terms and applicable rights. This project does not include Jio credentials from the uploaded ZIP.
6. Admin initial password is configured as the `ADMIN_PASSWORD` secret. On first admin request, only a PBKDF2 hash and random salt are inserted into D1. Changing the secret later does not overwrite an already initialized password; change it through a future admin-password rotation procedure or reset the `admin_credentials` row deliberately.

## Project layout

- `src/index.js` — Worker entry point, route mapping, scheduled cleanup.
- `src/auth/` — admin authentication and settings.
- `src/verification/` — browser-bound shortlink verification.
- `src/routes/` — Jio OTP, channel, EPG, live and catch-up guide handlers.
- `src/database/` — D1, cookies, hashing, session and encryption helpers.
- `migrations/0001_initial.sql` — D1 schema.
- `public/` — Workers Assets static frontend and retained CSS/JS.
- `tests/` — static contract tests; these do not replace live integration testing.
- `DEPLOY.md` — complete deployment, secrets, test and rollback procedure.

## Quick start

See [DEPLOY.md](DEPLOY.md). In short: create the D1 database, replace `database_id` in `wrangler.jsonc`, apply migrations, set secrets, set `PUBLIC_BASE_URL` to your actual HTTPS domain, run `npm install`, `npm run dev`, then `npm test` and `npm run deploy`.
