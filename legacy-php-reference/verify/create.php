<?php
// This endpoint must always return JSON, even when PHP emits a warning.
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ob_start();
set_error_handler(static function(int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) return false;
    throw new ErrorException($message, 0, $severity, $file, $line);
});
require_once __DIR__.'/common.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function out(int $status,array $body): void {
    while (ob_get_level() > 0) { ob_end_clean(); }
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
if($_SERVER['REQUEST_METHOD']!=='POST') out(405,['ok'=>false,'error'=>'Method not allowed']);
if(!verify_https()) out(400,['ok'=>false,'error'=>'HTTPS is required for secure verification cookies.']);
if(($_SERVER['HTTP_X_REQUESTED_WITH']??'')!=='XMLHttpRequest') out(403,['ok'=>false,'error'=>'Request rejected.']);
try {
 $sid=verify_browser_id(true); $keyData=verify_json_read('shortlink.json',[]); $apiKey=(string)($keyData['api_key']??'');
 if($apiKey==='') out(503,['ok'=>false,'error'=>'Verification service is not configured.']);
 $alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; $token='';
 verify_lock(function() use (&$token,$alphabet,$sid) { $active=verify_json_read('tokens.json',[]); $issued=verify_json_read('issued.json',[]); for($i=0;$i<100;$i++){ $candidate=''; for($j=0;$j<8;$j++) $candidate.=$alphabet[random_int(0,strlen($alphabet)-1)]; $hash=hash('sha256',$candidate); if(!isset($issued[$hash])&&!isset($active[$hash])) { $token=$candidate; $issued[$hash]=time(); $active[$hash]=['sid_hash'=>hash('sha256',$sid),'created'=>time(),'expires'=>time()+VERIFY_TTL]; verify_json_write('issued.json',$issued); verify_json_write('tokens.json',$active); return; } } throw new RuntimeException('Unable to allocate unique token'); });
 $baseHost=(string)($_SERVER['HTTP_HOST']??'');
 if(!preg_match('/^(?:[A-Za-z0-9.-]+|\[::1\])(?::[0-9]{1,5})?$/D',$baseHost)) throw new RuntimeException('Invalid host');
 // Build a local HTTP destination only for loopback Termux development; all public deployments stay HTTPS.
 $scheme=verify_is_loopback_host() && !verify_is_https_request() ? 'http' : 'https';
 $dest=$scheme.'://'.$baseHost.'/?token='.rawurlencode($token); $api='https://shrinkme.io/api?'.http_build_query(['api'=>$apiKey,'url'=>$dest]);
 if(!function_exists('curl_init')) throw new RuntimeException('PHP cURL extension is required for ShrinkMe.');
 $ch=curl_init($api); curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>10,CURLOPT_TIMEOUT=>20,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2]); $body=curl_exec($ch); $code=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE); $err=curl_error($ch);
 if($body===false||$code<200||$code>=300) throw new RuntimeException('Shortlink provider request failed.');
 $json=json_decode((string)$body,true);
 if(!is_array($json)) throw new RuntimeException('Shortlink provider returned non-JSON response.');
 $short=$json['shortenedUrl']??$json['shorturl']??$json['shortened_url']??$json['url']??null;
 if(($json['status']??'')!=='success') { $providerMessage=$json['message']??'Unknown provider error'; if(is_array($providerMessage)) $providerMessage=implode('; ',array_map('strval',$providerMessage)); error_log('ShrinkMe API error: '.substr((string)$providerMessage,0,500)); throw new RuntimeException('Shortlink provider returned an error.'); }
 $shortHost=strtolower((string)(parse_url((string)$short,PHP_URL_HOST)??''));
 if(!is_string($short) || !filter_var($short,FILTER_VALIDATE_URL) || !in_array(parse_url($short,PHP_URL_SCHEME),['http','https'],true) || !in_array($shortHost,['shrinkme.io','www.shrinkme.io','shrinkme.click','www.shrinkme.click'],true)) throw new RuntimeException('Shortlink provider returned an invalid response.');
 out(200,['ok'=>true,'shortlink'=>$short]);
} catch(Throwable $e) { error_log('JioTV verification error: '.$e->getMessage()); out(502,['ok'=>false,'error'=>'Could not create the verification shortlink. Please try again later.']); }
