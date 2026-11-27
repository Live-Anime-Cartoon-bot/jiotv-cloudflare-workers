import { now, json, html, getCookie, cookie, randomHex, randomToken, sha256, sameOrigin, rateLimit } from '../database/index.js';
export async function createVerification(request, env) {
  if (request.method !== 'POST') return new Response('Method Not Allowed',{status:405,headers:{Allow:'POST'}});
  if (!sameOrigin(request,env)) return json({ok:false,error:'Request rejected.'},403);
  if (!await rateLimit(env,`verify:${request.headers.get('CF-Connecting-IP')||'unknown'}`,5,300)) return json({ok:false,error:'Too many attempts. Try later.'},429);
  let sid=getCookie(request,'jtv_verify_sid'); const headers={};
  if (!sid || !/^[a-f0-9]{64}$/.test(sid)) { sid=randomHex(); headers['Set-Cookie']=cookie('jtv_verify_sid',sid,3600); }
  const browserHash=await sha256(sid), t=now();
  let token=null, tokenHash=null;
  for(let i=0;i<50;i++) { const candidate=randomToken(), hash=await sha256(candidate); const r=await env.DB.prepare('INSERT OR IGNORE INTO issued_token_hashes(token_hash,issued_at) VALUES(?,?)').bind(hash,t).run(); if(r.meta?.changes===1){token=candidate;tokenHash=hash;break;} }
  if(!token) return json({ok:false,error:'Unable to create verification token.'},503,headers);
  await env.DB.prepare('INSERT INTO verification_tokens(token_hash,browser_hash,created_at,expires_at) VALUES(?,?,?,?)').bind(tokenHash,browserHash,t,t+3600).run();
  await env.DB.prepare('INSERT INTO browser_sessions(browser_hash,created_at,last_seen_at) VALUES(?,?,?) ON CONFLICT(browser_hash) DO UPDATE SET last_seen_at=excluded.last_seen_at').bind(browserHash,t,t).run();
  const apiKeyRow=await env.DB.prepare('SELECT api_key FROM shortlink_settings WHERE id=1').first();
  const apiKey=apiKeyRow?.api_key || env.SHORTLINK_API_KEY;
  if(!apiKey) return json({ok:false,error:'Verification service is not configured in Admin settings.'},503,headers);
  const base=(env.PUBLIC_BASE_URL||'').replace(/\/$/,'');
  if(!/^https:\/\//i.test(base)) return json({ok:false,error:'A valid HTTPS PUBLIC_BASE_URL is required.'},503,headers);
  const destination=`${base}/?token=${encodeURIComponent(token)}`;
  const api=new URL(env.SHORTLINK_API_URL||'https://shrinkme.io/api'); api.searchParams.set('api',apiKey);api.searchParams.set('url',destination);
  try {
    const resp=await fetch(api,{signal:AbortSignal.timeout(15000)}); if(!resp.ok) throw new Error('provider');
    const data=await resp.json(); const short=data.shortenedUrl||data.shorturl||data.shortened_url||data.url;
    if(data.status!=='success'||typeof short!=='string') throw new Error('provider');
    const u=new URL(short); if(!['shrinkme.io','www.shrinkme.io','shrinkme.click','www.shrinkme.click'].includes(u.hostname.toLowerCase())||u.protocol!=='https:') throw new Error('provider');
    return json({ok:true,shortlink:short},200,headers);
  } catch { return json({ok:false,error:'Could not create the verification shortlink.'},502,headers); }
}
export async function consumeVerification(request, env) {
  const url=new URL(request.url), token=(url.searchParams.get('token')||'').toUpperCase();
  if(!token) return null;
  const base = new URL(env.PUBLIC_BASE_URL);
  if (request.method !== 'GET' || url.origin !== base.origin) return json({ok:false,error:'Request rejected.'}, 403);
  const sid=getCookie(request,'jtv_verify_sid'); let ok=false;
  const withinLimit = await rateLimit(env,`verify-return:${request.headers.get('CF-Connecting-IP')||'unknown'}`,12,300);
  if(withinLimit && /^[A-Z0-9]{8}$/.test(token)&&sid&&/^[a-f0-9]{64}$/.test(sid)) {
    const hash=await sha256(token), browserHash=await sha256(sid), t=now();
    const update=await env.DB.prepare('UPDATE verification_tokens SET consumed_at=? WHERE token_hash=? AND browser_hash=? AND consumed_at IS NULL AND expires_at>?').bind(t,hash,browserHash,t).run();
    if(update.meta?.changes===1){
      await env.DB.prepare('INSERT INTO access_records(browser_hash,granted_at,expires_at) VALUES(?,?,?) ON CONFLICT(browser_hash) DO UPDATE SET granted_at=excluded.granted_at,expires_at=excluded.expires_at').bind(browserHash,t,t+3600).run(); ok=true;
    }
  }
  const clean=new URL('/',base.origin);clean.searchParams.set('verification',ok?'success':'failed');
  return new Response(null,{status:303,headers:{Location:clean.toString(),'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
export function verificationPage(){return html(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JioTV verification</title><script src="https://cdn.tailwindcss.com"></script></head><body class="bg-gray-900 text-white min-h-screen grid place-items-center p-5"><main class="bg-gray-800 p-7 rounded-xl max-w-md w-full"><h1 class="text-2xl font-bold mb-3">One-hour access verification</h1><p class="text-gray-300 mb-5">Create a browser-bound verification link. Access is granted only after the matching browser returns with its original session cookie and a valid unused token.</p><button id="go" class="bg-purple-700 rounded p-3 w-full">Get verification link</button><p id="msg" class="mt-4 text-sm"></p></main><script>document.getElementById('go').onclick=async()=>{let m=document.getElementById('msg');m.textContent='Creating link…';try{let r=await fetch('/verify/create.php',{method:'POST',headers:{'X-Requested-With':'XMLHttpRequest'}});let d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Request failed');m.innerHTML='Open this shortlink in the same browser: <a class="underline text-purple-300" target="_blank" rel="noopener" href="'+d.shortlink+'">Continue verification</a>'; }catch(e){m.textContent=e.message;}};</script></body></html>`)}
