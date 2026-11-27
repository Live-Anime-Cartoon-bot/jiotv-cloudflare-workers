<?php
require_once __DIR__.'/../verify/common.php';
if(session_status()!==PHP_SESSION_ACTIVE){ session_name('jtv_admin'); session_set_cookie_params(['lifetime'=>0,'path'=>'/','secure'=>verify_is_https_request(),'httponly'=>true,'samesite'=>'Strict']); session_start(); }
function admin_logged_in(): bool { return !empty($_SESSION['admin_ok']) && !empty($_SESSION['admin_at']) && $_SESSION['admin_at']>time()-3600; }
function admin_redirect(): never {
 $next=(string)($_GET['next']??$_POST['next']??'/admin');
 if($next==='' || $next[0]!=='/' || str_starts_with($next,'//') || preg_match('/[\\r\\n]/',$next)) $next='/admin';
 header('Location: '.$next,true,303); exit;
 }
function admin_csrf(): string { if(empty($_SESSION['csrf'])) $_SESSION['csrf']=bin2hex(random_bytes(32)); return $_SESSION['csrf']; }
function admin_check_csrf(): void { if(!hash_equals($_SESSION['csrf']??'',$_POST['csrf']??'')) { http_response_code(403); exit('CSRF validation failed.'); } }
$error=''; $notice='';
if($_SERVER['REQUEST_METHOD']==='POST') {
 $action=$_POST['action']??'';
 if($action==='login') {
  admin_check_csrf();
  $stored=trim((string)@file_get_contents(VERIFY_DIR.'/admin-password.hash'));
  if($stored!=='' && password_verify((string)($_POST['password']??''),$stored)) { session_regenerate_id(true); $_SESSION['admin_ok']=true; $_SESSION['admin_at']=time(); $_SESSION['csrf']=bin2hex(random_bytes(32)); admin_redirect(); }
  $error='Access Denied';
 } elseif(admin_logged_in()) {
  admin_check_csrf();
  if($action==='logout') { $_SESSION=[]; if(ini_get('session.use_cookies')) { $p=session_get_cookie_params(); setcookie(session_name(),'',time()-42000,$p['path'],$p['domain'],$p['secure'],$p['httponly']); } session_destroy(); admin_redirect(); }
  if($action==='save_key') { $key=trim((string)($_POST['api_key']??'')); if($key==='' || strlen($key)>500 || preg_match('/\s/',$key)) $error='Enter a valid ShrinkMe API key.'; else { verify_json_write('shortlink.json',['api_key'=>$key,'updated_at'=>time()]); $notice='Saved'; } }
 }
}
$logged=admin_logged_in();
?><!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Anime Cartoon – Admin</title><script src="https://cdn.tailwindcss.com"></script><style>body{background:#111827;color:#f3f4f6}.gradient{background:linear-gradient(45deg,#8b5cf6,#ec4899);-webkit-background-clip:text;-webkit-text-fill-color:transparent}</style></head><body class="min-h-screen"><main class="max-w-3xl mx-auto p-4 sm:p-8"><header class="mb-8"><a href="/" class="text-sm text-gray-400">← Website</a><h1 class="text-3xl font-bold gradient mt-3">Anime Cartoon Admin</h1><p class="text-gray-400 mt-2">Secure administration dashboard</p></header>
<?php if($error): ?><div class="bg-red-900/60 border border-red-700 rounded-lg p-3 mb-4"><?=htmlspecialchars($error,ENT_QUOTES,'UTF-8')?></div><?php endif; ?><?php if($notice): ?><div class="bg-green-900/60 border border-green-700 rounded-lg p-3 mb-4">Saved</div><?php endif; ?>
<?php if(!$logged): ?><section class="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-md"><h2 class="text-xl font-semibold mb-4">Admin Login</h2><form method="post" autocomplete="off"><input type="hidden" name="next" value="<?=htmlspecialchars((string)($_GET['next']??'/admin'),ENT_QUOTES,'UTF-8')?>"><input type="hidden" name="action" value="login"><input type="hidden" name="csrf" value="<?=htmlspecialchars(admin_csrf(),ENT_QUOTES,'UTF-8')?>"><label class="block text-sm mb-2" for="password">Admin Password</label><input id="password" name="password" type="password" required autocomplete="current-password" class="w-full p-3 rounded-lg bg-gray-900 border border-gray-600 mb-4"><button class="w-full p-3 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 font-semibold">Login</button></form></section>
<?php else: ?><section class="bg-gray-800 border border-gray-700 rounded-xl p-5 mb-5"><div class="flex flex-wrap gap-3"><a href="/app/login/" class="px-4 py-3 rounded-lg bg-purple-700">Login</a><a href="/app/login/logout.php" class="px-4 py-3 rounded-lg bg-gray-700">Logout</a><button id="playlistBtn" class="px-4 py-3 rounded-lg bg-gray-700">Playlist Management</button></div><form method="post" class="mt-4"><input type="hidden" name="action" value="logout"><input type="hidden" name="csrf" value="<?=htmlspecialchars(admin_csrf(),ENT_QUOTES,'UTF-8')?>"><button class="text-sm text-red-300 underline">Admin Logout</button></form></section>
<section class="bg-gray-800 border border-gray-700 rounded-xl p-5"><h2 class="text-xl font-semibold mb-2">Shortlink API Settings</h2><p class="text-gray-400 text-sm mb-4">API key is stored server-side and is never sent to browser JavaScript.</p><form method="post"><input type="hidden" name="action" value="save_key"><input type="hidden" name="csrf" value="<?=htmlspecialchars(admin_csrf(),ENT_QUOTES,'UTF-8')?>"><label for="api_key" class="block mb-2 text-sm">SHORTLINK_API_KEY</label><input id="api_key" name="api_key" type="password" autocomplete="new-password" required class="w-full p-3 rounded-lg bg-gray-900 border border-gray-600 mb-4" placeholder="Enter ShrinkMe API key"><button class="px-6 py-3 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 font-semibold">Saved</button></form></section>
<div id="playlistPanel" class="hidden bg-gray-800 border border-gray-700 rounded-xl p-5 mt-5"><h2 class="text-xl font-semibold mb-3">Playlist Management</h2><p class="text-sm text-gray-400 mb-3">Copy the current playlist URL for a compatible player.</p><div class="flex gap-2"><input id="playlistUrl" readonly class="min-w-0 flex-1 p-3 rounded-lg bg-gray-900 border border-gray-600"><button id="copyPlaylist" class="px-4 rounded-lg bg-purple-700">Copy</button></div></div>
<?php endif; ?></main><?php if($logged): ?><script>document.getElementById('playlistBtn').addEventListener('click',()=>{const p=document.getElementById('playlistPanel');p.classList.toggle('hidden');const u=new URL('app/playlist.php',location.origin);document.getElementById('playlistUrl').value=u.href;});document.getElementById('copyPlaylist').addEventListener('click',async()=>{const el=document.getElementById('playlistUrl');try{await navigator.clipboard.writeText(el.value);document.getElementById('copyPlaylist').textContent='Copied';}catch(e){el.select();document.execCommand('copy');document.getElementById('copyPlaylist').textContent='Copied';}});</script><?php endif; ?></body></html>
