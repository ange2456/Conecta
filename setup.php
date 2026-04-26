<?php
/**
 * CONECTA — Setup Script
 * Run this once to create the database and tables.
 * URL: /conecta/setup.php
 * DELETE this file after setup!
 */

$host = 'localhost';
$user = 'root';
$pass = '';

try {
    $pdo = new PDO("mysql:host=$host;charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $sql = file_get_contents(__DIR__ . '/config/schema.sql');
    // Split and execute statements
    $statements = array_filter(array_map('trim', explode(';', $sql)));
    $count = 0;
    foreach ($statements as $stmt) {
        if ($stmt) { $pdo->exec($stmt); $count++; }
    }
    echo "<h2 style='font-family:sans-serif;color:#7c3aed'>✅ Setup complete!</h2>";
    echo "<p style='font-family:sans-serif'>Executed $count SQL statements.<br>Database <b>conecta_db</b> created with all tables and seed data.</p>";
    echo "<p style='font-family:sans-serif'><b>Demo credentials:</b> angeline@conecta.com / password</p>";
    echo "<p style='font-family:sans-serif'><a href='/conecta/index.php' style='color:#7c3aed'>→ Go to Conecta</a></p>";
    echo "<p style='color:red;font-family:sans-serif'><b>⚠️ Delete this file (setup.php) after setup!</b></p>";
} catch (PDOException $e) {
    echo "<h2 style='font-family:sans-serif;color:red'>❌ Setup failed</h2>";
    echo "<p style='font-family:sans-serif'>" . htmlspecialchars($e->getMessage()) . "</p>";
    echo "<p style='font-family:sans-serif'>Check your MySQL credentials in this file.</p>";
}
