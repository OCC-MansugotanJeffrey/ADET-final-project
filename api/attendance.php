<?php
require_once __DIR__ . '/_auth.php';

$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
$studentId = isset($_GET['student_id']) ? (int)$_GET['student_id'] : 0;

if ($method === 'GET') {
    if ($studentId) {
        if (!can_view_student($studentId)) respond(['error' => 'Forbidden'], 403);
        $stmt = $pdo->prepare("SELECT * FROM attendance WHERE student_id = ? ORDER BY class_date DESC, id DESC");
        $stmt->execute([$studentId]);
        respond($stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    require_head();

    if (isset($_GET['page'])) {
        $page = max(1, (int)$_GET['page']);
        $limit = max(1, min(100, (int)($_GET['limit'] ?? 15)));
        $offset = ($page - 1) * $limit;
        $search = trim($_GET['search'] ?? '');
        $dateFilter = trim($_GET['class_date'] ?? '');

        $where = [];
        $params = [];

        if ($search !== '') {
            $where[] = "s.full_name LIKE ?";
            $params[] = '%' . $search . '%';
        }
        if ($dateFilter !== '') {
            $where[] = "a.class_date = ?";
            $params[] = $dateFilter;
        }

        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM attendance a
             INNER JOIN students s ON s.id = a.student_id
             $whereSql"
        );
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT a.* FROM attendance a
             INNER JOIN students s ON s.id = a.student_id
             $whereSql
             ORDER BY a.class_date DESC, a.id DESC
             LIMIT $limit OFFSET $offset"
        );
        $stmt->execute($params);

        respond([
            'data' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'totalPages' => max(1, (int)ceil($total / $limit)),
            ],
        ]);
    }

    $stmt = $pdo->query("SELECT * FROM attendance ORDER BY class_date DESC, id DESC");
    respond($stmt->fetchAll(PDO::FETCH_ASSOC));
}

require_head();
$d = body();

try {
    if ($method === 'POST') {
        $sid = (int)($d['student_id'] ?? 0);
        $date = trim($d['class_date'] ?? '');
        $status = $d['status'] ?? 'present';
        if (!$sid || $date === '') respond(['error' => 'Student and class date are required'], 400);

        $stStmt = $pdo->prepare("SELECT full_name, belt_start_date FROM students WHERE id = ? LIMIT 1");
        $stStmt->execute([$sid]);
        $studentRow = $stStmt->fetch(PDO::FETCH_ASSOC);
        if (!$studentRow) {
            respond(['error' => 'Student not found'], 404);
        }
        if (!empty($studentRow['belt_start_date']) && $date < $studentRow['belt_start_date']) {
            respond([
                'error' => "Cannot record attendance on $date: {$studentRow['full_name']} was not enrolled yet (belt start date: {$studentRow['belt_start_date']})."
            ], 400);
        }

        $stmt = $pdo->prepare(
            "INSERT INTO attendance (student_id, class_date, status, recorded_at)
             VALUES (?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE status = VALUES(status), recorded_at = NOW()"
        );
        $stmt->execute([$sid, $date, $status]);
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'PUT') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $status = $d['status'] ?? 'present';

        if (isset($d['student_id'], $d['class_date'])) {
            $sid = (int)$d['student_id'];
            $date = trim($d['class_date']);
            $stStmt = $pdo->prepare("SELECT full_name, belt_start_date FROM students WHERE id = ? LIMIT 1");
            $stStmt->execute([$sid]);
            $studentRow = $stStmt->fetch(PDO::FETCH_ASSOC);
            if ($studentRow && !empty($studentRow['belt_start_date']) && $date < $studentRow['belt_start_date']) {
                respond([
                    'error' => "Cannot record attendance on $date: {$studentRow['full_name']} was not enrolled yet (belt start date: {$studentRow['belt_start_date']})."
                ], 400);
            }
            $stmt = $pdo->prepare("UPDATE attendance SET student_id = ?, class_date = ?, status = ?, recorded_at = NOW() WHERE id = ?");
            $stmt->execute([$sid, $date, $status, $id]);
        } else {
            $stmt = $pdo->prepare("UPDATE attendance SET status = ?, recorded_at = NOW() WHERE id = ?");
            $stmt->execute([$status, $id]);
        }
        respond(['updated' => true]);
    }

    if ($method === 'DELETE') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $stmt = $pdo->prepare("DELETE FROM attendance WHERE id = ?");
        $stmt->execute([$id]);
        respond(['deleted' => true]);
    }
} catch (PDOException $e) {
    handle_db_error($e);
}

respond(['error' => 'Method not allowed'], 405);
