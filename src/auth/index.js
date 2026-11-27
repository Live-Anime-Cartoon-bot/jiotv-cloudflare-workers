import { now, sha256, randomHex, cookie, clearCookie, html, json, getCookie, sameOrigin, rateLimit } from '../database/index.js';
function constantTimeEqual(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
async function passwordHash(password, salt, iterations = 310000) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)), iterations }, material, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
async function ensureAdmin(env) {
  if (!env.ADMIN_PASSWORD) return;
  const existing = await env.DB.prepare('SELECT id FROM admin_credentials WHERE id=1').first();
  if (!existing) {
    const salt = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    const hash = await passwordHash(env.ADMIN_PASSWORD, salt);
    await env.DB.prepare('INSERT OR IGNORE INTO admin_credentials(id,password_salt,password_hash,iterations,updated_at) VALUES(1,?,?,310000,?)').bind(salt, hash, now()).run();
  }
}
export async function adminPage(request, env) {
  await ensureAdmin(env);
  const session = await adminSession(request, env);
  const csrf = session ? session.csrf : '';
  const keyRow = session ? await env.DB.prepare('SELECT updated_at FROM shortlink_settings WHERE id=1').first() : null;
  return html(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JioTV Admin</title><script src="https://cdn.tailwindcss.com"></script><style>body{background:#111827;color:#f3f4f6}.gradient{background:linear-gradient(45deg,#8b5cf6,#ec4899);-webkit-background-clip:text;-webkit-text-fill-color:transparent}</style></head><body class="min-h-screen p-4"><main class="max-w-3xl mx-auto"><a href="/">← Website</a><h1 class="text-3xl font-bold gradient my-6">JioTV Admin</h1>${session ? `<section class="bg-gray-800 p-6 rounded-xl"><p class="mb-4">Authenticated admin session</p><div class="flex flex-wrap gap-3 mb-5"><a class="bg-purple-700 p-3 rounded" href="/app/login/">Jio Login</a><a class="bg-gray-700 p-3 rounded" href="/app/playlist.php">Playlist Management</a></div><form method="post" action="/app/login/refreshLogin.php" class="mb-4"><input type="hidden" name="csrf" value="${csrf}"><button class="bg-gray-700 p-3 rounded">Refresh Jio authentication</button></form><form method="post" action="/app/login/logout.php" class="mb-4"><input type="hidden" name="csrf" value="${csrf}"><button class="bg-red-800 p-3 rounded">Remove Jio login credentials</button></form><form method="post" action="/admin/settings"><input type="hidden" name="csrf" value="${csrf}"><label>New ShrinkMe API key</label><input name="api_key" type="password" autocomplete="new-password" class="block w-full p-3 bg-gray-900 rounded my-2" required><button class="bg-purple-700 p-3 rounded">Save API key</button></form><p class="text-gray-400 text-sm mt-3">API key is stored in D1 and never returned to browser code. ${keyRow ? 'A key is configured.' : 'No key configured.'}</p><form method="post" action="/admin/logout" class="mt-6"><input type="hidden" name="csrf" value="${csrf}"><button class="underline">Log out</button></form></section>` : `<form method="post" action="/admin/login" class="bg-gray-800 p-6 rounded-xl max-w-md"><label>Admin password</label><input name="password" type="password" required autocomplete="current-password" class="block w-full p-3 bg-gray-900 rounded my-3"><button class="bg-purple-700 p-3 rounded w-full">Login</button></form>`}</main></body></html>`);
}
async function adminSession(request, env) {
  const sid = getCookie(request, 'jtv_admin_sid'); if (!sid) return null;
  const row = await env.DB.prepare('SELECT csrf_hash,csrf_token,expires_at FROM admin_sessions WHERE sid_hash=?').bind(await sha256(sid)).first();
  if (!row || row.expires_at <= now()) return null;
  // The random CSRF token is retained server-side and rendered only into the authenticated admin form.
  return { csrf: row.csrf_token, csrfHash: row.csrf_hash };
}
export async function adminLogin(request, env) {
  if (request.method !== 'POST') return new Response('Method Not Allowed',{status:405,headers:{Allow:'POST'}});
  if (!sameOrigin(request, env)) return json({ ok:false,error:'Request rejected.' },403);
  if (!(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded') && !(request.headers.get('content-type')||'').includes('multipart/form-data')) return new Response('Form content type required',{status:415});
  const f = await request.formData(), pass = f.get('password');
  if (typeof pass !== 'string' || pass.length > 256 || !await rateLimit(env, `admin:${request.headers.get('CF-Connecting-IP') || 'unknown'}`, 8, 300)) return json({ok:false,error:'Login failed.'},429);
  await ensureAdmin(env);
  const row = await env.DB.prepare('SELECT password_salt,password_hash,iterations FROM admin_credentials WHERE id=1').first();
  if (!row || !constantTimeEqual(await passwordHash(pass, row.password_salt, row.iterations), row.password_hash)) return html('Login failed. <a href="/admin">Try again</a>',401);
  const sid = randomHex(), csrf = randomHex();
  await env.DB.prepare('INSERT INTO admin_sessions(sid_hash,csrf_hash,csrf_token,created_at,expires_at) VALUES(?,?,?,?,?)').bind(await sha256(sid), await sha256(csrf), csrf, now(), now()+3600).run();
  return new Response(null,{status:303,headers:{Location:'/admin', 'Set-Cookie':cookie('jtv_admin_sid',sid,3600), 'Cache-Control':'no-store'}});
}
export async function adminSettings(request, env) {
  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  const sid = getCookie(request,'jtv_admin_sid');
  const session = sid ? await env.DB.prepare('SELECT csrf_hash,csrf_token,expires_at FROM admin_sessions WHERE sid_hash=?').bind(await sha256(sid)).first() : null;
  if (!session || session.expires_at <= now()) return new Response('Unauthorized',{status:401});
  if (!(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded') && !(request.headers.get('content-type')||'').includes('multipart/form-data')) return new Response('Form content type required',{status:415});
  const f=await request.formData(), key=f.get('api_key');
  // Validate same-origin POST plus the session-bound CSRF token.
  if (!sameOrigin(request,env) || typeof key!=='string' || !key || key.length>500 || /\s/.test(key)) return new Response('Invalid request',{status:400});
  const expected = f.get('csrf');
  if (typeof expected!=='string' || await sha256(expected)!==session.csrf_hash) return new Response('CSRF validation failed',{status:403});
  await env.DB.prepare('INSERT INTO shortlink_settings(id,api_key,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET api_key=excluded.api_key,updated_at=excluded.updated_at').bind(key,now()).run();
  return new Response(null,{status:303,headers:{Location:'/admin','Cache-Control':'no-store'}});
}
export async function adminLogout(request,env){if(request.method!=='POST'||!sameOrigin(request,env))return new Response('Request rejected',{status:403});const sid=getCookie(request,'jtv_admin_sid');if(!sid)return new Response('Unauthorized',{status:401});const row=await env.DB.prepare('SELECT csrf_hash,expires_at FROM admin_sessions WHERE sid_hash=?').bind(await sha256(sid)).first();if(!row||row.expires_at<=now())return new Response('Unauthorized',{status:401});if (!(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded') && !(request.headers.get('content-type')||'').includes('multipart/form-data')) return new Response('Form content type required',{status:415});const f=await request.formData(),token=f.get('csrf');if(typeof token!=='string'||await sha256(token)!==row.csrf_hash)return new Response('CSRF validation failed',{status:403});await env.DB.prepare('DELETE FROM admin_sessions WHERE sid_hash=?').bind(await sha256(sid)).run();return new Response(null,{status:303,headers:{Location:'/admin','Set-Cookie':clearCookie('jtv_admin_sid')}})}
