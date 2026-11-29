<?php
// Tells the frontend whether a session is active (used on page load).
require __DIR__ . '/bootstrap.php';

if (empty($_SESSION['user_id'])) respond(['user' => null]);

$stmt = db()->prepare('SELECT id, full_name, email FROM users WHERE id = ?');
$stmt->execute([$_SESSION['user_id']]);
respond(['user' => $stmt->fetch() ?: null]);
