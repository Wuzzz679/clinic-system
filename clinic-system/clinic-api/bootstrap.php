<?php
// Shared setup: JSON headers, error handling, sessions, PDO connection, helpers.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');      // never show PHP errors to users
error_reporting(E_ALL);              // but still log them

session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();

// Any uncaught error becomes a generic message; details go to the server log only.
set_exception_handler(function (Throwable $e) {
    error_log($e->getMessage());
    respond(['error' => 'Something went wrong. Please try again.'], 500);
});

function respond(array $data, int $code = 200): never {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO('mysql:host=localhost;dbname=clinic_db;charset=utf8mb4', 'root', '', [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,   // real prepared statements
        ]);
    }
    return $pdo;
}

function input(): array {
    $data = json_decode(file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}

// Sanitize free text: remove HTML tags and surrounding whitespace.
function clean(mixed $value): string {
    return trim(strip_tags((string) $value));
}

function require_login(): int {
    if (empty($_SESSION['user_id'])) {
        respond(['error' => 'Please log in first.'], 401);
    }
    return (int) $_SESSION['user_id'];
}
