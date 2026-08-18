<?php
require __DIR__ . '/config.php';

$action = $_GET['action'] ?? '';

switch ($action) {

    case 'me': {
        $u = currentUser();
        respond(['user' => $u]);
    }

    case 'login': {
        $in = input();
        $username = trim($in['username'] ?? '');
        $password = $in['password'] ?? '';
        if ($username === '' || $password === '') fail('Please enter both a username and password.');

        $stmt = $pdo->prepare("SELECT * FROM users WHERE username = ?");
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password'])) {
            fail('Incorrect username or password. Students must register first.', 401);
        }

        $_SESSION['user_id'] = $user['user_id'];
        $_SESSION['role'] = $user['role'];
        $_SESSION['username'] = $user['username'];
        $_SESSION['fullname'] = $user['full_name'];

        respond(['user' => currentUser()]);
    }

    case 'register': {
        $in = input();
        $fullname = trim($in['fullname'] ?? '');
        $studentNo = trim($in['studentId'] ?? '');
        $email = trim($in['email'] ?? '');
        $username = trim($in['username'] ?? '');
        $password = $in['password'] ?? '';

        if (!$fullname || !$studentNo || !$email || !$username || !$password) {
            fail('All fields are required.');
        }
        if (strlen($password) < 4) fail('Password must be at least 4 characters.');

        $stmt = $pdo->prepare("SELECT user_id FROM users WHERE username = ? OR email = ?");
        $stmt->execute([$username, $email]);
        if ($stmt->fetch()) fail('That username or email is already taken. Please choose another.');

        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $pdo->prepare(
            "INSERT INTO users (full_name, username, email, password, role, student_no) VALUES (?, ?, ?, ?, 'student', ?)"
        );
        $stmt->execute([$fullname, $username, $email, $hash, $studentNo]);

        respond(['success' => true]);
    }

    case 'logout': {
        $_SESSION = [];
        session_destroy();
        respond(['success' => true]);
    }

    default:
        fail('Unknown action.', 404);
}
