<?php
require_once __DIR__ . '/_auth.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET' && ($_GET['action'] ?? '') === 'me') {
    $u = require_login();
    $student = null;
    if (!empty($u['student_id'])) {
        $st = $pdo->prepare("SELECT * FROM students WHERE id = ?");
        $st->execute([(int)$u['student_id']]);
        $student = $st->fetch(PDO::FETCH_ASSOC) ?: null;
    }
    respond([
        'id' => (int)$u['id'],
        'username' => $u['username'],
        'role' => $u['role'],
        'student_id' => $u['student_id'] ? (int)$u['student_id'] : null,
        'student' => $student,
    ]);
}

if ($method !== 'POST') {
    respond(['error' => 'Method not allowed'], 405);
}

$d = body();
$username = trim($d['username'] ?? '');
$password = $d['password'] ?? '';

if ($username === '' || $password === '') {
    respond(['error' => 'Username and password are required'], 400);
}

$stmt = $pdo->prepare("SELECT * FROM users WHERE username = ? LIMIT 1");
$stmt->execute([$username]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$user || !password_verify($password, $user['password_hash'])) {
    respond(['error' => 'Invalid username or password'], 401);
}

$token = bin2hex(random_bytes(32));
$pdo->prepare("INSERT INTO user_tokens (user_id, token) VALUES (?, ?)")
    ->execute([(int)$user['id'], $token]);

$student = null;
if (!empty($user['student_id'])) {
    $st = $pdo->prepare("SELECT * FROM students WHERE id = ?");
    $st->execute([(int)$user['student_id']]);
    $student = $st->fetch(PDO::FETCH_ASSOC) ?: null;
}

respond([
    'token' => $token,
    'user' => [
        'id' => (int)$user['id'],
        'username' => $user['username'],
        'role' => $user['role'],
        'student_id' => $user['student_id'] ? (int)$user['student_id'] : null,
        'student' => $student,
    ],
]);
