<?php
require __DIR__ . '/config.php';
requireAdmin();

$rows = $pdo->query("
    SELECT u.user_id, u.full_name, u.username, u.email, u.student_no,
           (SELECT COUNT(*) FROM transactions t WHERE t.user_id = u.user_id AND t.status = 'Borrowed') AS active_borrows
    FROM users u
    WHERE u.role = 'student'
    ORDER BY u.full_name
")->fetchAll();

respond(['students' => array_map(fn($r) => [
    'id' => (int)$r['user_id'],
    'fullname' => $r['full_name'],
    'username' => $r['username'],
    'email' => $r['email'],
    'studentId' => $r['student_no'],
    'activeBorrows' => (int)$r['active_borrows'],
], $rows)]);
