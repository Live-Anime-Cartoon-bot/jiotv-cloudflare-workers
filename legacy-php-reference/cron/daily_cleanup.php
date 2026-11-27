<?php
// Add to crontab (Asia/Kolkata): CRON_TZ=Asia/Kolkata then 0 0 * * * /usr/bin/php /path/to/Jiotv/cron/daily_cleanup.php
require_once __DIR__.'/../verify/common.php';
date_default_timezone_set('Asia/Kolkata');
verify_lock(function(){
  $active=verify_json_read('tokens.json',[]); $active=[]; verify_json_write('tokens.json',$active);
  $access=verify_json_read('access.json',[]); foreach($access as $k=>$expiry) if((int)$expiry<=time()) unset($access[$k]); verify_json_write('access.json',$access);
  // Preserve issued-token hashes permanently to prevent token reuse; used/expired active records are removed.
});
echo "Daily verification cleanup complete\n";
