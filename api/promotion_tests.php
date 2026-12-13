<?php
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
$studentId = isset($_GET['student_id']) ? (int)$_GET['student_id'] : 0;

if ($method === 'GET') {
    if ($studentId) {
        if (!can_view_student($studentId)) respond(['error' => 'Forbidden'], 403);
        $stmt = $pdo->prepare("SELECT * FROM promotion_tests WHERE student_id = ? ORDER BY test_date DESC, id DESC");
        $stmt->execute([$studentId]);
        respond($stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    require_head();

    if (isset($_GET['page'])) {
        $page = max(1, (int)$_GET['page']);
        $limit = max(1, min(100, (int)($_GET['limit'] ?? 15)));
        $offset = ($page - 1) * $limit;
        $search = trim($_GET['search'] ?? '');

        if ($search !== '') {
            $like = '%' . $search . '%';
            $countStmt = $pdo->prepare(
                "SELECT COUNT(*) FROM promotion_tests pt
                 INNER JOIN students s ON s.id = pt.student_id
                 WHERE s.full_name LIKE ?"
            );
            $countStmt->execute([$like]);
            $total = (int)$countStmt->fetchColumn();

            $stmt = $pdo->prepare(
                "SELECT pt.* FROM promotion_tests pt
                 INNER JOIN students s ON s.id = pt.student_id
                 WHERE s.full_name LIKE ?
                 ORDER BY pt.test_date DESC, pt.id DESC
                 LIMIT $limit OFFSET $offset"
            );
            $stmt->execute([$like]);
        } else {
            $total = (int)$pdo->query(
                "SELECT COUNT(*) FROM promotion_tests pt
                 INNER JOIN students s ON s.id = pt.student_id"
            )->fetchColumn();

            $stmt = $pdo->query(
                "SELECT pt.* FROM promotion_tests pt
                 INNER JOIN students s ON s.id = pt.student_id
                 ORDER BY pt.test_date DESC, pt.id DESC
                 LIMIT $limit OFFSET $offset"
            );
        }

        $pendingIds = $pdo->query("SELECT DISTINCT student_id FROM promotion_tests WHERE result = 'pending'")
            ->fetchAll(PDO::FETCH_COLUMN);

        respond([
            'data' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'pendingStudentIds' => array_map('intval', $pendingIds),
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'totalPages' => max(1, (int)ceil($total / $limit)),
            ],
        ]);
    }

    $stmt = $pdo->query("SELECT * FROM promotion_tests ORDER BY test_date DESC, id DESC");
    respond($stmt->fetchAll(PDO::FETCH_ASSOC));
}

require_head();
$d = body();

try {
    if ($method === 'POST') {
        $sid = (int)($d['student_id'] ?? 0);
        $beltId = (int)($d['belt_rank_id'] ?? 0);
        $testDate = trim($d['test_date'] ?? '');
        if (!$sid || !$beltId || $testDate === '') {
            respond(['error' => 'Student, target belt, and test date are required'], 400);
        }

        // Prevent scheduling another test if the student already has a pending test
        $pendingChk = $pdo->prepare("SELECT id FROM promotion_tests WHERE student_id = ? AND result = 'pending' LIMIT 1");
        $pendingChk->execute([$sid]);
        if ($pendingChk->fetch()) {
            respond(['error' => 'This student already has a pending promotion test scheduled.'], 409);
        }

        $reasons = check_test_eligibility($pdo, $sid, $beltId);
        if (!empty($reasons)) {
            respond(['error' => 'Student is not eligible to test', 'reasons' => $reasons], 409);
        }

        $stmt = $pdo->prepare("INSERT INTO promotion_tests (student_id, belt_rank_id, test_date, result) VALUES (?, ?, ?, 'pending')");
        $stmt->execute([$sid, $beltId, $testDate]);
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'PUT') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $result = $d['result'] ?? '';
        if (!in_array($result, ['pass', 'fail'], true)) {
            respond(['error' => 'Result must be pass or fail'], 400);
        }

        $cur = $pdo->prepare("SELECT * FROM promotion_tests WHERE id = ?");
        $cur->execute([$id]);
        $test = $cur->fetch(PDO::FETCH_ASSOC);
        if (!$test) respond(['error' => 'Test record not found'], 404);
        if ($test['result'] !== 'pending') {
            respond(['error' => 'Test already has a result'], 409);
        }

        $pdo->beginTransaction();
        $pdo->prepare("UPDATE promotion_tests SET result = ? WHERE id = ?")->execute([$result, $id]);

        $promoted = false;
        if ($result === 'pass') {
            $pdo->prepare("UPDATE students SET current_belt_id = ?, belt_start_date = CURDATE() WHERE id = ?")
                ->execute([(int)$test['belt_rank_id'], (int)$test['student_id']]);
            $promoted = true;
        }
        $pdo->commit();

        respond(['updated' => true, 'promoted' => $promoted]);
    }

    if ($method === 'DELETE') {
        if (!$id) respond(['error' => 'Missing id'], 400);
        $stmt = $pdo->prepare("DELETE FROM promotion_tests WHERE id = ?");
        $stmt->execute([$id]);
        respond(['deleted' => true]);
    }
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    handle_db_error($e);
}

respond(['error' => 'Method not allowed'], 405);
