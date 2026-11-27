<?php
// /app/Home is public and does not require a one-hour verification token.
header('Location: /', true, 302);
exit;
