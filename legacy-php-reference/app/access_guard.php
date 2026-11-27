<?php
/**
 * One-hour access gate for all application endpoints.
 * The public project root is intentionally left available as the verification entry point.
 */
require_once __DIR__ . '/../verify/common.php';
if (!verify_has_access()) {
    http_response_code(403);
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Access Required</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#080d18;color:#fff;font-family:Arial,sans-serif;padding:20px;box-sizing:border-box}.card{max-width:420px;width:100%;padding:30px;text-align:center;background:#131d2e;border:1px solid #26364d;border-radius:18px}h1{color:#f87171}p{color:#cbd5e1;line-height:1.6}a{display:inline-block;margin-top:12px;padding:13px 22px;border-radius:10px;background:linear-gradient(90deg,#7c3aed,#db2777);color:white;text-decoration:none}</style></head><body><main class="card"><h1>Access Required</h1><p>A valid one-hour verification is required to open this page.</p><a href="/">Get Access</a></main></body></html>';
    exit;
}
