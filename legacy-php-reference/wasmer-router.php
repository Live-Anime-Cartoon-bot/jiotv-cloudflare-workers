<?php
/**
 * Wasmer PHP built-in-server router.
 * Keeps the application's private credential directory inaccessible because
 * Apache .htaccess rules are not evaluated by PHP's built-in web server.
 */
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = rawurldecode($path);

// Public Home and password-protected admin routes do not use the one-hour token.
$isPublicHome = (bool)preg_match('~^/app/Home(?:/|$)~i', $path);
$isAdminPasswordRoute = (bool)preg_match('~^/(?:Admin|admin)(?:/|$)|^/app/(?:settings|login)(?:/|$)~i', $path);
// Apply the one-hour gate to application PHP endpoints, not static files.
// The homepage needs JS/CSS assets to load before a user can create a verification link.
$isAppPhpEndpoint = (bool)preg_match('~^/app(?:/|$)~i', $path)
    && strtolower(pathinfo($path, PATHINFO_EXTENSION)) === 'php';
if ($isAppPhpEndpoint && !$isPublicHome && !$isAdminPasswordRoute) {
    require_once __DIR__ . '/app/access_guard.php';
}

// Normalize requested friendly route names for the PHP built-in server.
if (preg_match('~^/Admin/?$~i', $path)) {
    require __DIR__ . '/admin/index.php';
    return true;
}
if (preg_match('~^/app/settings/?$~i', $path)) {
    require __DIR__ . '/app/settings/index.php';
    return true;
}
if (preg_match('~^/app/Home/?$~i', $path)) {
    require __DIR__ . '/app/Home/index.php';
    return true;
}

// Protect stored login credentials, encryption keys, cookies and dotfiles.
if (preg_match('~(?:^|/)assets/data(?:/|$)~i', $path)
    || preg_match('~(?:^|/)\.[^/]*~', $path)
    || preg_match('~\.jtv$~i', $path)
) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not Found';
    return true;
}

// Let PHP's built-in server serve existing PHP scripts and static assets.
$file = __DIR__ . $path;
if ($path !== '/' && is_file($file)) {
    return false;
}

// The application's homepage is the project-root index.php.
if ($path === '/' || $path === '') {
    require __DIR__ . '/index.php';
    return true;
}

http_response_code(404);
header('Content-Type: text/plain; charset=utf-8');
echo 'Not Found';
return true;
