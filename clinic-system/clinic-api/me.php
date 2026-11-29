<?php
// Tells the frontend whether a session is active (used on page load).
require __DIR__ . '/bootstrap.php';

if (empty($_SESSION['user_id'])) respond(['user' => null]);

// Added 'role' to the SELECT query
$stmt = db()->prepare('SELECT id, full_name, email, role FROM users WHERE id = ?');
$stmt->execute([$_SESSION['user_id']]);
$user = $stmt->fetch();

if (!$user) {
    respond(['user' => null]);
}

respond([
    'user' => [
        'id' => (int) $user['id'],
        'full_name' => $user['full_name'],
        'email' => $user['email'],
        'role' => $user['role'] // Added role to the response
    ]
]);