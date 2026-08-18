<?php
require __DIR__ . '/config.php';

$action = $_GET['action'] ?? ($_SERVER['REQUEST_METHOD'] === 'POST' ? 'create' : 'all');

const TX_SELECT = "
    SELECT t.*, u.full_name AS student_name, b.title AS book_title, b.category_id
    FROM transactions t
    JOIN users u ON u.user_id = t.user_id
    JOIN books b ON b.book_id = t.book_id
";

function txRow(array $r): array {
    return [
        'id' => (int)$r['id'],
        'studentId' => (int)$r['user_id'],
        'studentName' => $r['student_name'],
        'bookId' => (int)$r['book_id'],
        'bookTitle' => $r['book_title'],
        'status' => strtolower($r['status']), // pending | borrowed | returned | rejected
        'requestDate' => $r['created_at'],
        'approveDate' => $r['borrow_date'],
        'dueDate' => $r['due_date'],
        'returnDate' => $r['return_date'],
        'rejectionReason' => $r['rejection_reason'],
    ];
}

switch ($action) {

    // All transactions — admin dashboard / reports
    case 'all': {
        requireAdmin();
        $rows = $pdo->query(TX_SELECT . " ORDER BY t.created_at DESC")->fetchAll();
        respond(['transactions' => array_map('txRow', $rows)]);
    }

    // The logged-in student's own transactions
    case 'mine': {
        $u = requireLogin();
        $stmt = $pdo->prepare(TX_SELECT . " WHERE t.user_id = ? ORDER BY t.created_at DESC");
        $stmt->execute([$u['id']]);
        respond(['transactions' => array_map('txRow', $stmt->fetchAll())]);
    }

    // Filter by status — admin (Pending Requests / Confirm Returns views)
    case 'byStatus': {
        requireAdmin();
        $status = ucfirst(strtolower($_GET['status'] ?? ''));
        $stmt = $pdo->prepare(TX_SELECT . " WHERE t.status = ? ORDER BY t.created_at ASC");
        $stmt->execute([$status]);
        respond(['transactions' => array_map('txRow', $stmt->fetchAll())]);
    }

    // Create a borrow request (student)
    case 'create': {
        $u = requireLogin();
        if ($u['role'] !== 'student') fail('Only students can request to borrow books.');
        $bookId = input()['bookId'] ?? null;
        if (!$bookId) fail('Missing bookId.');

        // available copies check
        $stmt = $pdo->prepare("
            SELECT b.quantity,
                   (SELECT COUNT(*) FROM transactions t WHERE t.book_id=b.book_id AND t.status='Borrowed') AS borrowed
            FROM books b WHERE b.book_id = ?
        ");
        $stmt->execute([$bookId]);
        $book = $stmt->fetch();
        if (!$book) fail('This book no longer exists.', 404);
        if ($book['quantity'] - $book['borrowed'] <= 0) fail('No copies of this book are currently available.');

        $stmt = $pdo->prepare("SELECT id FROM transactions WHERE user_id=? AND book_id=? AND status IN ('Pending','Borrowed')");
        $stmt->execute([$u['id'], $bookId]);
        if ($stmt->fetch()) fail('You already have an active request or loan for this book.');

        $pdo->prepare("INSERT INTO transactions (user_id, book_id, status) VALUES (?, ?, 'Pending')")
            ->execute([$u['id'], $bookId]);
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    // Approve a pending request (admin)
    case 'approve': {
        $admin = requireAdmin();
        $id = $_GET['id'] ?? '';
        $stmt = $pdo->prepare("SELECT * FROM transactions WHERE id=? AND status='Pending'");
        $stmt->execute([$id]);
        $tx = $stmt->fetch();
        if (!$tx) fail('Request not found or already handled.', 404);

        $stmt = $pdo->prepare("
            SELECT b.quantity, (SELECT COUNT(*) FROM transactions t WHERE t.book_id=b.book_id AND t.status='Borrowed') borrowed
            FROM books b WHERE b.book_id = ?
        ");
        $stmt->execute([$tx['book_id']]);
        $book = $stmt->fetch();
        if ($book['quantity'] - $book['borrowed'] <= 0) fail('No copies available to approve this request.');

        $pdo->prepare("UPDATE transactions SET status='Borrowed', approved_by=?, borrow_date=CURDATE(), due_date=DATE_ADD(CURDATE(), INTERVAL 14 DAY) WHERE id=?")
            ->execute([$admin['id'], $id]);
        respond(['success' => true]);
    }

    // Reject a pending request (admin)
    case 'reject': {
        $admin = requireAdmin();
        $id = $_GET['id'] ?? '';
        $reason = input()['reason'] ?? null;
        $stmt = $pdo->prepare("UPDATE transactions SET status='Rejected', approved_by=?, rejection_reason=? WHERE id=? AND status='Pending'");
        $stmt->execute([$admin['id'], $reason, $id]);
        respond(['success' => true]);
    }

    // Confirm a return (admin)
    case 'return': {
        requireAdmin();
        $id = $_GET['id'] ?? '';
        $stmt = $pdo->prepare("UPDATE transactions SET status='Returned', return_date=CURDATE() WHERE id=? AND status='Borrowed'");
        $stmt->execute([$id]);
        respond(['success' => true]);
    }

    default:
        fail('Unknown action.', 404);
}
