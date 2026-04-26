<!-- LANDING PAGE -->
<div class="min-h-screen bg-gradient-to-br from-brand-50 via-white to-pink-50">
    <!-- Nav -->
    <nav class="flex items-center justify-between px-8 py-5 max-w-6xl mx-auto">
        <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-pink-500 flex items-center justify-center">
                <i class="fa-solid fa-brain text-white text-sm"></i>
            </div>
            <div class="font-display font-bold text-gray-900 text-xl">Conecta</div>
        </div>
        <div class="flex gap-3">
            <button onclick="document.getElementById('auth-modal').classList.remove('hidden'); authTab('login')"
                class="btn-secondary px-5 py-2 text-sm">Iniciar sesión</button>
            <button onclick="document.getElementById('auth-modal').classList.remove('hidden'); authTab('register')"
                class="btn-primary px-5 py-2 text-sm">Registrarse gratis</button>
        </div>
    </nav>

    <!-- Hero -->
    <div class="max-w-4xl mx-auto text-center px-8 py-20">
        <div class="inline-flex items-center gap-2 bg-brand-50 text-brand-600 text-xs font-semibold px-4 py-2 rounded-full border border-brand-100 mb-6">
            <i class="fa-solid fa-sparkles"></i> Red de Conocimiento Activo
        </div>
        <h1 class="font-display font-bold text-5xl text-gray-900 leading-tight mb-6">
            Comparte, <span class="text-brand-600">aprende</span> y transforma<br>
            conocimiento en <span class="text-pink-500">acción</span>
        </h1>
        <p class="text-gray-500 text-lg max-w-xl mx-auto mb-10">
            Únete a nuestra comunidad de personas y organizaciones que comparten conocimiento para crear un mundo mejor.
        </p>
        <div class="flex justify-center gap-4">
            <button onclick="document.getElementById('auth-modal').classList.remove('hidden'); authTab('register')"
                class="btn-primary px-8 py-3.5 text-base flex items-center gap-2">
                <i class="fa-solid fa-rocket"></i> Comenzar gratis
            </button>
            <button class="btn-secondary px-8 py-3.5 text-base">Ver demo</button>
        </div>
    </div>

    <!-- Features -->
    <div class="max-w-5xl mx-auto px-8 py-12 grid grid-cols-1 md:grid-cols-5 gap-6 text-center">
        <?php
        $features = [
            ['fa-share-nodes','Comparte','Publica y comparte tu conocimiento con la comunidad','#7c3aed'],
            ['fa-book-open','Aprende','Descubre nuevas ideas y experiencias de valor','#2563eb'],
            ['fa-bullseye','Aplica','Resuelve casos reales y pon en práctica lo aprendido','#dc2626'],
            ['fa-users','Conecta','Únete a organizaciones y colabora con otros miembros','#16a34a'],
            ['fa-trophy','Crece','Gana puntos, sube de nivel y certifica tu aprendizaje','#d97706'],
        ];
        foreach ($features as [$icon, $title, $desc, $color]):
        ?>
        <div class="text-center">
            <div class="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center" style="background:<?= $color ?>20">
                <i class="fa-solid <?= $icon ?> text-xl" style="color:<?= $color ?>"></i>
            </div>
            <div class="font-semibold text-gray-900 text-sm"><?= $title ?></div>
            <div class="text-xs text-gray-500 mt-1"><?= $desc ?></div>
        </div>
        <?php endforeach; ?>
    </div>
</div>
