<?php
require __DIR__ . '/bootstrap.php';
require_login();

// Fetch all doctors from the doctors table
$stmt = db()->query('SELECT id, full_name FROM doctors ORDER BY full_name');
$doctors = $stmt->fetchAll();

respond(['doctors' => $doctors]);