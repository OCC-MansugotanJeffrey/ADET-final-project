<?php
require_once __DIR__ . '/_auth.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    require_login();
    $stmt = $pdo->query("SELECT * FROM belt_ranks ORDER BY sequence ASC, id ASC");
    respond($stmt->fetchAll(PDO::FETCH_ASSOC));
}

require_head();
$d = body();
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

function sanitize_belt_color($raw): ?string {
    $c = trim((string)($raw ?? ''));
    if ($c === '') return null;
    if (!preg_match('/^#[0-9A-Fa-f]{6}$/', $c)) {
        respond(['error' => 'Invalid belt color hex code'], 400);
    }
    return strtoupper($c);
}

try {
    if ($method === 'POST') {
        $name = trim($d['name'] ?? '');
        if ($name === '' || !isset($d['sequence'], $d['min_classes'], $d['min_months'])) {
            respond(['error' => 'Name, sequence, minimum classes, and minimum months are required'], 400);
        }
        $color = sanitize_belt_color($d['color'] ?? null);
        $stmt = $pdo->prepare("INSERT INTO belt_ranks (name, color, sequence, min_classes, min_months) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([$name, $color, (int)$d['sequence'], (int)$d['min_classes'], (int)$d['min_months']]);
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'PUT') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $name = trim($d['name'] ?? '');
        if ($name === '' || !isset($d['sequence'], $d['min_classes'], $d['min_months'])) {
            respond(['error' => 'All fields are required'], 400);
        }
        $color = sanitize_belt_color($d['color'] ?? null);
        $stmt = $pdo->prepare("UPDATE belt_ranks SET name = ?, color = ?, sequence = ?, min_classes = ?, min_months = ? WHERE id = ?");
        $stmt->execute([$name, $color, (int)$d['sequence'], (int)$d['min_classes'], (int)$d['min_months'], $id]);
        respond(['updated' => true]);
    }

    if ($method === 'DELETE') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $stmt = $pdo->prepare("DELETE FROM belt_ranks WHERE id = ?");
        $stmt->execute([$id]);
        respond(['deleted' => true]);
    }
} catch (PDOException $e) {
    handle_db_error($e);
}

respond(['error' => 'Method not allowed'], 405);
