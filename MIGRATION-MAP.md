# PHP-to-Worker route and feature map

The `legacy-php-reference/` folder contains the PHP source files from the upload for review only. They are not executed by Cloudflare Workers. Sensitive `app/assets/data/admin-security/` files and credential material were intentionally excluded.

| Original PHP file / route | Worker route or status | Notes |
|---|---|---|
| `/index.php` | `/` → `public/index.html` | Rebuilt channel UI, search, filters, verification link creation; not a literal PHP template conversion. |
| `/verify/create.php` | `POST /verify/create.php` | D1 token issuance + ShrinkMe API request. |
| `verify/common.php` | `src/verification/` + `src/database/` | Cookie/session/hash/access helpers. |
| `/admin/index.php` | `/admin` | Admin login/settings interface. |
| `/admin/set_password.php` | Secret bootstrap | Replaced with `ADMIN_PASSWORD` Worker secret and PBKDF2 hash in D1; no CLI PHP script. |
| `/app/settings/index.php` | `/app/settings` → `/admin` | Admin-only settings redirect. |
| `/app/Home/index.php` | `/app/Home` → `/` | Public redirect. |
| `/app/access_guard.php` | `guardAccess()` | D1 one-hour access guard. |
| `/app/admin_guard.php` | `guardAdmin()` | D1 admin session guard. |
| `/app/login/index.php` | `/app/login/` | Rebuilt OTP login page. |
| `/app/login/functions.php` | `sendOtp`, `verifyOtp`, credential encryption | OTP endpoints ported from source request payloads. |
| `/app/login/otpVerify.php` | `POST /app/login/verify` | OTP verification. |
| `/app/login/refreshLogin.php` | `/app/login/refreshLogin.php` | Admin-authenticated Jio refresh. |
| `/app/login/logout.php` | `POST /app/login/logout.php` | Admin-authenticated removal of stored Jio credentials. |
| `/app/functions.php` | `src/routes/jio.js` | Jio header and playback request behavior ported selectively. |
| `/app/live.php` | `/app/live.php` | Protected geturl + HLS manifest rewriting. |
| `/app/stream.php` | `/app/stream.php?target=...` | Protected allowlisted Jio CDN segment proxy; old query format is not fully compatible. |
| `/app/auth.php` | `/app/auth.php?target=...` | Same allowlisted proxy; legacy `ck/pkey/ts` contract is not ported. |
| `/app/s_live.php` | `/app/s_live.php?target=...` | Same allowlisted proxy; legacy Sony HLS rewriting is not ported. |
| `/app/details.php` | `/app/details.php?data=<hex>` | Minimal channel detail page. |
| `/app/play.php` | `/app/play.php?data=<hex>` | JW Player page using Worker live route. |
| `/app/playlist.php` | `/app/playlist.php` | M3U generation from channel catalogue. |
| `/app/catchup/cp.php` | `/app/catchup/cp.php?data=<base64-or-hex>` | Catch-up guide shell with EPG fetch. |
| `/app/catchup/cpfunctions.php` | `GET /api/epg` | EPG API request migrated. |
| `/app/catchup/cpapi.php` | HTTP 501 | Catch-up playback contract not migrated; no fake stream output. |
| `/app/catchup/cplay.php` | Not migrated | Requires the catch-up playback route and upstream contract. |
| `/app/catchup/cpauth.php` | Not migrated | Depends on legacy catch-up cookie/key proxy. |
| `/app/catchup/cpstream.php` | Not migrated | Depends on legacy catch-up playlist rewriting. |
| `/app/catchup/cpSonyAuth.php` | Not migrated | Sony-specific HLS route not migrated. |
| `/app/catchup/index.php` | Not separately routed | Legacy redirect; no longer needed by new UI. |
| `/app/index.php` | Redirect `/` | Legacy redirect. |
| `/app/assets/css/player.css` | `/assets/css/player.css` | Copied unchanged. |
| `/app/assets/js/search.js` | `/assets/js/search.js` | Copied unchanged; new home uses native search implementation. |
| `/app/assets/js/button.js` | `/assets/js/button.js` | Copied unchanged for legacy player UI. |
| `/cron/daily_cleanup.php` | Worker scheduled handler | D1 cleanup via Cron Trigger. |
| `wasmer-router.php`, `wasmer.toml`, `app.yaml` | Replaced by `wrangler.jsonc` | Wasmer/PHP runtime config is not used by Workers. |
| `.htaccess` files | Worker route guards + Assets | Apache access rules are not executed by Workers. |

## Explicit feature status

- **Preserved in new implementation:** home channel list/search/filter, OTP login, admin password auth, admin shortlink settings, verification interface, one-time browser-bound token, one-hour access, channel catalogue, playlist output, live URL lookup/proxy, EPG data retrieval, daily cleanup.
- **Partially preserved:** original home design and player interface; live HLS rewriting; details page.
- **Not yet functionally migrated:** catch-up episode playback, catch-up HLS/TS proxy, Sony-specific catch-up, old PHP-style `ck/pkey/ts` stream URL scheme, exact original modal/animation markup and all frontend behavior.
