<?php
/* ============================================================
   Athenaeum — shared DB connection + helpers
   Edit DB_USER / DB_PASS below to match your XAMPP MySQL setup.
   ============================================================ */

define('DB_HOST', 'localhost');
define('DB_NAME', 'library_system');
define('DB_USER', 'root');
define('DB_PASS', '');          // default XAMPP root password is blank

header('Content-Type: application/json; charset=utf-8');

// Allow the frontend (same origin, but be permissive for local dev) to send/receive cookies
session_start();

try {
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]);
    exit;
}

function input(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function respond($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function fail(string $message, int $code = 400): void {
    respond(['error' => $message], $code);
}

function currentUser(): ?array {
    if (empty($_SESSION['user_id'])) return null;
    return [
        'id' => (int)$_SESSION['user_id'],
        'role' => $_SESSION['role'],
        'username' => $_SESSION['username'],
        'fullname' => $_SESSION['fullname'],
    ];
}

function requireLogin(): array {
    $u = currentUser();
    if (!$u) fail('Not logged in.', 401);
    return $u;
}

function requireAdmin(): array {
    $u = requireLogin();
    if ($u['role'] !== 'admin') fail('Admins only.', 403);
    return $u;
}
