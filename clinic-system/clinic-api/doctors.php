<?php
require __DIR__ . '/bootstrap.php';
require_login();
respond(['doctors' => db()->query('SELECT id, full_name, specialty FROM doctors ORDER BY full_name')->fetchAll()]);
