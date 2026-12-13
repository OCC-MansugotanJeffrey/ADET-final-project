<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

date_default_timezone_set('Asia/Manila');

function load_db_config(): array {
    $server = __DIR__ . '/../../config.php';
    if (is_file($server)) return require $server;
    $local = __DIR__ . '/config.local.php';
    if (is_file($local)) return require $local;
    return [
        'db_host' => getenv('DB_HOST') ?: 'localhost',
        'db_name' => getenv('DB_NAME') ?: '',
        'db_user' => getenv('DB_USER') ?: '',
        'db_pass' => getenv('DB_PASS') ?: '',
    ];
}

$config = load_db_config();

$requiredKeys = ['db_host', 'db_name', 'db_user', 'db_pass'];
$missing = [];
foreach ($requiredKeys as $key) {
    if (!isset($config[$key])) {
        $missing[] = $key;
    } elseif ($config[$key] === '' && $key !== 'db_pass' && $key !== 'db_host') {
        $missing[] = $key;
    }
}
if ($missing) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'error' => "Server configuration error: Missing database config '" . implode("', '", $missing) . "'",
        'hint' => 'Server provides config.php at project root; laptop uses api/config.local.php'
    ]);
    exit;
}

try {
    $pdo = new PDO(
        "mysql:host={$config['db_host']};dbname={$config['db_name']};charset=utf8mb4",
        $config['db_user'],
        $config['db_pass']
    );
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->exec("SET time_zone = '+08:00'");
} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json');
    $message = 'Database connection failed';
    if (isset($_SERVER['HTTP_HOST']) && strpos($_SERVER['HTTP_HOST'], 'dev') !== false) {
        $message .= ': ' . $e->getMessage();
    }
    echo json_encode(['error' => $message]);
    exit;
}

function respond($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

function body() {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}

function handle_db_error(PDOException $e) {
    $code = $e->errorInfo[1] ?? 0;
    if ($code == 1062) respond(['error' => 'Duplicate record'], 409);
    if ($code == 1451 || $code == 1452) respond(['error' => 'Related record conflict'], 409);
    if ($code == 4025) respond(['error' => 'Data violates a database rule'], 422);
    respond(['error' => 'Database error'], 500);
}
