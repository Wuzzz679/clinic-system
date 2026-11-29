<?php
require __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Method not allowed.'], 405);

$in    = input();
$name  = clean($in['full_name'] ?? '');
$email = strtolower(trim((string) ($in['email'] ?? '')));
$pass  = (string) ($in['password'] ?? '');

if (mb_strlen($name) < 2 || mb_strlen($name) > 100) respond(['error' => 'Name must be 2 to 100 characters.'], 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL))      respond(['error' => 'Enter a valid email address.'], 422);
if (strlen($pass) < 8)                               respond(['error' => 'Password must be at least 8 characters.'], 422);

try {
    $stmt = db()->prepare('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)');
    $stmt->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT)]);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') respond(['error' => 'That email is already registered.'], 409);
    throw $e;
}
respond(['message' => 'Account created. You can log in now.'], 201);
