export const now = () => Math.floor(Date.now() / 1000);
export const cookie = (name, value, maxAge) => `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
export const clearCookie = name => `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}
export function html(data, status = 200, headers = {}) {
  return new Response(data, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}
export function getCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) { const i = part.indexOf('='); if (i > -1 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); }
  return null;
}
export async function sha256(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export function randomHex(bytes = 32) { const a = crypto.getRandomValues(new Uint8Array(bytes)); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); }
export function randomToken() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map(b => alphabet[b % alphabet.length]).join('');
}
export function requirePost(request) { return request.method === 'POST' ? null : new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } }); }
export function sameOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(env.PUBLIC_BASE_URL).origin; } catch { return false; }
}
export async function rateLimit(env, key, limit = 8, seconds = 300) {
  const t = now(), bucket = `${key}:${Math.floor(t / seconds)}`;
  await env.DB.prepare(`INSERT INTO rate_limits(bucket,window_start,hits) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1`).bind(bucket, t).run();
  const row = await env.DB.prepare('SELECT hits FROM rate_limits WHERE bucket=?').bind(bucket).first();
  return (row?.hits || 0) <= limit;
}
export async function hasAccess(request, env) {
  const sid = getCookie(request, 'jtv_verify_sid'); if (!sid || !/^[a-f0-9]{64}$/.test(sid)) return false;
  const h = await sha256(sid), t = now();
  const row = await env.DB.prepare('SELECT expires_at FROM access_records WHERE browser_hash=?').bind(h).first();
  return !!row && row.expires_at > t;
}
export async function guardAccess(request, env) {
  if (await hasAccess(request, env)) return null;
  return json({ ok: false, error: 'One-hour verification is required.' }, 403);
}
export async function guardAdmin(request, env) {
  const sid = getCookie(request, 'jtv_admin_sid'); if (!sid || !/^[a-f0-9]{64}$/.test(sid)) return null;
  const row = await env.DB.prepare('SELECT csrf_hash,expires_at FROM admin_sessions WHERE sid_hash=?').bind(await sha256(sid)).first();
  if (!row || row.expires_at <= now()) return null;
  return { sidHash: await sha256(sid), csrfHash: row.csrf_hash };
}
export async function verifyCsrf(request, session, form) {
  const value = form.get('csrf'); return typeof value === 'string' && await sha256(value) === session.csrfHash;
}
export async function loadJioCredentials(env) {
  const row = await env.DB.prepare('SELECT encrypted_blob,iv FROM jio_credentials WHERE id=1').first();
  if (!row) return null;
  const rawKey = env.JIO_ENCRYPTION_KEY;
  if (!rawKey) throw new Error('JIO_ENCRYPTION_KEY is not configured');
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(rawKey), c => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
  const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Uint8Array.from(atob(row.iv), c => c.charCodeAt(0)) }, key, Uint8Array.from(atob(row.encrypted_blob), c => c.charCodeAt(0)));
  return JSON.parse(new TextDecoder().decode(clear));
}
export async function saveJioCredentials(env, credentials) {
  const rawKey = env.JIO_ENCRYPTION_KEY;
  if (!rawKey) throw new Error('JIO_ENCRYPTION_KEY is not configured');
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(rawKey), c => c.charCodeAt(0)), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(credentials)));
  const b64 = b => btoa(String.fromCharCode(...b));
  await env.DB.prepare('INSERT INTO jio_credentials(id,encrypted_blob,iv,updated_at) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET encrypted_blob=excluded.encrypted_blob,iv=excluded.iv,updated_at=excluded.updated_at').bind(b64(new Uint8Array(encrypted)), b64(iv), now()).run();
}
