<?php
/**
 * Admin-password session gate. This is intentionally independent of the
 * one-hour public verification token.
 */
require_once __DIR__ . '/../verify/common.php';
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_name('jtv_admin');
    session_set_cookie_params([
        'lifetime' => 0, 'path' => '/',
        'secure' => verify_is_https_request(),
        'httponly' => true, 'samesite' => 'Strict'
    ]);
    session_start();
}
function jtv_admin_is_logged_in(): bool {
    return !empty($_SESSION['admin_ok']) && !empty($_SESSION['admin_at'])
        && (int)$_SESSION['admin_at'] > time() - 3600;
}
if (!jtv_admin_is_logged_in()) {
    $requested = (string)($_SERVER['REQUEST_URI'] ?? '/admin/');
    if ($requested === '' || $requested[0] !== '/' || str_starts_with($requested, '//')) {
        $requested = '/admin/';
    }
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Location: /admin/?next=' . rawurlencode($requested), true, 303);
    exit;
}
