<?php
require_once __DIR__ . '/includes/auth.php';

// Handle form-based actions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';
    if ($action === 'logout') logout();
}

$currentUser = getCurrentUser();
$page = $_GET['page'] ?? 'home';
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Conecta — Red de Conocimiento Activo</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Sora:wght@400;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    fontFamily: { sans: ['Plus Jakarta Sans', 'sans-serif'], display: ['Sora', 'sans-serif'] },
                    colors: {
                        brand: { 50:'#f5f3ff', 100:'#ede9fe', 200:'#ddd6fe', 300:'#c4b5fd', 400:'#a78bfa', 500:'#8b5cf6', 600:'#7c3aed', 700:'#6d28d9', 800:'#5b21b6', 900:'#4c1d95' },
                        pink: { 500:'#ec4899', 600:'#db2777' },
                        slate: { 50:'#f8fafc', 800:'#1e293b', 900:'#0f172a' }
                    }
                }
            }
        }
    </script>
    <style>
        * { box-sizing: border-box; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; background: #f5f3ff; }
        .modal-backdrop { background: rgba(15,23,42,0.6); backdrop-filter: blur(4px); }
        .card-hover { transition: all .2s ease; }
        .card-hover:hover { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(124,58,237,.15); }
        .type-badge-explicit { background: #ede9fe; color: #7c3aed; border: 1px solid #c4b5fd; }
        .type-badge-tacit { background: #fce7f3; color: #db2777; border: 1px solid #fbcfe8; }
        .progress-bar { background: linear-gradient(90deg, #7c3aed, #ec4899); border-radius: 99px; transition: width .6s ease; }
        .sidebar-link { border-radius: 10px; transition: all .15s ease; }
        .sidebar-link:hover, .sidebar-link.active { background: #ede9fe; color: #7c3aed; }
        .sidebar-link.active { font-weight: 600; }
        .nav-link.active { background: #ede9fe; color: #7c3aed; }
        .btn-primary { background: linear-gradient(135deg, #7c3aed, #6d28d9); color: white; border-radius: 10px; font-weight: 600; transition: all .2s ease; }
        .btn-primary:hover { background: linear-gradient(135deg, #6d28d9, #5b21b6); transform: translateY(-1px); box-shadow: 0 4px 16px rgba(124,58,237,.4); }
        .btn-secondary { background: white; color: #374151; border: 1.5px solid #e5e7eb; border-radius: 10px; font-weight: 500; transition: all .2s; }
        .btn-secondary:hover { border-color: #c4b5fd; color: #7c3aed; }
        .feed-card { background: white; border-radius: 16px; border: 1px solid #f3f4f6; }
        .avatar-ring { border: 3px solid white; box-shadow: 0 0 0 2px #c4b5fd; }
        input:focus, textarea:focus, select:focus { outline: none; border-color: #7c3aed !important; box-shadow: 0 0 0 3px rgba(124,58,237,.1); }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-thumb { background: #c4b5fd; border-radius: 3px; }
        .notification-dot { width: 8px; height: 8px; background: #ec4899; border-radius: 50%; position: absolute; top: 0; right: 0; border: 2px solid white; }
        .org-card { border-radius: 16px; border: 1.5px solid #f3f4f6; background: white; transition: all .2s; }
        .org-card:hover { border-color: #c4b5fd; transform: translateY(-1px); }
        .case-item { border-radius: 12px; cursor: pointer; transition: all .15s; padding: 12px 16px; }
        .case-item:hover, .case-item.active { background: #ede9fe; color: #7c3aed; }
        .case-item.solved { border-left: 3px solid #16a34a; }
        .fade-in { animation: fadeIn .3s ease; }
        @keyframes fadeIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        .skeleton { background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; border-radius: 8px; }
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
        .hero-gradient { background: linear-gradient(135deg, #f5f3ff 0%, #fce7f3 100%); }
        .search-bar { border: 1.5px solid #e5e7eb; border-radius: 12px; transition: all .2s; }
        .search-bar:focus-within { border-color: #7c3aed; box-shadow: 0 0 0 3px rgba(124,58,237,.1); }
    </style>
</head>
<body>

<?php if (!isLoggedIn() && in_array($page, ['home'])): ?>
<!-- LANDING PAGE -->
<div id="landing-page">
    <?php include __DIR__ . '/pages/landing.php'; ?>
</div>

<!-- MODALS (Landing) -->
<div id="modal-overlay" class="hidden fixed inset-0 modal-backdrop z-50 flex items-center justify-center p-4">
    <div id="modal-content" class="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"></div>
</div>

<!-- Login/Register Modal (Landing) -->
<div id="auth-modal" class="hidden fixed inset-0 modal-backdrop z-50 flex items-center justify-center p-4">
    <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
        <div class="flex items-center gap-3 mb-6">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-pink-500 flex items-center justify-center">
                <i class="fa-solid fa-brain text-white"></i>
            </div>
            <div>
                <div class="font-display font-bold text-gray-900 text-xl">Conecta</div>
                <div class="text-xs text-gray-400">Red de Conocimiento Activo</div>
            </div>
        </div>

        <!-- Tabs -->
        <div class="flex bg-gray-100 rounded-xl p-1 mb-6">
            <button onclick="authTab('login')" id="tab-login" class="flex-1 py-2 rounded-lg text-sm font-semibold bg-white text-brand-600 shadow-sm transition-all">Iniciar sesión</button>
            <button onclick="authTab('register')" id="tab-register" class="flex-1 py-2 rounded-lg text-sm font-semibold text-gray-500 transition-all">Registrarse</button>
        </div>

        <!-- Login Form -->
        <div id="form-login">
            <div class="space-y-4">
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
                    <input id="l-email" type="email" placeholder="tu@email.com" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Contraseña</label>
                    <input id="l-password" type="password" placeholder="••••••••" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div id="login-error" class="text-red-500 text-xs hidden"></div>
                <button onclick="doLogin()" class="btn-primary w-full py-3 text-sm">Entrar a Conecta</button>
                <div class="text-center text-xs text-gray-400 mt-2">Demo: angeline@conecta.com / password</div>
            </div>
        </div>

        <!-- Register Form -->
        <div id="form-register" class="hidden">
            <div class="space-y-4">
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Nombre completo</label>
                    <input id="r-name" type="text" placeholder="Tu nombre" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Username</label>
                    <input id="r-username" type="text" placeholder="@username" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
                    <input id="r-email" type="email" placeholder="tu@email.com" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Contraseña</label>
                    <input id="r-password" type="password" placeholder="Mínimo 8 caracteres" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div id="register-error" class="text-red-500 text-xs hidden"></div>
                <button onclick="doRegister()" class="btn-primary w-full py-3 text-sm">Crear cuenta</button>
            </div>
        </div>

        <button onclick="document.getElementById('auth-modal').classList.add('hidden')" class="mt-6 w-full text-xs text-gray-400 hover:text-gray-600">
            Cerrar
        </button>
    </div>
</div>
<?php else: ?>
<!-- MAIN APP -->
<div id="app" class="min-h-screen bg-slate-50">
    <!-- Topbar -->
    <header class="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-gray-100">
        <div class="max-w-7xl mx-auto px-6">
            <div class="h-16 flex items-center justify-between gap-6">
                <!-- Brand -->
                <button class="flex items-center gap-3" onclick="showPage('home')">
                    <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-pink-500 flex items-center justify-center">
                        <i class="fa-solid fa-brain text-white text-sm"></i>
                    </div>
                    <div class="leading-tight text-left">
                        <div class="font-display font-bold text-gray-900 text-lg -mb-0.5">Conecta</div>
                        <div class="text-[11px] text-gray-400">Red de Conocimiento Activo</div>
                    </div>
                </button>

                <!-- Nav -->
                <nav class="hidden md:flex items-center gap-1">
                    <a href="#" onclick="showPage('home')" class="nav-link px-3 py-2 text-sm font-semibold text-gray-600 rounded-xl hover:bg-brand-50 hover:text-brand-700 active" data-page="home">
                        <i class="fa-solid fa-house mr-2 text-xs"></i>Inicio
                    </a>
                    <a href="#" onclick="showPage('cases')" class="nav-link px-3 py-2 text-sm font-semibold text-gray-600 rounded-xl hover:bg-brand-50 hover:text-brand-700" data-page="cases">
                        <i class="fa-solid fa-puzzle-piece mr-2 text-xs"></i>Casos
                    </a>
                    <a href="#" onclick="showPage('organizations')" class="nav-link px-3 py-2 text-sm font-semibold text-gray-600 rounded-xl hover:bg-brand-50 hover:text-brand-700" data-page="organizations">
                        <i class="fa-solid fa-building mr-2 text-xs"></i>Organizaciones
                    </a>
                    <a href="#" onclick="showPage('notifications')" class="nav-link px-3 py-2 text-sm font-semibold text-gray-600 rounded-xl hover:bg-brand-50 hover:text-brand-700 relative" data-page="notifications">
                        <i class="fa-solid fa-bell mr-2 text-xs"></i>Notificaciones
                        <span id="notif-badge" class="hidden absolute -top-0.5 -right-0.5 bg-pink-500 text-white text-[10px] rounded-full w-4 h-4 items-center justify-center">!</span>
                    </a>
                </nav>

                <!-- Actions -->
                <div class="flex items-center gap-2">
                    <button class="w-10 h-10 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50" onclick="showPage('search')" title="Buscar">
                        <i class="fa-solid fa-magnifying-glass text-sm"></i>
                    </button>
                    <button class="btn-primary px-4 py-2.5 text-sm hidden sm:inline-flex items-center gap-2" onclick="showPage('create')">
                        <i class="fa-solid fa-plus"></i> Crear
                    </button>

                    <?php if ($currentUser): ?>
                    <button class="ml-1 flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-2xl hover:bg-gray-50" onclick="showPage('profile')">
                        <?php if (!empty($currentUser['avatar'])): ?>
                        <img src="uploads/<?= sanitize($currentUser['avatar']) ?>" alt="Avatar" class="w-9 h-9 rounded-full object-cover avatar-ring flex-shrink-0">
                        <?php else: ?>
                        <div class="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-pink-400 flex items-center justify-center text-white font-bold text-sm avatar-ring flex-shrink-0">
                            <?= strtoupper(substr($currentUser['name'], 0, 1)) ?>
                        </div>
                        <?php endif; ?>
                        <div class="hidden lg:block min-w-0 text-left">
                            <div class="text-sm font-semibold text-gray-800 truncate"><?= sanitize($currentUser['name']) ?></div>
                            <div class="text-xs text-gray-400">@<?= sanitize($currentUser['username']) ?></div>
                        </div>
                    </button>
                    <form method="post" class="hidden lg:block">
                        <input type="hidden" name="action" value="logout">
                        <button type="submit" class="w-10 h-10 rounded-xl border border-gray-200 text-gray-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200" title="Cerrar sesión">
                            <i class="fa-solid fa-right-from-bracket text-sm"></i>
                        </button>
                    </form>
                    <?php endif; ?>
                </div>
            </div>
        </div>
    </header>

    <!-- Main content -->
    <main class="pb-10">
        <div id="page-home" class="page-section"></div>
        <div id="page-cases" class="page-section hidden"></div>
        <div id="page-organizations" class="page-section hidden"></div>
        <div id="page-search" class="page-section hidden"></div>
        <div id="page-create" class="page-section hidden"></div>
        <div id="page-profile" class="page-section hidden"></div>
        <div id="page-notifications" class="page-section hidden"></div>
    </main>
</div>

<!-- MODALS -->
<div id="modal-overlay" class="hidden fixed inset-0 modal-backdrop z-50 flex items-center justify-center p-4">
    <div id="modal-content" class="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"></div>
</div>

<!-- Login/Register Modal (if not logged in) -->
<?php if (!isLoggedIn()): ?>
<div id="auth-modal" class="fixed inset-0 modal-backdrop z-50 flex items-center justify-center p-4">
    <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
        <div class="flex items-center gap-3 mb-6">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-pink-500 flex items-center justify-center">
                <i class="fa-solid fa-brain text-white"></i>
            </div>
            <div>
                <div class="font-display font-bold text-gray-900 text-xl">Conecta</div>
                <div class="text-xs text-gray-400">Red de Conocimiento Activo</div>
            </div>
        </div>

        <!-- Tabs -->
        <div class="flex bg-gray-100 rounded-xl p-1 mb-6">
            <button onclick="authTab('login')" id="tab-login" class="flex-1 py-2 rounded-lg text-sm font-semibold bg-white text-brand-600 shadow-sm transition-all">Iniciar sesión</button>
            <button onclick="authTab('register')" id="tab-register" class="flex-1 py-2 rounded-lg text-sm font-semibold text-gray-500 transition-all">Registrarse</button>
        </div>

        <!-- Login Form -->
        <div id="form-login">
            <div class="space-y-4">
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
                    <input id="l-email" type="email" placeholder="tu@email.com" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Contraseña</label>
                    <input id="l-password" type="password" placeholder="••••••••" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div id="login-error" class="text-red-500 text-xs hidden"></div>
                <button onclick="doLogin()" class="btn-primary w-full py-3 text-sm">Entrar a Conecta</button>
                <div class="text-center text-xs text-gray-400 mt-2">Demo: angeline@conecta.com / password</div>
            </div>
        </div>

        <!-- Register Form -->
        <div id="form-register" class="hidden">
            <div class="space-y-4">
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Nombre completo</label>
                    <input id="r-name" type="text" placeholder="Tu nombre" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Username</label>
                    <input id="r-username" type="text" placeholder="@username" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
                    <input id="r-email" type="email" placeholder="tu@email.com" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div>
                    <label class="text-xs font-semibold text-gray-600 mb-1 block">Contraseña</label>
                    <input id="r-password" type="password" placeholder="Mínimo 8 caracteres" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
                </div>
                <div id="register-error" class="text-red-500 text-xs hidden"></div>
                <button onclick="doRegister()" class="btn-primary w-full py-3 text-sm">Crear cuenta</button>
            </div>
        </div>
    </div>
</div>
<?php endif; ?>

<?php endif; ?>

<script src="assets/js/app.js"></script>
<script>
<?php if (isLoggedIn()): ?>
window.__currentUserName = <?= json_encode($currentUser['name'] ?? '') ?>;
window.__currentUserId = <?= json_encode(intval($currentUser['id'] ?? 0)) ?>;
showPage('home');
<?php endif; ?>
</script>
</body>
</html>
