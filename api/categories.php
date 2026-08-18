<?php
require __DIR__ . '/config.php';

$action = $_GET['action'] ?? ($_SERVER['REQUEST_METHOD'] === 'POST' ? 'create' : 'list');

switch ($action) {

    case 'list': {
        $rows = $pdo->query("SELECT * FROM categories ORDER BY category_name")->fetchAll();
        respond(['categories' => array_map(fn($r) => [
            'id' => (int)$r['category_id'],
            'name' => $r['category_name'],
        ], $rows)]);
    }

    case 'create': {
        requireAdmin();
        $name = trim(input()['name'] ?? '');
        if (!$name) fail('Category name is required.');
        $stmt = $pdo->prepare("SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?)");
        $stmt->execute([$name]);
        if ($stmt->fetch()) fail('That category already exists.');
        $pdo->prepare("INSERT INTO categories (category_name) VALUES (?)")->execute([$name]);
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    case 'update': {
        requireAdmin();
        $id = $_GET['id'] ?? '';
        $name = trim(input()['name'] ?? '');
        if (!$id || !$name) fail('Missing id or name.');
        $pdo->prepare("UPDATE categories SET category_name=? WHERE category_id=?")->execute([$name, $id]);
        respond(['success' => true]);
    }

    case 'delete': {
        requireAdmin();
        $id = $_GET['id'] ?? '';
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM books WHERE category_id=?");
        $stmt->execute([$id]);
        if ($stmt->fetch()['c'] > 0) fail("Can't delete a category that still has books assigned to it.");
        $pdo->prepare("DELETE FROM categories WHERE category_id=?")->execute([$id]);
        respond(['success' => true]);
    }

    default:
        fail('Unknown action.', 404);
}
