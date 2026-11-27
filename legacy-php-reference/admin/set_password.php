<?php
// CLI only: php admin/set_password.php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__ . '/../verify/common.php';
if (!function_exists('readline')) { fwrite(STDERR, "readline() is unavailable.\n"); exit(1); }
$password = readline("Choose Admin Password (minimum 12 characters): ");
if (strlen($password) < 12) { fwrite(STDERR, "Password must be at least 12 characters.\n"); exit(1); }
$hash = password_hash($password, PASSWORD_DEFAULT);
if ($hash === false) { fwrite(STDERR, "Password hashing failed.\n"); exit(1); }
if (!is_dir(VERIFY_DIR) && !mkdir(VERIFY_DIR, 0700, true) && !is_dir(VERIFY_DIR)) {
    fwrite(STDERR, "Could not create security storage directory.\n"); exit(1);
}
if (file_put_contents(VERIFY_DIR . '/admin-password.hash', $hash . PHP_EOL, LOCK_EX) === false) {
    fwrite(STDERR, "Could not save password hash.\n"); exit(1);
}
@chmod(VERIFY_DIR . '/admin-password.hash', 0600);
fwrite(STDOUT, "Admin password saved securely.\n");
