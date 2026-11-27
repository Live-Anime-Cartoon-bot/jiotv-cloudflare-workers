<?php
// /app/settings is an admin-only entry point; no one-hour token is checked.
require_once __DIR__ . '/../admin_guard.php';
header('Location: /admin/', true, 303);
exit;
