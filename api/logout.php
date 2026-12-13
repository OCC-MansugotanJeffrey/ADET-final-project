<?php
require_once __DIR__ . '/_auth.php';
$u = current_auth_user();
if ($u && $u['token_id']) {
    $pdo->prepare("DELETE FROM user_tokens WHERE id = ?")->execute([$u['token_id']]);
}
respond(['success' => true]);
