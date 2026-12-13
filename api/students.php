<?php
require_once __DIR__ . '/_auth.php';

$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
$studentId = isset($_GET['student_id']) ? (int)$_GET['student_id'] : 0;

if ($method === 'GET') {
    if ($studentId) {
        if (!can_view_student($studentId)) respond(['error' => 'Forbidden'], 403);
        $stmt = $pdo->prepare("SELECT * FROM students WHERE id = ?");
        $stmt->execute([$studentId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) respond(['error' => 'Student not found'], 404);
        respond($row);
    }

    require_head();

    if (isset($_GET['page'])) {
        $page = max(1, (int)$_GET['page']);
        $limit = max(1, min(100, (int)($_GET['limit'] ?? 20)));
        $offset = ($page - 1) * $limit;
        $search = trim($_GET['search'] ?? '');

        if ($search !== '') {
            $like = '%' . $search . '%';
            $countStmt = $pdo->prepare("SELECT COUNT(*) FROM students WHERE full_name LIKE ?");
            $countStmt->execute([$like]);
            $total = (int)$countStmt->fetchColumn();

            $stmt = $pdo->prepare("SELECT * FROM students WHERE full_name LIKE ? ORDER BY full_name ASC LIMIT $limit OFFSET $offset");
            $stmt->execute([$like]);
        } else {
            $total = (int)$pdo->query("SELECT COUNT(*) FROM students")->fetchColumn();
            $stmt = $pdo->query("SELECT * FROM students ORDER BY full_name ASC LIMIT $limit OFFSET $offset");
        }

        respond([
            'data' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'totalPages' => (int)ceil($total / $limit),
            ],
        ]);
    }

    $stmt = $pdo->query("SELECT * FROM students ORDER BY full_name ASC");
    respond($stmt->fetchAll(PDO::FETCH_ASSOC));
}

require_head();
$d = body();

try {
    $action = $_GET['action'] ?? '';

    if ($method === 'DELETE' || ($method === 'POST' && ($action ?? '') === 'withdraw')) {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $pdo->beginTransaction();

        try {
            $pdo->prepare(
                "DELETE t FROM user_tokens t
                 INNER JOIN users u ON u.id = t.user_id
                 WHERE u.student_id = ?"
            )->execute([$id]);
        } catch (PDOException $ignored) {
        }

        $pdo->prepare("DELETE FROM users WHERE student_id = ?")->execute([$id]);
        $pdo->prepare("DELETE FROM attendance WHERE student_id = ?")->execute([$id]);
        $pdo->prepare("DELETE FROM promotion_tests WHERE student_id = ?")->execute([$id]);

        $stmt = $pdo->prepare("DELETE FROM students WHERE id = ?");
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            $pdo->rollBack();
            respond(['error' => 'Student not found'], 404);
        }

        $pdo->commit();
        respond(['deleted' => true]);
    }

    if ($method === 'POST') {
        $name = preg_replace('/\s+/', ' ', trim($d['full_name'] ?? ''));
        $beltId = (int)($d['current_belt_id'] ?? 0);
        $startDate = trim($d['belt_start_date'] ?? '');
        if ($name === '' || !$beltId || $startDate === '') {
            respond(['error' => 'Full name, current belt, and belt start date are required'], 400);
        }

        $dup = $pdo->prepare("SELECT id FROM students WHERE LOWER(TRIM(full_name)) = LOWER(?) LIMIT 1");
        $dup->execute([$name]);
        if ($dup->fetch()) {
            respond(['error' => "Student \"$name\" is already enrolled."], 409);
        }

        $stmt = $pdo->prepare(
            "INSERT INTO students (full_name, birth_date, current_belt_id, belt_start_date, parent_name, parent_contact)
             VALUES (?, ?, ?, ?, ?, ?)"
        );
        $stmt->execute([
            $name,
            ($d['birth_date'] ?? '') !== '' ? $d['birth_date'] : null,
            $beltId,
            $startDate,
            ($d['parent_name'] ?? '') !== '' ? trim($d['parent_name']) : null,
            ($d['parent_contact'] ?? '') !== '' ? trim($d['parent_contact']) : null,
        ]);
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'PUT') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $name = preg_replace('/\s+/', ' ', trim($d['full_name'] ?? ''));
        $beltId = (int)($d['current_belt_id'] ?? 0);
        $startDate = trim($d['belt_start_date'] ?? '');
        if ($name === '' || !$beltId || $startDate === '') {
            respond(['error' => 'Full name, current belt, and belt start date are required'], 400);
        }

        $dup = $pdo->prepare("SELECT id FROM students WHERE LOWER(TRIM(full_name)) = LOWER(?) AND id != ? LIMIT 1");
        $dup->execute([$name, $id]);
        if ($dup->fetch()) {
            respond(['error' => "Another student named \"$name\" is already enrolled."], 409);
        }

        $stmt = $pdo->prepare(
            "UPDATE students
             SET full_name = ?, birth_date = ?, current_belt_id = ?, belt_start_date = ?, parent_name = ?, parent_contact = ?
             WHERE id = ?"
        );
        $stmt->execute([
            $name,
            ($d['birth_date'] ?? '') !== '' ? $d['birth_date'] : null,
            $beltId,
            $startDate,
            ($d['parent_name'] ?? '') !== '' ? trim($d['parent_name']) : null,
            ($d['parent_contact'] ?? '') !== '' ? trim($d['parent_contact']) : null,
            $id,
        ]);
        respond(['updated' => true]);
    }
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    handle_db_error($e);
}

respond(['error' => 'Method not allowed'], 405);
