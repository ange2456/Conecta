<?php
require_once __DIR__ . '/../config/database.php';

session_start();

function isLoggedIn() {
    return isset($_SESSION['user_id']);
}

function requireLogin() {
    if (!isLoggedIn()) {
        $script = basename($_SERVER['SCRIPT_NAME'] ?? '');
        if ($script === 'api.php') {
            header('Content-Type: application/json');
            http_response_code(401);
            echo json_encode([
                'success' => false,
                'error' => 'Debes iniciar sesión para continuar'
            ]);
            exit;
        }
        header('Location: /conecta/index.php?page=login');
        exit;
    }
}

function getCurrentUser() {
    if (!isLoggedIn()) return null;
    $db = getDB();
    $stmt = $db->prepare("SELECT * FROM users WHERE id = ?");
    $stmt->execute([$_SESSION['user_id']]);
    return $stmt->fetch();
}

function login($email, $password) {
    $db = getDB();
    $stmt = $db->prepare("SELECT * FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if ($user && password_verify($password, $user['password_hash'])) {
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['user_name'] = $user['name'];
        return true;
    }
    return false;
}

function register($name, $username, $email, $password) {
    $db = getDB();
    $hash = password_hash($password, PASSWORD_DEFAULT);
    try {
        $stmt = $db->prepare("INSERT INTO users (name, username, email, password_hash) VALUES (?,?,?,?)");
        $stmt->execute([$name, $username, $email, $hash]);
        $_SESSION['user_id'] = $db->lastInsertId();
        $_SESSION['user_name'] = $name;
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

function logout() {
    session_destroy();
    header('Location: /conecta/index.php');
    exit;
}

function timeAgo($datetime) {
    $time = strtotime($datetime);
    $diff = time() - $time;
    if ($diff < 60) return 'Hace un momento';
    if ($diff < 3600) return 'Hace ' . round($diff/60) . ' minutos';
    if ($diff < 86400) return 'Hace ' . round($diff/3600) . ' horas';
    if ($diff < 2592000) return 'Hace ' . round($diff/86400) . ' días';
    return date('d M Y', $time);
}

function sanitize($str) {
    return htmlspecialchars(trim($str), ENT_QUOTES, 'UTF-8');
}
