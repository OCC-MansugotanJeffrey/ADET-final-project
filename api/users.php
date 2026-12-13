<?php
require_once __DIR__ . '/_auth.php';

require_head();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

if ($method === 'GET') {
    if (isset($_GET['page'])) {
        $page = max(1, (int)$_GET['page']);
        $limit = max(1, min(100, (int)($_GET['limit'] ?? 15)));
        $offset = ($page - 1) * $limit;
        $role = trim($_GET['role'] ?? '');
        $search = trim($_GET['search'] ?? '');

        $where = [];
        $params = [];

        if ($role !== '') {
            $where[] = "u.role = ?";
            $params[] = $role;
        }
        if ($search !== '') {
            $where[] = "(s.full_name LIKE ? OR u.username LIKE ?)";
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
        }

        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM users u
             LEFT JOIN students s ON u.student_id = s.id
             $whereSql"
        );
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT u.id, u.username, u.role, u.student_id, s.full_name AS student_name
             FROM users u
             LEFT JOIN students s ON u.student_id = s.id
             $whereSql
             ORDER BY COALESCE(s.full_name, u.username) ASC, u.id DESC
             LIMIT $limit OFFSET $offset"
        );
        $stmt->execute($params);

        $takenIds = $pdo->query("SELECT student_id FROM users WHERE student_id IS NOT NULL")
            ->fetchAll(PDO::FETCH_COLUMN);

        respond([
            'data' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'takenStudentIds' => array_map('intval', $takenIds),
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'totalPages' => max(1, (int)ceil($total / $limit)),
            ],
        ]);
    }

    $stmt = $pdo->query(
        "SELECT u.id, u.username, u.role, u.student_id, s.full_name AS student_name
         FROM users u
         LEFT JOIN students s ON u.student_id = s.id
         ORDER BY u.id ASC"
    );
    respond($stmt->fetchAll(PDO::FETCH_ASSOC));
}

$d = body();

try {
    if ($method === 'POST') {
        $username = trim($d['username'] ?? '');
        $password = $d['password'] ?? '';
        $role = $d['role'] ?? 'student';
        $studentId = ($role === 'student' && !empty($d['student_id'])) ? (int)$d['student_id'] : null;

        if ($username === '' || strlen($password) < 8) {
            respond(['error' => 'Username and an 8+ character password are required'], 400);
        }
        if ($role === 'student') {
            if (!$studentId) {
                respond(['error' => 'Student role must be linked to a student record'], 400);
            }
            $chk = $pdo->prepare("SELECT id FROM users WHERE student_id = ? LIMIT 1");
            $chk->execute([$studentId]);
            if ($chk->fetch()) {
                respond(['error' => 'This student already has a login account'], 409);
            }
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare("INSERT INTO users (username, password_hash, role, student_id) VALUES (?, ?, ?, ?)");
        $stmt->execute([$username, $hash, $role, $studentId]);
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'PUT') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $username = trim($d['username'] ?? '');
        $password = $d['password'] ?? '';

        if ($username !== '') {
            $pdo->prepare("UPDATE users SET username = ? WHERE id = ?")->execute([$username, $id]);
        }
        if ($password !== '') {
            if (strlen($password) < 8) respond(['error' => 'Password must be at least 8 characters'], 400);
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ?")->execute([$hash, $id]);
        }
        respond(['updated' => true]);
    }

    if ($method === 'DELETE') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $stmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
        $stmt->execute([$id]);
        respond(['deleted' => true]);
    }
} catch (PDOException $e) {
    handle_db_error($e);
}

respond(['error' => 'Method not allowed'], 405);
