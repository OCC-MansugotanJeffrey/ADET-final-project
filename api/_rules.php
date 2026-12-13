<?php
require_once __DIR__ . '/_db.php';

function check_test_eligibility(PDO $pdo, int $student_id, int $belt_rank_id): array {
    $reasons = [];

    // 1. Get student's current belt info and requirements
    $stmt = $pdo->prepare(
        "SELECT s.belt_start_date, b.sequence, b.min_classes, b.min_months
         FROM students s
         JOIN belt_ranks b ON b.id = s.current_belt_id
         WHERE s.id = ?"
    );
    $stmt->execute([$student_id]);
    $s = $stmt->fetch();
    if (!$s) return ['Student does not exist'];

    // 2. Determine the next rank (sequence + 1)
    $next = $pdo->prepare("SELECT id FROM belt_ranks WHERE sequence = ?");
    $next->execute([$s['sequence'] + 1]);
    $next_id = $next->fetchColumn();
    if ($next_id === false) return ['Student is already at the highest rank'];

    // 3. Verify the requested belt IS the next rank
    if ($belt_rank_id !== (int)$next_id) {
        $reasons[] = 'Test must be for the next rank';
    }

    // 4. Count PRESENT classes since belt_start_date
    $c = $pdo->prepare(
        "SELECT COUNT(*) FROM attendance
         WHERE student_id = ? AND status = 'present' AND class_date >= ?"
    );
    $c->execute([$student_id, $s['belt_start_date']]);
    $classes = (int)$c->fetchColumn();
    if ($classes < (int)$s['min_classes']) {
        $reasons[] = "Needs {$s['min_classes']} classes, has $classes";
    }

    // 5. Calculate full months (30-day periods) since belt_start_date
    $m = $pdo->prepare(
        "SELECT FLOOR(DATEDIFF(CURDATE(), belt_start_date) / 30)
         FROM students WHERE id = ?"
    );
    $m->execute([$student_id]);
    $months = (int)$m->fetchColumn();
    if ($months < (int)$s['min_months']) {
        $reasons[] = "Needs {$s['min_months']} months at belt, has $months";
    }

    return $reasons;
}
