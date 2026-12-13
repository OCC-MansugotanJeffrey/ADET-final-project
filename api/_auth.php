<?php
require_once __DIR__ . '/_db.php';

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}



function get_bearer_token(): ?string {
    $hdr = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';
    if (!$hdr && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $k => $v) {
            if (strtolower($k) === 'authorization') {
                $hdr = $v;
                break;
            }
        }
    }
    if (preg_match('/Bearer\s+(\S+)/i', $hdr, $m)) {
        return $m[1];
    }
    return null;
}

function current_user(): ?array {
    global $pdo;
    static $cached = false;
    static $user = null;

    if ($cached) return $user;
    $cached = true;

    $token = get_bearer_token();
    if (!$token) return null;

    $stmt = $pdo->prepare(
        "SELECT u.id, u.username, u.role, u.student_id
         FROM user_tokens t
         JOIN users u ON u.id = t.user_id
         WHERE t.token = ?
         LIMIT 1"
    );
    $stmt->execute([$token]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        $row['id'] = (int)$row['id'];
        $row['student_id'] = $row['student_id'] !== null ? (int)$row['student_id'] : null;
        $user = $row;
    }
    return $user;
}

function require_login(): array {
    $u = current_user();
    if (!$u) respond(['error' => 'Unauthorized'], 401);
    return $u;
}

function require_head(): array {
    $u = require_login();
    if ($u['role'] !== 'head_instructor') {
        respond(['error' => 'Forbidden'], 403);
    }
    return $u;
}

function can_view_student(int $studentId): bool {
    $u = require_login();
    if ($u['role'] === 'head_instructor') return true;
    return $u['role'] === 'student' && (int)$u['student_id'] === $studentId;
}
