<?php
// Shared verification and secure-session helpers. Requires HTTPS for secure cookies.
const VERIFY_TTL = 3600;
const VERIFY_DIR = __DIR__ . '/../app/assets/data/admin-security';
function verify_is_loopback_host(): bool {
 $host=strtolower((string)($_SERVER['HTTP_HOST']??''));
 // Permit insecure cookies only for local development on loopback interfaces.
 return (bool)preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/D',$host);
}
function verify_is_https_request(): bool {
 return (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') || (strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO']??'')) === 'https');
}
function verify_https(): bool {
 // HTTP is accepted only on loopback for Termux/local testing. Public hosts must use HTTPS.
 return verify_is_https_request() || verify_is_loopback_host();
}
function verify_cookie_options(int $expires): array {
 return ['expires'=>$expires,'path'=>'/','secure'=>verify_is_https_request(),'httponly'=>true,'samesite'=>'Lax'];
}
function verify_json_read(string $name, $fallback) { $p=VERIFY_DIR.'/'.$name; if(!is_file($p)) return $fallback; $v=json_decode((string)file_get_contents($p),true); return is_array($v)?$v:$fallback; }
function verify_json_write(string $name, $value): void { $p=VERIFY_DIR.'/'.$name; $tmp=$p.'.'.bin2hex(random_bytes(5)).'.tmp'; $json=json_encode($value,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR); if(file_put_contents($tmp,$json,LOCK_EX)===false || !rename($tmp,$p)) { @unlink($tmp); throw new RuntimeException('Storage write failed'); } @chmod($p,0600); }
function verify_lock(callable $fn) { $fp=fopen(VERIFY_DIR.'/storage.lock','c+'); if(!$fp) throw new RuntimeException('Storage unavailable'); try { if(!flock($fp,LOCK_EX)) throw new RuntimeException('Storage lock failed'); return $fn(); } finally { flock($fp,LOCK_UN); fclose($fp); } }
function verify_browser_id(bool $create=false): ?string { $id=$_COOKIE['jtv_verify_sid']??''; if(!preg_match('/^[a-f0-9]{64}$/',$id)) { if(!$create) return null; $id=bin2hex(random_bytes(32)); setcookie('jtv_verify_sid',$id,verify_cookie_options(time()+VERIFY_TTL)); $_COOKIE['jtv_verify_sid']=$id; } return $id; }
function verify_consume_from_request(): ?string {
 if(!isset($_GET['token'])) return null;
 $token=strtoupper((string)$_GET['token']); $sid=verify_browser_id(false);
 if(!preg_match('/^[A-Z0-9]{8}$/',$token) || !$sid) { header('Location: /?verification=failed',true,303); exit; }
 $th=hash('sha256',$token); $sh=hash('sha256',$sid); $now=time();
 $ok=verify_lock(function() use($th,$sh,$now) { $active=verify_json_read('tokens.json',[]); $record=$active[$th]??null; if(!$record || !hash_equals((string)($record['sid_hash']??''),$sh) || (int)($record['expires']??0)<=$now) return false; unset($active[$th]); verify_json_write('tokens.json',$active); $access=verify_json_read('access.json',[]); $access[$sh]=$now+VERIFY_TTL; verify_json_write('access.json',$access); return true; });
 header('Cache-Control: no-store'); header('Location: /?verification=' . ($ok?'success':'failed'),true,303); exit;
}
function verify_has_access(): bool { $sid=verify_browser_id(false); if(!$sid) return false; $sh=hash('sha256',$sid); return verify_lock(function() use($sh) { $a=verify_json_read('access.json',[]); $expiry=(int)($a[$sh]??0); if($expiry<=time()) { if(isset($a[$sh])) { unset($a[$sh]); verify_json_write('access.json',$a); } return false; } return true; }); }
function verify_cleanup_daily(): void { $now=time(); verify_lock(function() use($now) { $active=verify_json_read('tokens.json',[]); foreach($active as $k=>$v) if((int)($v['expires']??0)<=$now) unset($active[$k]); verify_json_write('tokens.json',$active); $access=verify_json_read('access.json',[]); foreach($access as $k=>$v) if((int)$v<=$now) unset($access[$k]); verify_json_write('access.json',$access); }); }
