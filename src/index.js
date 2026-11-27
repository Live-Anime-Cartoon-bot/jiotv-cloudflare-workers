import { json, guardAccess, guardAdmin, loadJioCredentials, saveJioCredentials, now, sha256 } from './database/index.js';
import { createVerification, consumeVerification, verificationPage } from './verification/index.js';
import { adminPage, adminLogin, adminSettings, adminLogout } from './auth/index.js';
import { loginPage, sendOtp, verifyOtp, channels, epg, live, streamSegment, catchupPage } from './routes/jio.js';

async function playerOrDetails(request, env) {
  if (request.method !== 'GET') return new Response('Method Not Allowed', {status:405,headers:{Allow:'GET'}});
  const gate = await guardAccess(request, env); if (gate) return gate;
  const u = new URL(request.url), hex = u.searchParams.get('data') || '';
  if (!/^(?:[a-f0-9]{2})+$/i.test(hex)) return new Response('Invalid channel detail link', { status: 400 });
  let fields; try { fields = new TextDecoder().decode(Uint8Array.from(hex.match(/../g).map(x => parseInt(x,16)))).split('=?='); } catch { return new Response('Invalid channel detail link', {status:400}); }
  const cid=String(fields[0]||'').replace(/[^a-z0-9_-]/gi,''), id=String(fields[1]||''); if(!/^\d+$/.test(id)) return new Response('Invalid channel id',{status:400});
  if (u.pathname.endsWith('play.php')) return new Response(`<!doctype html><html><head><meta name=viewport content="width=device-width,initial-scale=1"><title>Live TV</title><script src="https://content.jwplatform.com/libraries/IDzF9Zmk.js"></script><link rel="stylesheet" href="/assets/css/player.css"></head><body style="margin:0;background:#000"><video id="player"></video><script>jwplayer('player').setup({file:'/app/live.php?id=${id}',type:'hls',width:'100%',aspectratio:'16:9',autostart:true,title:${JSON.stringify(cid.replace(/_/g,' '))}})</script></body></html>`,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
  return new Response(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://cdn.tailwindcss.com"></script><title>${cid}</title></head><body class="bg-gray-900 text-white p-6"><main class="max-w-3xl mx-auto"><h1 class="text-3xl mb-5">${cid.replace(/_/g,' ')}</h1><a class="bg-purple-700 p-3 rounded inline-block" href="/app/play.php?data=${hex}">Watch Live</a><a class="ml-3 underline" href="/api/epg?id=${id}&offset=0">Catch-up guide data</a></main></body></html>`,{headers:{'content-type':'text/html; charset=utf-8'}});
}
async function playlist(request, env) {
  if (request.method !== 'GET') return new Response('Method Not Allowed', {status:405,headers:{Allow:'GET'}});
  const gate = await guardAccess(request, env); if (gate) return gate;
  try {
    const r = await fetch(env.JIO_CHANNELS_URL || 'https://mitthu786.github.io/tvepg/jiotv/jiodata.json');
    if (!r.ok) throw new Error('upstream');
    const rows = await r.json(); let out = '#EXTM3U x-tvg-url="https://avkb.short.gy/jioepg.xml.gz"\n';
    for (const c of rows) {
      const id = String(c.channel_id || ''); if (!/^\d+$/.test(id)) continue;
      const name = String(c.channel_name || 'Channel').replace(/[\r\n",]/g, ' ');
      const logo = String(c.logoUrl || '').replace(/[\r\n"]/g, '');
      out += `#EXTINF:-1 tvg-id="${id}" tvg-name="${name}" tvg-logo="${logo}",${name}\n${new URL(`/app/live.php?id=${id}`, env.PUBLIC_BASE_URL).toString()}\n`;
    }
    return new Response(out, { headers: { 'content-type': 'application/vnd.apple.mpegurl', 'content-disposition': 'inline; filename=JioTV.m3u', 'cache-control': 'private, no-store' } });
  } catch { return json({ ok: false, error: 'Could not build playlist from the upstream channel catalogue.' }, 502); }
}
async function refreshLogin(request, env) {
  if (request.method !== 'POST' || !(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded') || request.headers.get('Origin') !== new URL(env.PUBLIC_BASE_URL).origin) return new Response('Request rejected', { status: 403 });
  const admin = await guardAdmin(request, env); if (!admin) return new Response('Unauthorized', { status: 401 });
  if (!(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded')) return new Response('Form content type required',{status:415});
  const form = await request.formData(); const csrf = form.get('csrf'); if (typeof csrf !== 'string' || await sha256(csrf) !== admin.csrfHash) return new Response('CSRF validation failed',{status:403});
  try {
    const c = await loadJioCredentials(env); if (!c?.refreshToken) return json({ ok: false, error: 'Jio login is required.' }, 401);
    const u = c.sessionAttributes?.user || {};
    const r = await fetch('https://auth.media.jio.com/tokenservice/apis/v1/refreshtoken?langId=6', { method: 'POST', headers: { accesstoken: c.authToken || '', uniqueId: u.unique || '', devicetype: 'phone', versionCode: '331', os: 'android', 'content-type': 'application/json' }, body: JSON.stringify({ appName: 'RJIL_JioTV', deviceId: c.deviceId, refreshToken: c.refreshToken }) });
    const d = await r.json(); if (!r.ok || !d.authToken) return json({ ok: false, error: 'Jio token refresh failed.' }, 502);
    await saveJioCredentials(env, { ...c, ...d }); return json({ ok: true, message: 'Jio credentials refreshed.' });
  } catch { return json({ ok: false, error: 'Jio token refresh unavailable.' }, 502); }
}
async function logoutJio(request, env) {
  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  if (!(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded') || request.headers.get('Origin') !== new URL(env.PUBLIC_BASE_URL).origin) return new Response('Request rejected', {status:403});
  const admin = await guardAdmin(request, env); if (!admin) return new Response('Unauthorized', { status: 401 });
  if (!(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded')) return new Response('Form content type required',{status:415});
  const form = await request.formData(); const csrf = form.get('csrf'); if (typeof csrf !== 'string' || await sha256(csrf) !== admin.csrfHash) return new Response('CSRF validation failed',{status:403});
  await env.DB.prepare('DELETE FROM jio_credentials WHERE id=1').run();
  return json({ ok: true, message: 'Jio credentials removed from D1.' });
}
async function route(request, env) {
  const url = new URL(request.url), path = url.pathname;
  if (path === '/' && url.searchParams.has('token')) return await consumeVerification(request, env);
  if (path === '/') return request.method === 'GET' ? env.ASSETS.fetch(request) : new Response('Method Not Allowed',{status:405,headers:{Allow:'GET'}});
  if (path === '/verify' || path === '/verify/') return request.method === 'GET' ? verificationPage() : new Response('Method Not Allowed',{status:405,headers:{Allow:'GET'}});
  if (path === '/verify/create.php') return createVerification(request, env);
  if (path === '/admin' || path === '/admin/' || path === '/Admin' || path === '/Admin/') return request.method === 'GET' ? adminPage(request, env) : new Response('Method Not Allowed',{status:405,headers:{Allow:'GET'}});
  if (path === '/app/settings' || path === '/app/settings/') return new Response(null, { status: 303, headers: { Location: '/admin' } });
  if (path === '/app/Home' || path === '/app/Home/') return new Response(null, { status: 302, headers: { Location: '/' } });
  if (path === '/app/index.php') return new Response(null, { status: 302, headers: { Location: '/' } });
  if (path === '/admin/login') return adminLogin(request, env);
  if (path === '/admin/settings') return adminSettings(request, env);
  if (path === '/admin/logout') return adminLogout(request, env);
  if (path === '/app/login' || path === '/app/login/') return request.method === 'GET' ? loginPage() : new Response('Method Not Allowed',{status:405,headers:{Allow:'GET'}});
  if (path === '/app/login/send') return sendOtp(request, env);
  if (path === '/app/login/verify') return verifyOtp(request, env);
  if (path === '/app/login/refreshLogin.php') return refreshLogin(request, env);
  if (path === '/app/login/logout.php') return logoutJio(request, env);
  if (path === '/api/channels') return channels(request, env);
  if (path === '/api/epg') return epg(request, env);
  if (path === '/app/live.php' || path === '/app/live.m3u8') return live(request, env);
  if (path === '/app/play.php' || path === '/app/details.php') return playerOrDetails(request, env);
  if (path === '/app/stream.php' || path === '/app/auth.php' || path === '/app/s_live.php') return streamSegment(request, env);
  if (path === '/app/playlist.php') return playlist(request, env);
  if (path === '/app/catchup/cp.php' || path === '/app/catchup/') return catchupPage(request, env);
  if (path === '/app/catchup/cpapi.php' || path === '/app/catchup/cplay.php' || path === '/app/catchup/cpauth.php' || path === '/app/catchup/cpstream.php' || path === '/app/catchup/cpSonyAuth.php') return json({ ok: false, error: 'Catch-up episode playback is not yet migrated. This route depends on the original provider-specific Jio catch-up stream and cookie-rewriting contract; no placeholder playlist is returned.' }, 501);
  if (path === '/app/catchup/index.php') return new Response(null, {status:302,headers:{Location:'/'}});
  if (path.startsWith('/app/')) {
    const gate = await guardAccess(request, env); if (gate) return gate;
  }
  if (path.startsWith('/assets/')) return env.ASSETS.fetch(request);
  return new Response('Not Found', { status: 404 });
}
export default {
  async fetch(request, env, ctx) {
    const u = new URL(request.url);
    const localDev = env.ALLOW_INSECURE_LOCAL === 'true' && ['localhost','127.0.0.1','::1'].includes(u.hostname);
    if (u.protocol !== 'https:' && !localDev) return new Response('HTTPS is required.', { status: 426, headers: { 'Cache-Control': 'no-store', 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } });
    try { return await route(request, env); }
    catch (error) { console.error('Worker request failed:', error?.message || 'unknown'); return json({ ok: false, error: 'Internal server error.' }, 500); }
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil((async () => {
      const t = now();
      await env.DB.batch([
        env.DB.prepare('DELETE FROM verification_tokens WHERE expires_at<=? OR consumed_at IS NOT NULL').bind(t),
        env.DB.prepare('DELETE FROM access_records WHERE expires_at<=?').bind(t),
        env.DB.prepare('DELETE FROM browser_sessions WHERE last_seen_at<?').bind(t - 86400),
        env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at<=?').bind(t),
        env.DB.prepare('DELETE FROM otp_challenges WHERE expires_at<=?').bind(t),
        env.DB.prepare('DELETE FROM rate_limits WHERE window_start<?').bind(t - 86400)
      ]);
    })());
  }
};
