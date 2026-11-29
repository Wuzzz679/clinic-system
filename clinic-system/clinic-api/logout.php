<?php
require __DIR__ . '/bootstrap.php';
$_SESSION = [];
session_destroy();
respond(['message' => 'Logged out.']);
