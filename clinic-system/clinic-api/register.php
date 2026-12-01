<?php
require __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Method not allowed.'], 405);

$in    = input();
$name  = clean($in['full_name'] ?? '');
$email = strtolower(trim((string) ($in['email'] ?? '')));
$pass  = (string) ($in['password'] ?? '');
$role  = (string) ($in['role'] ?? 'patient'); 

// Ensure the role is strictly 'patient' or 'doctor'
if (!in_array($role, ['patient', 'doctor'])) {
    $role = 'patient';
}

// AUTO-ADD "Dr." TO THE NAME IF THEY ARE A DOCTOR
if ($role === 'doctor') {
    // Check if the name already starts with "Dr" (case-insensitive)
    if (strncasecmp($name, 'dr', 2) !== 0) {
        $name = 'Dr. ' . $name;
    }
}

if (mb_strlen($name) < 2 || mb_strlen($name) > 100) respond(['error' => 'Name must be 2 to 100 characters.'], 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL))      respond(['error' => 'Enter a valid email address.'], 422);
if (strlen($pass) < 8)                               respond(['error' => 'Password must be at least 8 characters.'], 422);

try {
    db()->beginTransaction();

    // 1. Insert into users table
    $stmt = db()->prepare('INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    $stmt->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT), $role]);
    
    $newUserId = db()->lastInsertId();

    // 2. Insert into doctors table (No specialty column)
    if ($role === 'doctor') {
        $docStmt = db()->prepare('INSERT INTO doctors (id, full_name) VALUES (?, ?)');
        $docStmt->execute([$newUserId, $name]);
    }

    db()->commit();

} catch (PDOException $e) {
    db()->rollBack(); 
    if ($e->getCode() === '23000') respond(['error' => 'That email is already registered.'], 409);
    respond(['error' => 'Database Error: ' . $e->getMessage()], 500); 
}

respond(['message' => 'Account created. You can log in now.'], 201);