<?php
require_once __DIR__ . '/includes/auth.php';
header('Content-Type: application/json');

$action = $_POST['action'] ?? $_GET['action'] ?? '';
$db = getDB();

function jsonError($msg, $extra = []) {
    echo json_encode(array_merge(['success' => false, 'error' => $msg], $extra));
}

function jsonOk($data = []) {
    echo json_encode(array_merge(['success' => true], $data));
}

function myOrgRole($db, $orgId, $userId) {
    $stmt = $db->prepare("SELECT role FROM org_members WHERE org_id=? AND user_id=?");
    $stmt->execute([$orgId, $userId]);
    return $stmt->fetchColumn() ?: null;
}

function myTeamRole($db, $teamId, $userId) {
    $stmt = $db->prepare("SELECT role FROM team_members WHERE team_id=? AND user_id=?");
    $stmt->execute([$teamId, $userId]);
    return $stmt->fetchColumn() ?: null;
}

function canModerateOrg($role) {
    return in_array($role, ['Administrador', 'Líder'], true);
}

function notify($db, $userId, $type, $message) {
    if (!$userId) return;
    $stmt = $db->prepare("INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)");
    $stmt->execute([$userId, $type, $message]);
}

function isOrgMember($db, $orgId, $userId) {
    $stmt = $db->prepare("SELECT 1 FROM org_members WHERE org_id=? AND user_id=?");
    $stmt->execute([$orgId, $userId]);
    return (bool)$stmt->fetchColumn();
}

function ensureOrgMessagesTable($db) {
    $db->exec("
        CREATE TABLE IF NOT EXISTS org_messages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            org_id INT NOT NULL,
            user_id INT NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            INDEX idx_org_messages_org_created (org_id, created_at)
        )
    ");
}

function ensureOrgChatReadsTable($db) {
    $db->exec("
        CREATE TABLE IF NOT EXISTS org_chat_reads (
            org_id INT NOT NULL,
            user_id INT NOT NULL,
            last_seen_message_id INT DEFAULT NULL,
            last_seen_at TIMESTAMP NULL DEFAULT NULL,
            PRIMARY KEY (org_id, user_id),
            FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ");
}

function isValidOrgRole($role) {
    return in_array($role, ['Administrador', 'Líder', 'Miembro'], true);
}

switch ($action) {

    // ── Auth ──────────────────────────────────────────────
    case 'login':
        $email = trim($_POST['email'] ?? '');
        $password = $_POST['password'] ?? '';
        if (login($email, $password)) {
            jsonOk();
        } else {
            jsonError('Credenciales incorrectas');
        }
        break;

    case 'register':
        $name = sanitize($_POST['name'] ?? '');
        $username = sanitize($_POST['username'] ?? '');
        $email = sanitize($_POST['email'] ?? '');
        $password = $_POST['password'] ?? '';
        if (empty($name) || empty($username) || empty($email) || empty($password)) {
            jsonError('Todos los campos son obligatorios');
        } elseif (register($name, $username, $email, $password)) {
            jsonOk();
        } else {
            jsonError('El email o username ya existe');
        }
        break;

    case 'logout':
        logout();
        break;

    // ── Knowledge Feed ────────────────────────────────────
    case 'get_feed':
        $limit = intval($_GET['limit'] ?? 9);
        $offset = intval($_GET['offset'] ?? 0);
        $type = $_GET['type'] ?? '';
        $search = $_GET['search'] ?? '';
        $orgId = intval($_GET['org_id'] ?? 0);
        $teamId = intval($_GET['team_id'] ?? 0);
        $where = [];
        $params = [];
        // Feed global por defecto (org_id NULL). Si envían org_id, filtra por organización.
        if ($teamId > 0) {
            $where[] = 'k.team_id = ?';
            $params[] = $teamId;
        } elseif ($orgId > 0) {
            $where[] = 'k.org_id = ?';
            $params[] = $orgId;
        } else {
            $where[] = 'k.org_id IS NULL';
        }
        if ($type && in_array($type, ['Explícito','Tácito'])) {
            $where[] = 'k.type = ?'; $params[] = $type;
        }
        if ($search) {
            $where[] = '(k.title LIKE ? OR k.description LIKE ?)';
            $params[] = "%$search%"; $params[] = "%$search%";
        }
        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $stmt = $db->prepare("
            SELECT k.*, u.name as author_name, u.username, u.avatar, c.name as category_name, c.color as category_color
            FROM knowledge k
            JOIN users u ON k.user_id = u.id
            LEFT JOIN categories c ON k.category_id = c.id
            $whereSQL
            ORDER BY k.created_at DESC
            LIMIT ? OFFSET ?
        ");
        $params[] = $limit; $params[] = $offset;
        $stmt->execute($params);
        $items = $stmt->fetchAll();
        // Check saved/liked status for current user
        if (isLoggedIn()) {
            $uid = $_SESSION['user_id'];
            foreach ($items as &$item) {
                $s = $db->prepare("SELECT 1 FROM knowledge_saves WHERE user_id=? AND knowledge_id=?");
                $s->execute([$uid, $item['id']]);
                $item['is_saved'] = (bool)$s->fetchColumn();
                $l = $db->prepare("SELECT 1 FROM knowledge_likes WHERE user_id=? AND knowledge_id=?");
                $l->execute([$uid, $item['id']]);
                $item['is_liked'] = (bool)$l->fetchColumn();
            }
        }
        jsonOk(['data' => $items]);
        break;

    case 'create_knowledge':
        requireLogin();
        $title = sanitize($_POST['title'] ?? '');
        $type = $_POST['type'] ?? 'Explícito';
        $org_id = intval($_POST['org_id'] ?? 0) ?: null;
        $team_id = intval($_POST['team_id'] ?? 0) ?: null;
        $category_id = intval($_POST['category_id'] ?? 0) ?: null;
        $description = sanitize($_POST['description'] ?? '');
        $file_path = null;

        if (empty($title) || empty($description)) {
            jsonError('Título y descripción son obligatorios');
            break;
        }
        if (!in_array($type, ['Explícito','Tácito'], true)) {
            jsonError('Tipo inválido');
            break;
        }
        // Validación simple: si es publicación de equipo, debe pertenecer a una org y el usuario debe ser miembro del equipo
        if ($team_id !== null) {
            $check = $db->prepare("SELECT org_id FROM teams WHERE id=?");
            $check->execute([$team_id]);
            $tOrg = $check->fetchColumn();
            if (!$tOrg) { jsonError('Equipo no encontrado'); break; }
            $tm = $db->prepare("SELECT 1 FROM team_members WHERE team_id=? AND user_id=?");
            $tm->execute([$team_id, $_SESSION['user_id']]);
            if (!$tm->fetchColumn()) { jsonError('No perteneces a ese equipo'); break; }
            $org_id = intval($tOrg);
        } elseif ($org_id !== null) {
            $om = $db->prepare("SELECT 1 FROM org_members WHERE org_id=? AND user_id=?");
            $om->execute([$org_id, $_SESSION['user_id']]);
            if (!$om->fetchColumn()) { jsonError('No perteneces a esa organización'); break; }
        }
        if (isset($_FILES['file']) && $_FILES['file']['error'] === 0) {
            $maxBytes = 10 * 1024 * 1024; // 10MB
            if ($_FILES['file']['size'] > $maxBytes) { jsonError('El archivo supera 10MB'); break; }
            $ext = strtolower(pathinfo($_FILES['file']['name'], PATHINFO_EXTENSION));
            $allowed = ['pdf','png','jpg','jpeg','webp','doc','docx','ppt','pptx','xls','xlsx','txt'];
            if (!in_array($ext, $allowed, true)) { jsonError('Tipo de archivo no permitido'); break; }
            $fname = uniqid('up_', true) . '.' . $ext;
            $destDir = __DIR__ . '/uploads/';
            if (!is_dir($destDir)) { @mkdir($destDir, 0775, true); }
            move_uploaded_file($_FILES['file']['tmp_name'], $destDir . $fname);
            $file_path = $fname;
        }
        $stmt = $db->prepare("INSERT INTO knowledge (user_id, org_id, team_id, title, type, category_id, description, file_path) VALUES (?,?,?,?,?,?,?,?)");
        $stmt->execute([$_SESSION['user_id'], $org_id, $team_id, $title, $type, $category_id, $description, $file_path]);
        // notificar a líderes/admin de org si publica dentro de org
        if ($org_id) {
            $n = $db->prepare("
                SELECT user_id FROM org_members
                WHERE org_id=? AND role IN ('Administrador','Líder') AND user_id <> ?
            ");
            $n->execute([$org_id, $_SESSION['user_id']]);
            foreach ($n->fetchAll() as $row) {
                notify($db, $row['user_id'], 'org_knowledge', 'Nueva publicación de conocimiento en tu organización.');
            }
        }
        // Award points
        $db->prepare("UPDATE users SET points = points + 10 WHERE id = ?")->execute([$_SESSION['user_id']]);
        jsonOk(['id' => $db->lastInsertId()]);
        break;

    case 'toggle_like':
        requireLogin();
        $kid = intval($_POST['knowledge_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        $check = $db->prepare("SELECT 1 FROM knowledge_likes WHERE user_id=? AND knowledge_id=?");
        $check->execute([$uid, $kid]);
        if ($check->fetchColumn()) {
            $db->prepare("DELETE FROM knowledge_likes WHERE user_id=? AND knowledge_id=?")->execute([$uid, $kid]);
            $db->prepare("UPDATE knowledge SET likes = likes - 1 WHERE id=?")->execute([$kid]);
            jsonOk(['liked' => false]);
        } else {
            $db->prepare("INSERT INTO knowledge_likes (user_id, knowledge_id) VALUES (?,?)")->execute([$uid, $kid]);
            $db->prepare("UPDATE knowledge SET likes = likes + 1 WHERE id=?")->execute([$kid]);
            // notify author
            $a = $db->prepare("SELECT user_id FROM knowledge WHERE id=?");
            $a->execute([$kid]);
            $authorId = $a->fetchColumn();
            if ($authorId && intval($authorId) !== $uid) {
                notify($db, intval($authorId), 'like', 'A alguien le gustó tu publicación.');
            }
            jsonOk(['liked' => true]);
        }
        break;

    case 'toggle_save':
        requireLogin();
        $kid = intval($_POST['knowledge_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        $check = $db->prepare("SELECT 1 FROM knowledge_saves WHERE user_id=? AND knowledge_id=?");
        $check->execute([$uid, $kid]);
        if ($check->fetchColumn()) {
            $db->prepare("DELETE FROM knowledge_saves WHERE user_id=? AND knowledge_id=?")->execute([$uid, $kid]);
            jsonOk(['saved' => false]);
        } else {
            $db->prepare("INSERT INTO knowledge_saves (user_id, knowledge_id) VALUES (?,?)")->execute([$uid, $kid]);
            jsonOk(['saved' => true]);
        }
        break;

    case 'get_comments':
        $kid = intval($_GET['knowledge_id'] ?? 0);
        $stmt = $db->prepare("SELECT cm.*, u.name, u.username, u.avatar FROM comments cm JOIN users u ON cm.user_id = u.id WHERE cm.knowledge_id = ? ORDER BY cm.created_at ASC");
        $stmt->execute([$kid]);
        jsonOk(['data' => $stmt->fetchAll()]);
        break;

    case 'add_comment':
        requireLogin();
        $kid = intval($_POST['knowledge_id'] ?? 0);
        $content = sanitize($_POST['content'] ?? '');
        if (empty($content)) { jsonError('Comentario vacío'); break; }
        $db->prepare("INSERT INTO comments (knowledge_id, user_id, content) VALUES (?,?,?)")->execute([$kid, $_SESSION['user_id'], $content]);
        $db->prepare("UPDATE knowledge SET comments_count = comments_count + 1 WHERE id=?")->execute([$kid]);
        // notify author
        $a = $db->prepare("SELECT user_id FROM knowledge WHERE id=?");
        $a->execute([$kid]);
        $authorId = $a->fetchColumn();
        if ($authorId && intval($authorId) !== intval($_SESSION['user_id'])) {
            notify($db, intval($authorId), 'comment', 'Tienes un nuevo comentario en tu publicación.');
        }
        jsonOk();
        break;

    // ── Organizations ─────────────────────────────────────
    case 'get_organizations':
        $search = $_GET['search'] ?? '';
        $params = [];
        $where = '';
        if ($search) { $where = 'WHERE name LIKE ?'; $params[] = "%$search%"; }
        $stmt = $db->prepare("SELECT * FROM organizations $where ORDER BY members_count DESC");
        $stmt->execute($params);
        $orgs = $stmt->fetchAll();
        if (isLoggedIn()) {
            ensureOrgMessagesTable($db);
            ensureOrgChatReadsTable($db);
            $uid = $_SESSION['user_id'];
            foreach ($orgs as &$org) {
                $m = $db->prepare("SELECT role FROM org_members WHERE org_id=? AND user_id=?");
                $m->execute([$org['id'], $uid]);
                $row = $m->fetch();
                $org['my_role'] = $row ? $row['role'] : null;
                if ($org['my_role']) {
                    $u = $db->prepare("
                        SELECT COUNT(*)
                        FROM org_messages om
                        LEFT JOIN org_chat_reads ocr ON ocr.org_id = om.org_id AND ocr.user_id = ?
                        WHERE om.org_id = ?
                        AND (ocr.last_seen_message_id IS NULL OR om.id > ocr.last_seen_message_id)
                    ");
                    $u->execute([$uid, $org['id']]);
                    $org['unread_count'] = intval($u->fetchColumn() ?: 0);
                } else {
                    $org['unread_count'] = 0;
                }
            }
        }
        jsonOk(['data' => $orgs]);
        break;

    case 'join_org':
        requireLogin();
        $oid = intval($_POST['org_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        $check = $db->prepare("SELECT 1 FROM org_members WHERE org_id=? AND user_id=?");
        $check->execute([$oid, $uid]);
        if (!$check->fetchColumn()) {
            $db->prepare("INSERT INTO org_members (org_id, user_id) VALUES (?,?)")->execute([$oid, $uid]);
            $db->prepare("UPDATE organizations SET members_count = members_count + 1 WHERE id=?")->execute([$oid]);
            // notify org owner/admins
            $admins = $db->prepare("SELECT user_id FROM org_members WHERE org_id=? AND role IN ('Administrador','Líder')");
            $admins->execute([$oid]);
            foreach ($admins->fetchAll() as $row) {
                if (intval($row['user_id']) !== $uid) {
                    notify($db, intval($row['user_id']), 'org_join', 'Un nuevo miembro se unió a tu organización.');
                }
            }
        }
        jsonOk();
        break;

    // ── Cases ─────────────────────────────────────────────
    case 'get_cases':
        $stmt = $db->prepare("SELECT * FROM cases ORDER BY id ASC");
        $stmt->execute();
        $cases = $stmt->fetchAll();
        if (isLoggedIn()) {
            $uid = $_SESSION['user_id'];
            foreach ($cases as &$c) {
                $uc = $db->prepare("SELECT is_correct FROM user_cases WHERE user_id=? AND case_id=?");
                $uc->execute([$uid, $c['id']]);
                $row = $uc->fetch();
                $c['solved'] = $row !== false;
                $c['solved_correct'] = $row ? $row['is_correct'] : false;
            }
        }
        jsonOk(['data' => $cases]);
        break;

    case 'get_case_detail':
        $cid = intval($_GET['case_id'] ?? 0);
        $stmt = $db->prepare("SELECT * FROM cases WHERE id=?");
        $stmt->execute([$cid]);
        $case = $stmt->fetch();
        $opts = $db->prepare("SELECT id, option_text FROM case_options WHERE case_id=?");
        $opts->execute([$cid]);
        $case['options'] = $opts->fetchAll();
        jsonOk(['data' => $case]);
        break;

    case 'submit_case':
        requireLogin();
        $cid = intval($_POST['case_id'] ?? 0);
        $optId = intval($_POST['option_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        $opt = $db->prepare("SELECT is_correct, explanation FROM case_options WHERE id=? AND case_id=?");
        $opt->execute([$optId, $cid]);
        $optRow = $opt->fetch();
        if (!$optRow) { jsonError('Opción inválida'); break; }
        $check = $db->prepare("SELECT 1 FROM user_cases WHERE user_id=? AND case_id=?");
        $check->execute([$uid, $cid]);
        if (!$check->fetchColumn()) {
            $db->prepare("INSERT INTO user_cases (user_id, case_id, selected_option, is_correct) VALUES (?,?,?,?)")
               ->execute([$uid, $cid, $optId, $optRow['is_correct']]);
            if ($optRow['is_correct']) {
                $case = $db->prepare("SELECT points_reward FROM cases WHERE id=?");
                $case->execute([$cid]);
                $pts = $case->fetchColumn();
                $db->prepare("UPDATE users SET points = points + ? WHERE id=?")->execute([$pts, $uid]);
                notify($db, $uid, 'case', '¡Ganaste puntos por resolver un caso correctamente!');
            }
        }
        jsonOk(['correct' => (bool)$optRow['is_correct'], 'explanation' => $optRow['explanation']]);
        break;

    // ── Profile ───────────────────────────────────────────
    case 'get_profile':
        requireLogin();
        $uid = $_SESSION['user_id'];
        $user = $db->prepare("SELECT id, name, username, avatar, level, points, next_level_points FROM users WHERE id=?");
        $user->execute([$uid]);
        $userData = $user->fetch();
        $kCount = $db->prepare("SELECT COUNT(*) FROM knowledge WHERE user_id=?");
        $kCount->execute([$uid]); $userData['knowledge_count'] = $kCount->fetchColumn();
        $sCount = $db->prepare("SELECT COUNT(*) FROM knowledge_saves WHERE user_id=?");
        $sCount->execute([$uid]); $userData['saved_count'] = $sCount->fetchColumn();
        $oCount = $db->prepare("SELECT COUNT(*) FROM org_members WHERE user_id=?");
        $oCount->execute([$uid]); $userData['org_count'] = $oCount->fetchColumn();
        $cCount = $db->prepare("SELECT COUNT(*) FROM user_cases WHERE user_id=? AND is_correct=1");
        $cCount->execute([$uid]); $userData['cases_count'] = $cCount->fetchColumn();
        // Recent knowledge
        $recent = $db->prepare("SELECT k.*, c.name as category_name, c.color as category_color FROM knowledge k LEFT JOIN categories c ON k.category_id = c.id WHERE k.user_id=? ORDER BY k.created_at DESC LIMIT 5");
        $recent->execute([$uid]);
        $userData['recent_knowledge'] = $recent->fetchAll();
        $saved = $db->prepare("
            SELECT k.id, k.title, k.type, k.created_at, u.name AS author_name, c.name as category_name, c.color as category_color
            FROM knowledge_saves ks
            JOIN knowledge k ON k.id = ks.knowledge_id
            JOIN users u ON u.id = k.user_id
            LEFT JOIN categories c ON k.category_id = c.id
            WHERE ks.user_id=?
            ORDER BY k.created_at DESC
            LIMIT 12
        ");
        $saved->execute([$uid]);
        $userData['saved_knowledge'] = $saved->fetchAll();
        jsonOk(['data' => $userData]);
        break;

    case 'get_my_settings':
        requireLogin();
        $uid = $_SESSION['user_id'];
        $stmt = $db->prepare("SELECT id, name, username, email, bio, avatar FROM users WHERE id=?");
        $stmt->execute([$uid]);
        $userData = $stmt->fetch();
        if (!$userData) { jsonError('Usuario no encontrado'); break; }
        jsonOk(['data' => $userData]);
        break;

    case 'update_my_settings':
        requireLogin();
        $uid = $_SESSION['user_id'];
        $name = sanitize($_POST['name'] ?? '');
        $username = sanitize($_POST['username'] ?? '');
        $bio = sanitize($_POST['bio'] ?? '');
        $email = trim($_POST['email'] ?? '');
        $confirmEmail = trim($_POST['confirm_email'] ?? '');
        $newPassword = $_POST['new_password'] ?? '';
        $currentPassword = $_POST['current_password'] ?? '';

        if (!$name || !$username) { jsonError('Nombre y username son obligatorios'); break; }
        if (mb_strlen($name) > 100) { jsonError('El nombre es demasiado largo'); break; }
        if (mb_strlen($username) > 50) { jsonError('El username es demasiado largo'); break; }
        if ($bio && mb_strlen($bio) > 1000) { jsonError('La bio es demasiado larga'); break; }

        $exists = $db->prepare("SELECT id FROM users WHERE username=? AND id<>?");
        $exists->execute([$username, $uid]);
        if ($exists->fetchColumn()) { jsonError('Ese username ya está en uso'); break; }

        if (!$email || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonError('Debes ingresar un email válido');
            break;
        }
        if (strcasecmp($email, $confirmEmail) !== 0) {
            jsonError('El email y su confirmación no coinciden');
            break;
        }
        $emailExists = $db->prepare("SELECT id FROM users WHERE email=? AND id<>?");
        $emailExists->execute([$email, $uid]);
        if ($emailExists->fetchColumn()) {
            jsonError('Ese email ya está en uso');
            break;
        }

        $avatarPath = null;
        if (isset($_FILES['avatar']) && $_FILES['avatar']['error'] === 0) {
            $maxBytes = 3 * 1024 * 1024;
            if ($_FILES['avatar']['size'] > $maxBytes) { jsonError('El avatar supera 3MB'); break; }
            $ext = strtolower(pathinfo($_FILES['avatar']['name'], PATHINFO_EXTENSION));
            $allowed = ['png', 'jpg', 'jpeg', 'webp'];
            if (!in_array($ext, $allowed, true)) { jsonError('Formato de avatar no permitido'); break; }
            $dir = __DIR__ . '/uploads/avatars/';
            if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
            $fname = uniqid('av_', true) . '.' . $ext;
            if (!move_uploaded_file($_FILES['avatar']['tmp_name'], $dir . $fname)) {
                jsonError('No se pudo subir el avatar');
                break;
            }
            $avatarPath = 'avatars/' . $fname;
        }

        if ($newPassword !== '') {
            if (strlen($newPassword) < 6) { jsonError('La nueva contraseña debe tener al menos 6 caracteres'); break; }
            $cur = $db->prepare("SELECT password_hash FROM users WHERE id=?");
            $cur->execute([$uid]);
            $hash = $cur->fetchColumn();
            if (!$hash || !password_verify($currentPassword, $hash)) {
                jsonError('La contraseña actual no es correcta');
                break;
            }
            $newHash = password_hash($newPassword, PASSWORD_DEFAULT);
            if ($avatarPath !== null) {
                $upd = $db->prepare("UPDATE users SET name=?, username=?, email=?, bio=?, avatar=?, password_hash=? WHERE id=?");
                $upd->execute([$name, $username, $email, $bio ?: null, $avatarPath, $newHash, $uid]);
            } else {
                $upd = $db->prepare("UPDATE users SET name=?, username=?, email=?, bio=?, password_hash=? WHERE id=?");
                $upd->execute([$name, $username, $email, $bio ?: null, $newHash, $uid]);
            }
        } else {
            if ($avatarPath !== null) {
                $upd = $db->prepare("UPDATE users SET name=?, username=?, email=?, bio=?, avatar=? WHERE id=?");
                $upd->execute([$name, $username, $email, $bio ?: null, $avatarPath, $uid]);
            } else {
                $upd = $db->prepare("UPDATE users SET name=?, username=?, email=?, bio=? WHERE id=?");
                $upd->execute([$name, $username, $email, $bio ?: null, $uid]);
            }
        }

        $_SESSION['user_name'] = $name;
        jsonOk();
        break;

    case 'get_categories':
        $stmt = $db->prepare("SELECT * FROM categories ORDER BY name ASC");
        $stmt->execute();
        jsonOk(['data' => $stmt->fetchAll()]);
        break;

    case 'get_notifications':
        requireLogin();
        $uid = $_SESSION['user_id'];
        $stmt = $db->prepare("SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 20");
        $stmt->execute([$uid]);
        jsonOk(['data' => $stmt->fetchAll()]);
        break;

    // ── Organizations (extended) ───────────────────────────
    case 'create_organization':
        requireLogin();
        $name = sanitize($_POST['name'] ?? '');
        $category = sanitize($_POST['category'] ?? '');
        $description = sanitize($_POST['description'] ?? '');
        $color = sanitize($_POST['color'] ?? '#7C3AED');

        if (!$name) { jsonError('El nombre es obligatorio'); break; }

        $stmt = $db->prepare("INSERT INTO organizations (name, category, description, color, members_count, owner_user_id) VALUES (?,?,?,?,0,?)");
        $stmt->execute([$name, $category ?: null, $description ?: null, $color ?: '#7C3AED', $_SESSION['user_id']]);
        $orgId = (int)$db->lastInsertId();

        // El creador entra como Administrador
        $db->prepare("INSERT INTO org_members (org_id, user_id, role) VALUES (?,?, 'Administrador')")->execute([$orgId, $_SESSION['user_id']]);
        $db->prepare("UPDATE organizations SET members_count = members_count + 1 WHERE id=?")->execute([$orgId]);

        notify($db, $_SESSION['user_id'], 'org_create', 'Creaste una nueva organización.');
        jsonOk(['org_id' => $orgId]);
        break;

    case 'get_organization_detail':
        requireLogin();
        $oid = intval($_GET['org_id'] ?? 0);
        $uid = $_SESSION['user_id'];

        $orgStmt = $db->prepare("SELECT * FROM organizations WHERE id=?");
        $orgStmt->execute([$oid]);
        $org = $orgStmt->fetch();
        if (!$org) { jsonError('Organización no encontrada'); break; }

        $roleStmt = $db->prepare("SELECT role FROM org_members WHERE org_id=? AND user_id=?");
        $roleStmt->execute([$oid, $uid]);
        $myRole = $roleStmt->fetchColumn();

        jsonOk(['data' => ['org' => $org, 'my_role' => $myRole]]);
        break;

    case 'get_org_members':
        requireLogin();
        $oid = intval($_GET['org_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        if (!isOrgMember($db, $oid, $uid)) { jsonError('No perteneces a esa organización'); break; }
        $myRole = myOrgRole($db, $oid, $uid);
        $canManage = canModerateOrg($myRole);
        $orgInfo = $db->prepare("SELECT owner_user_id FROM organizations WHERE id=?");
        $orgInfo->execute([$oid]);
        $ownerUserId = intval($orgInfo->fetchColumn() ?: 0);

        $stmt = $db->prepare("
            SELECT u.id, u.name, u.username, u.avatar, om.role, om.joined_at
            FROM org_members om
            JOIN users u ON u.id = om.user_id
            WHERE om.org_id = ?
            ORDER BY
                CASE om.role
                    WHEN 'Administrador' THEN 1
                    WHEN 'Líder' THEN 2
                    ELSE 3
                END,
                u.name ASC
        ");
        $stmt->execute([$oid]);
        $members = $stmt->fetchAll();
        foreach ($members as &$member) {
            $member['is_owner'] = intval($member['id']) === $ownerUserId;
            $member['is_me'] = intval($member['id']) === intval($uid);
        }
        jsonOk([
            'data' => $members,
            'my_role' => $myRole,
            'can_manage_members' => $canManage,
            'owner_user_id' => $ownerUserId
        ]);
        break;

    case 'get_org_messages':
        requireLogin();
        $oid = intval($_GET['org_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        if (!isOrgMember($db, $oid, $uid)) { jsonError('No perteneces a esa organización'); break; }
        ensureOrgMessagesTable($db);
        ensureOrgChatReadsTable($db);

        $limit = intval($_GET['limit'] ?? 50);
        if ($limit < 1) $limit = 1;
        if ($limit > 100) $limit = 100;
        $sinceId = intval($_GET['since_id'] ?? 0);

        if ($sinceId > 0) {
            $stmt = $db->prepare("
                SELECT m.id, m.org_id, m.user_id, m.content, m.created_at, u.name, u.username, u.avatar
                FROM org_messages m
                JOIN users u ON u.id = m.user_id
                WHERE m.org_id = ? AND m.id > ?
                ORDER BY m.id ASC
                LIMIT ?
            ");
            $stmt->execute([$oid, $sinceId, $limit]);
            $messages = $stmt->fetchAll();
        } else {
            $stmt = $db->prepare("
                SELECT m.id, m.org_id, m.user_id, m.content, m.created_at, u.name, u.username, u.avatar
                FROM org_messages m
                JOIN users u ON u.id = m.user_id
                WHERE m.org_id = ?
                ORDER BY m.created_at DESC
                LIMIT ?
            ");
            $stmt->execute([$oid, $limit]);
            $messages = array_reverse($stmt->fetchAll());
        }

        $latestStmt = $db->prepare("SELECT MAX(id) FROM org_messages WHERE org_id=?");
        $latestStmt->execute([$oid]);
        $latestMessageId = intval($latestStmt->fetchColumn() ?: 0);

        $seenStmt = $db->prepare("SELECT last_seen_message_id, last_seen_at FROM org_chat_reads WHERE org_id=? AND user_id=?");
        $seenStmt->execute([$oid, $uid]);
        $seen = $seenStmt->fetch() ?: ['last_seen_message_id' => null, 'last_seen_at' => null];
        $lastSeenMessageId = intval($seen['last_seen_message_id'] ?: 0);

        $unreadStmt = $db->prepare("SELECT COUNT(*) FROM org_messages WHERE org_id=? AND id > ?");
        $unreadStmt->execute([$oid, $lastSeenMessageId]);
        $unreadCount = intval($unreadStmt->fetchColumn() ?: 0);

        jsonOk([
            'data' => $messages,
            'latest_message_id' => $latestMessageId,
            'last_seen_message_id' => $lastSeenMessageId,
            'last_seen_at' => $seen['last_seen_at'],
            'unread_count' => $unreadCount
        ]);
        break;

    case 'send_org_message':
        requireLogin();
        $oid = intval($_POST['org_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        if (!isOrgMember($db, $oid, $uid)) { jsonError('No perteneces a esa organización'); break; }
        ensureOrgMessagesTable($db);
        ensureOrgChatReadsTable($db);

        $content = sanitize($_POST['content'] ?? '');
        if (!$content) { jsonError('El mensaje está vacío'); break; }
        if (mb_strlen($content) > 1200) { jsonError('El mensaje es demasiado largo'); break; }

        $stmt = $db->prepare("INSERT INTO org_messages (org_id, user_id, content) VALUES (?,?,?)");
        $stmt->execute([$oid, $uid, $content]);
        $newId = intval($db->lastInsertId());
        $seenUpsert = $db->prepare("
            INSERT INTO org_chat_reads (org_id, user_id, last_seen_message_id, last_seen_at)
            VALUES (?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE
                last_seen_message_id = VALUES(last_seen_message_id),
                last_seen_at = NOW()
        ");
        $seenUpsert->execute([$oid, $uid, $newId]);
        jsonOk(['id' => $newId]);
        break;

    case 'mark_org_chat_seen':
        requireLogin();
        $oid = intval($_POST['org_id'] ?? 0);
        $lastSeenMessageId = intval($_POST['last_seen_message_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        if (!isOrgMember($db, $oid, $uid)) { jsonError('No perteneces a esa organización'); break; }
        ensureOrgMessagesTable($db);
        ensureOrgChatReadsTable($db);

        if ($lastSeenMessageId <= 0) {
            $latestStmt = $db->prepare("SELECT MAX(id) FROM org_messages WHERE org_id=?");
            $latestStmt->execute([$oid]);
            $lastSeenMessageId = intval($latestStmt->fetchColumn() ?: 0);
        }

        $upsert = $db->prepare("
            INSERT INTO org_chat_reads (org_id, user_id, last_seen_message_id, last_seen_at)
            VALUES (?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE
                last_seen_message_id = GREATEST(COALESCE(last_seen_message_id, 0), VALUES(last_seen_message_id)),
                last_seen_at = NOW()
        ");
        $upsert->execute([$oid, $uid, $lastSeenMessageId]);
        jsonOk();
        break;

    case 'update_org_member_role':
        requireLogin();
        $oid = intval($_POST['org_id'] ?? 0);
        $targetUserId = intval($_POST['target_user_id'] ?? 0);
        $newRole = $_POST['role'] ?? '';
        $uid = $_SESSION['user_id'];

        if (!isValidOrgRole($newRole)) { jsonError('Rol inválido'); break; }
        $myRole = myOrgRole($db, $oid, $uid);
        if (!canModerateOrg($myRole)) { jsonError('No tienes permisos para gestionar miembros'); break; }
        if ($targetUserId === $uid) { jsonError('No puedes cambiar tu propio rol aquí'); break; }

        $orgInfo = $db->prepare("SELECT owner_user_id FROM organizations WHERE id=?");
        $orgInfo->execute([$oid]);
        $ownerUserId = intval($orgInfo->fetchColumn() ?: 0);
        if ($ownerUserId === $targetUserId) { jsonError('No puedes cambiar el rol del propietario'); break; }

        $exists = $db->prepare("SELECT 1 FROM org_members WHERE org_id=? AND user_id=?");
        $exists->execute([$oid, $targetUserId]);
        if (!$exists->fetchColumn()) { jsonError('Miembro no encontrado'); break; }

        $upd = $db->prepare("UPDATE org_members SET role=? WHERE org_id=? AND user_id=?");
        $upd->execute([$newRole, $oid, $targetUserId]);
        jsonOk();
        break;

    case 'remove_org_member':
        requireLogin();
        $oid = intval($_POST['org_id'] ?? 0);
        $targetUserId = intval($_POST['target_user_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        $myRole = myOrgRole($db, $oid, $uid);
        if (!canModerateOrg($myRole)) { jsonError('No tienes permisos para gestionar miembros'); break; }
        if ($targetUserId === $uid) { jsonError('No puedes expulsarte a ti mismo'); break; }

        $orgInfo = $db->prepare("SELECT owner_user_id FROM organizations WHERE id=?");
        $orgInfo->execute([$oid]);
        $ownerUserId = intval($orgInfo->fetchColumn() ?: 0);
        if ($ownerUserId === $targetUserId) { jsonError('No puedes expulsar al propietario'); break; }

        $del = $db->prepare("DELETE FROM org_members WHERE org_id=? AND user_id=?");
        $del->execute([$oid, $targetUserId]);
        if ($del->rowCount() > 0) {
            $db->prepare("UPDATE organizations SET members_count = GREATEST(members_count - 1, 0) WHERE id=?")->execute([$oid]);
        }
        jsonOk();
        break;

    case 'get_org_feed':
        requireLogin();
        $oid = intval($_GET['org_id'] ?? 0);
        $limit = intval($_GET['limit'] ?? 9);
        $offset = intval($_GET['offset'] ?? 0);

        $stmt = $db->prepare("
            SELECT k.*, u.name as author_name, u.username, u.avatar, c.name as category_name, c.color as category_color
            FROM knowledge k
            JOIN users u ON k.user_id = u.id
            LEFT JOIN categories c ON k.category_id = c.id
            WHERE k.org_id = ?
            ORDER BY k.created_at DESC
            LIMIT ? OFFSET ?
        ");
        $stmt->execute([$oid, $limit, $offset]);
        $items = $stmt->fetchAll();

        $uid = $_SESSION['user_id'];
        foreach ($items as &$item) {
            $s = $db->prepare("SELECT 1 FROM knowledge_saves WHERE user_id=? AND knowledge_id=?");
            $s->execute([$uid, $item['id']]);
            $item['is_saved'] = (bool)$s->fetchColumn();

            $l = $db->prepare("SELECT 1 FROM knowledge_likes WHERE user_id=? AND knowledge_id=?");
            $l->execute([$uid, $item['id']]);
            $item['is_liked'] = (bool)$l->fetchColumn();
        }

        jsonOk(['data' => $items]);
        break;

    // ── Teams ──────────────────────────────────────────────
    case 'get_org_teams':
        requireLogin();
        $oid = intval($_GET['org_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        $om = $db->prepare("SELECT 1 FROM org_members WHERE org_id=? AND user_id=?");
        $om->execute([$oid, $uid]);
        if (!$om->fetchColumn()) { jsonError('No perteneces a esa organización'); break; }

        $stmt = $db->prepare("
            SELECT t.*,
              (SELECT COUNT(*) FROM team_members tm WHERE tm.team_id=t.id) as members_count,
              (SELECT role FROM team_members tm2 WHERE tm2.team_id=t.id AND tm2.user_id=?) as my_role
            FROM teams t
            WHERE t.org_id=?
            ORDER BY t.created_at DESC
        ");
        $stmt->execute([$uid, $oid]);
        jsonOk(['data' => $stmt->fetchAll()]);
        break;

    case 'create_team':
        requireLogin();
        $oid = intval($_POST['org_id'] ?? 0);
        $name = sanitize($_POST['name'] ?? '');
        $description = sanitize($_POST['description'] ?? '');
        $uid = $_SESSION['user_id'];
        if (!$name) { jsonError('El nombre es obligatorio'); break; }

        $role = myOrgRole($db, $oid, $uid);
        if (!canModerateOrg($role)) { jsonError('No tienes permisos para crear equipos'); break; }

        $stmt = $db->prepare("INSERT INTO teams (org_id, name, description, created_by) VALUES (?,?,?,?)");
        $stmt->execute([$oid, $name, $description ?: null, $uid]);
        $teamId = (int)$db->lastInsertId();

        $db->prepare("INSERT INTO team_members (team_id, user_id, role) VALUES (?,?, 'Líder')")->execute([$teamId, $uid]);
        notify($db, $uid, 'team', 'Creaste un equipo dentro de tu organización.');
        jsonOk(['team_id' => $teamId]);
        break;

    case 'join_team':
        requireLogin();
        $teamId = intval($_POST['team_id'] ?? 0);
        $uid = $_SESSION['user_id'];
        $stmt = $db->prepare("SELECT org_id FROM teams WHERE id=?");
        $stmt->execute([$teamId]);
        $oid = intval($stmt->fetchColumn() ?: 0);
        if (!$oid) { jsonError('Equipo no encontrado'); break; }

        $om = $db->prepare("SELECT 1 FROM org_members WHERE org_id=? AND user_id=?");
        $om->execute([$oid, $uid]);
        if (!$om->fetchColumn()) { jsonError('Primero debes pertenecer a la organización'); break; }

        $check = $db->prepare("SELECT 1 FROM team_members WHERE team_id=? AND user_id=?");
        $check->execute([$teamId, $uid]);
        if (!$check->fetchColumn()) {
            $db->prepare("INSERT INTO team_members (team_id, user_id) VALUES (?,?)")->execute([$teamId, $uid]);
            notify($db, $uid, 'team', 'Te uniste a un equipo.');
        }
        jsonOk();
        break;

    // ── Knowledge detail + edit/delete/reuse ────────────────
    case 'get_knowledge_detail':
        requireLogin();
        $kid = intval($_GET['knowledge_id'] ?? 0);
        $stmt = $db->prepare("
            SELECT k.*, u.name as author_name, u.username, c.name as category_name, c.color as category_color
            FROM knowledge k
            JOIN users u ON k.user_id=u.id
            LEFT JOIN categories c ON k.category_id=c.id
            WHERE k.id=?
        ");
        $stmt->execute([$kid]);
        $k = $stmt->fetch();
        if (!$k) { jsonError('Publicación no encontrada'); break; }

        // permisos
        $uid = $_SESSION['user_id'];
        $orgRole = $k['org_id'] ? myOrgRole($db, intval($k['org_id']), $uid) : null;
        $teamRole = $k['team_id'] ? myTeamRole($db, intval($k['team_id']), $uid) : null;
        $canEdit = ($uid == $k['user_id']) || ($orgRole && canModerateOrg($orgRole)) || ($teamRole === 'Líder');

        jsonOk(['data' => ['knowledge' => $k, 'can_edit' => $canEdit]]);
        break;

    case 'update_knowledge':
        requireLogin();
        $kid = intval($_POST['knowledge_id'] ?? 0);
        $uid = $_SESSION['user_id'];

        $cur = $db->prepare("SELECT * FROM knowledge WHERE id=?");
        $cur->execute([$kid]);
        $k = $cur->fetch();
        if (!$k) { jsonError('Publicación no encontrada'); break; }

        $orgRole = $k['org_id'] ? myOrgRole($db, intval($k['org_id']), $uid) : null;
        $teamRole = $k['team_id'] ? myTeamRole($db, intval($k['team_id']), $uid) : null;
        $canEdit = ($uid == $k['user_id']) || ($orgRole && canModerateOrg($orgRole)) || ($teamRole === 'Líder');
        if (!$canEdit) { jsonError('No tienes permisos para editar'); break; }

        $title = sanitize($_POST['title'] ?? '');
        $description = sanitize($_POST['description'] ?? '');
        $type = $_POST['type'] ?? $k['type'];
        $category_id = intval($_POST['category_id'] ?? 0) ?: null;
        if (!$title || !$description) { jsonError('Título y descripción son obligatorios'); break; }
        if (!in_array($type, ['Explícito','Tácito'], true)) { jsonError('Tipo inválido'); break; }

        $db->prepare("UPDATE knowledge SET title=?, description=?, type=?, category_id=? WHERE id=?")
           ->execute([$title, $description, $type, $category_id, $kid]);

        jsonOk();
        break;

    case 'delete_knowledge':
        requireLogin();
        $kid = intval($_POST['knowledge_id'] ?? 0);
        $uid = $_SESSION['user_id'];

        $cur = $db->prepare("SELECT * FROM knowledge WHERE id=?");
        $cur->execute([$kid]);
        $k = $cur->fetch();
        if (!$k) { jsonError('Publicación no encontrada'); break; }

        $orgRole = $k['org_id'] ? myOrgRole($db, intval($k['org_id']), $uid) : null;
        $teamRole = $k['team_id'] ? myTeamRole($db, intval($k['team_id']), $uid) : null;
        $canDelete = ($uid == $k['user_id']) || ($orgRole && canModerateOrg($orgRole)) || ($teamRole === 'Líder');
        if (!$canDelete) { jsonError('No tienes permisos para eliminar'); break; }

        $db->prepare("DELETE FROM knowledge WHERE id=?")->execute([$kid]);
        jsonOk();
        break;

    case 'reuse_knowledge':
        requireLogin();
        $kid = intval($_POST['knowledge_id'] ?? 0);
        $stmt = $db->prepare("SELECT title, type, category_id, description FROM knowledge WHERE id=?");
        $stmt->execute([$kid]);
        $k = $stmt->fetch();
        if (!$k) { jsonError('Publicación no encontrada'); break; }
        jsonOk(['data' => $k]);
        break;
           
    default:
        echo json_encode(['success' => false, 'error' => 'Action not found']);
}
