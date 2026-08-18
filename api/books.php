<?php
require __DIR__ . '/config.php';

$action = $_GET['action'] ?? ($_SERVER['REQUEST_METHOD'] === 'POST' ? 'create' : 'list');

function bookRow(PDO $pdo, array $r): array {
    return [
        'id' => (int)$r['book_id'],
        'title' => $r['title'],
        'author' => $r['author'],
        'isbn' => $r['isbn'],
        'category' => (int)$r['category_id'],
        'categoryName' => $r['category_name'] ?? null,
        'publisher' => $r['publisher'],
        'year' => (int)$r['published_year'],
        'quantity' => (int)$r['quantity'],
        'available' => (int)$r['quantity'] - (int)$r['borrowed_count'],
    ];
}

const BOOK_SELECT = "
    SELECT b.*, c.category_name,
           (SELECT COUNT(*) FROM transactions t WHERE t.book_id = b.book_id AND t.status = 'Borrowed') AS borrowed_count
    FROM books b
    JOIN categories c ON c.category_id = b.category_id
";

switch ($action) {

    case 'list': {
        $term = trim($_GET['search'] ?? '');
        $categoryId = $_GET['category'] ?? '';

        $sql = BOOK_SELECT . " WHERE 1=1";
        $params = [];
        if ($term !== '') {
            $sql .= " AND (b.title LIKE ? OR b.author LIKE ? OR c.category_name LIKE ?)";
            $like = "%$term%";
            array_push($params, $like, $like, $like);
        }
        if ($categoryId !== '') {
            $sql .= " AND b.category_id = ?";
            $params[] = $categoryId;
        }
        $sql .= " ORDER BY b.book_id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        respond(['books' => array_map(fn($r) => bookRow($pdo, $r), $stmt->fetchAll())]);
    }

    case 'get': {
        $id = $_GET['id'] ?? '';
        $stmt = $pdo->prepare(BOOK_SELECT . " WHERE b.book_id = ?");
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) fail('Book not found.', 404);
        respond(['book' => bookRow($pdo, $row)]);
    }

    case 'create': {
        
        requireAdmin();
        $in = input();
        foreach (['title', 'author', 'isbn', 'category', 'publisher', 'year', 'quantity'] as $f) {
            if (!isset($in[$f]) || $in[$f] === '') fail("Missing field: $f");
        }
        $stmt = $pdo->prepare(
            "INSERT INTO books (category_id, title, author, isbn, publisher, published_year, quantity)
             VALUES (?, ?, ?, ?, ?, ?, ?)"
        );
        try {
            $stmt->execute([
                $in['category'], $in['title'], $in['author'], $in['isbn'],
                $in['publisher'], $in['year'], $in['quantity'],
            ]);
        } catch (PDOException $e) {
            fail('Could not add book (is the ISBN already in use?)');
        }
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    case 'update': {
        requireAdmin();
        $id = $_GET['id'] ?? '';
        $in = input();
        if (!$id) fail('Missing book id.');
        $stmt = $pdo->prepare(
            "UPDATE books SET category_id=?, title=?, author=?, isbn=?, publisher=?, published_year=?, quantity=?
             WHERE book_id=?"
        );
        $stmt->execute([
            $in['category'], $in['title'], $in['author'], $in['isbn'],
            $in['publisher'], $in['year'], $in['quantity'], $id,
        ]);
        respond(['success' => true]);
    }

    case 'delete': {
        requireAdmin();
        $id = $_GET['id'] ?? '';
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM transactions WHERE book_id=? AND status IN ('Pending','Borrowed')");
        $stmt->execute([$id]);
        if ($stmt->fetch()['c'] > 0) fail("Can't delete a book with pending or active borrow requests.");
        $pdo->prepare("DELETE FROM books WHERE book_id=?")->execute([$id]);
        respond(['success' => true]);
    }

    default:
        fail('Unknown action.', 404);
}
