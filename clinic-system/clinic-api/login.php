<?php
require __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Method not allowed.'], 405);

$in    = input();
$email = strtolower(trim((string) ($in['email'] ?? '')));
$pass  = (string) ($in['password'] ?? '');

// 1. Added 'role' to the SELECT query
$stmt = db()->prepare('SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?');
$stmt->execute([$email]);
$user = $stmt->fetch();

// Same message for unknown email and wrong password, so attackers can't tell which was wrong.
if (!$user || !password_verify($pass, $user['password_hash'])) {
    respond(['error' => 'Incorrect email or password.'], 401);
}

session_regenerate_id(true);   // prevents session fixation
$_SESSION['user_id'] = (int) $user['id'];
$_SESSION['role'] = $user['role']; // Store role in session for security

respond([
    'user' => [
        'id' => (int) $user['id'], 
        'full_name' => $user['full_name'], 
        'email' => $user['email'],
        'role' => $user['role'] // 2. Added role to the response
    ]
]);