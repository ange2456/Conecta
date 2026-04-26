/* Conecta SPA (Vanilla JS) */

const API = 'api.php';
const pageLoaders = {};
let orgChatInterval = null;
let currentOrgChatId = null;
let latestOrgMessageId = 0;
let isOrgChatLoading = false;

// ─── Router ───────────────────────────────────────────────────
function showPage(name) {
  if (name !== 'organizations' && orgChatInterval) {
    clearInterval(orgChatInterval);
    orgChatInterval = null;
    currentOrgChatId = null;
  }
  document.querySelectorAll('.page-section').forEach((s) => s.classList.add('hidden'));
  document.querySelectorAll('.nav-link').forEach((l) => l.classList.remove('active'));
  const section = document.getElementById('page-' + name);
  if (section) {
    section.classList.remove('hidden');
    section.classList.add('fade-in');
  }
  const link = document.querySelector(`[data-page="${name}"]`);
  if (link) link.classList.add('active');
  if (pageLoaders[name]) pageLoaders[name]();
}

// ─── API helper ────────────────────────────────────────────────
async function api(action, data = {}, method = 'GET') {
  const opts = { headers: {} };
  try {
    if (method === 'POST') {
      opts.method = 'POST';
      if (data instanceof FormData) {
        data.append('action', action);
        opts.body = data;
      } else {
        const fd = new FormData();
        fd.append('action', action);
        Object.entries(data).forEach(([k, v]) => fd.append(k, v));
        opts.body = fd;
      }
      const response = await fetch(API, opts);
      const result = await response.json();
      return result;
    }
    const params = new URLSearchParams({ action, ...data });
    opts.method = 'GET';
    const response = await fetch(`${API}?${params}`, opts);
    const result = await response.json();
    return result;
  } catch (e) {
    return { success: false, error: 'No se pudo conectar con el servidor. Revisa Apache/MySQL y vuelve a intentar.' };
  }
}

// ─── Auth ──────────────────────────────────────────────────────
function authTab(tab) {
  document.getElementById('form-login')?.classList.toggle('hidden', tab !== 'login');
  document.getElementById('form-register')?.classList.toggle('hidden', tab !== 'register');
  const loginBtn = document.getElementById('tab-login');
  const regBtn = document.getElementById('tab-register');
  if (loginBtn) {
    loginBtn.className =
      tab === 'login'
        ? 'flex-1 py-2 rounded-lg text-sm font-semibold bg-white text-brand-600 shadow-sm transition-all'
        : 'flex-1 py-2 rounded-lg text-sm font-semibold text-gray-500 transition-all';
  }
  if (regBtn) {
    regBtn.className =
      tab === 'register'
        ? 'flex-1 py-2 rounded-lg text-sm font-semibold bg-white text-brand-600 shadow-sm transition-all'
        : 'flex-1 py-2 rounded-lg text-sm font-semibold text-gray-500 transition-all';
  }
}

async function doLogin() {
  const email = document.getElementById('l-email')?.value || '';
  const password = document.getElementById('l-password')?.value || '';
  const err = document.getElementById('login-error');
  try {
    const res = await api('login', { email, password }, 'POST');
    if (res.success) window.location.reload();
    else if (err) {
      err.textContent = res.error || 'No se pudo iniciar sesión';
      err.classList.remove('hidden');
    }
  } catch (e) {
    if (err) {
      err.textContent = 'Error inesperado al iniciar sesión';
      err.classList.remove('hidden');
    }
  }
}

async function doRegister() {
  const name = document.getElementById('r-name')?.value || '';
  const username = document.getElementById('r-username')?.value || '';
  const email = document.getElementById('r-email')?.value || '';
  const password = document.getElementById('r-password')?.value || '';
  const err = document.getElementById('register-error');
  try {
    const res = await api('register', { name, username, email, password }, 'POST');
    if (res.success) window.location.reload();
    else if (err) {
      err.textContent = res.error || 'No se pudo registrar';
      err.classList.remove('hidden');
    }
  } catch (e) {
    if (err) {
      err.textContent = 'Error inesperado al registrarse';
      err.classList.remove('hidden');
    }
  }
}

// ─── UI helpers ────────────────────────────────────────────────
function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60) return 'Hace un momento';
  if (diff < 3600) return `Hace ${Math.round(diff / 60)} min`;
  if (diff < 86400) return `Hace ${Math.round(diff / 3600)} h`;
  return `Hace ${Math.round(diff / 86400)} días`;
}

function typeBadge(type) {
  return type === 'Explícito'
    ? `<span class="type-badge-explicit text-xs font-semibold px-2 py-0.5 rounded-full">${type}</span>`
    : `<span class="type-badge-tacit text-xs font-semibold px-2 py-0.5 rounded-full">${type}</span>`;
}

function avatarEl(name, size = 8, avatar = '') {
  const initial = (name || '?')[0]?.toUpperCase?.() || '?';
  if (avatar) {
    const safeName = String(name || 'avatar').replace(/"/g, '&quot;');
    return `<img src="uploads/${avatar}" alt="${safeName}" class="w-${size} h-${size} rounded-full object-cover flex-shrink-0 border border-gray-100">`;
  }
  return `<div class="w-${size} h-${size} rounded-full bg-gradient-to-br from-brand-400 to-pink-400 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">${initial}</div>`;
}

function skeletonCards(n) {
  return Array(n)
    .fill(0)
    .map(
      () => `
    <div class="bg-white rounded-2xl p-5 border border-gray-100">
      <div class="flex items-center gap-2 mb-3">
        <div class="skeleton w-8 h-8 rounded-full"></div>
        <div class="flex-1">
          <div class="skeleton h-3 w-24 mb-1"></div>
          <div class="skeleton h-2 w-16"></div>
        </div>
      </div>
      <div class="skeleton h-4 w-3/4 mb-2"></div>
      <div class="skeleton h-3 w-full mb-1"></div>
      <div class="skeleton h-3 w-2/3"></div>
    </div>`
    )
    .join('');
}

function emptyState(title, subtitle) {
  return `<div class="text-center py-12">
    <div class="text-5xl mb-3">💡</div>
    <h3 class="font-semibold text-gray-700 mb-1">${title}</h3>
    <p class="text-sm text-gray-400">${subtitle}</p>
  </div>`;
}

// ─── Modal ─────────────────────────────────────────────────────
function openModal(html) {
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}
document.addEventListener('click', (e) => {
  if (e.target?.id === 'modal-overlay') closeModal();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (currentOrgChatId && latestOrgMessageId > 0) {
    api('mark_org_chat_seen', { org_id: currentOrgChatId, last_seen_message_id: latestOrgMessageId }, 'POST');
  }
});

// ─── HOME ──────────────────────────────────────────────────────
let feedOffset = 0;
let currentFeedType = '';

pageLoaders.home = async () => {
  const el = document.getElementById('page-home');
  el.innerHTML = `
  <div class="p-6 max-w-7xl mx-auto">
    <div class="hero-gradient rounded-2xl p-8 mb-8 flex items-center gap-8 overflow-hidden relative">
      <div class="flex-1 relative z-10">
        <h1 class="font-display text-4xl font-bold text-gray-900 leading-tight mb-2">
          Comparte, <span class="text-brand-600">aprende</span><br>
          y transforma conocimiento<br>
          en <span class="text-pink-500">acción</span>
        </h1>
        <p class="text-gray-500 text-sm mt-3 max-w-sm">Únete a nuestra comunidad de personas y organizaciones que comparten conocimiento para crear un mundo mejor.</p>
        <div class="flex gap-3 mt-6">
          <button onclick="showPage('create')" class="btn-primary px-5 py-2.5 text-sm flex items-center gap-2">
            <i class="fa-solid fa-plus"></i> Crear conocimiento
          </button>
          <button onclick="showPage('cases')" class="btn-secondary px-5 py-2.5 text-sm">Explorar casos</button>
        </div>
      </div>
      <div class="hidden lg:block w-72 h-48 rounded-2xl bg-white/70 border border-white shadow-sm"></div>
    </div>

    <div class="flex items-center justify-between mb-5">
      <h2 class="font-display font-bold text-gray-900 text-xl">Feed de conocimiento</h2>
      <div class="flex gap-2">
        <button onclick="filterFeed('')" class="feed-filter-btn btn-secondary text-xs px-3 py-1.5" data-type="">Todo</button>
        <button onclick="filterFeed('Explícito')" class="feed-filter-btn btn-secondary text-xs px-3 py-1.5" data-type="Explícito">Explícito</button>
        <button onclick="filterFeed('Tácito')" class="feed-filter-btn btn-secondary text-xs px-3 py-1.5" data-type="Tácito">Tácito</button>
      </div>
    </div>

    <div id="feed-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
    <div class="text-center mt-6">
      <button onclick="loadMoreFeed()" id="load-more-btn" class="btn-secondary px-6 py-2.5 text-sm">Cargar más</button>
    </div>
  </div>`;

  filterFeed('');
};

function knowledgeCard(k) {
  return `
  <div class="feed-card card-hover p-5 flex flex-col gap-3" id="kcard-${k.id}">
    <div class="flex items-center gap-2.5">
      ${avatarEl(k.author_name, 8, k.avatar)}
      <div class="min-w-0">
        <div class="text-sm font-semibold text-gray-800 truncate">${k.author_name}</div>
        <div class="text-xs text-gray-400">${timeAgo(k.created_at)}</div>
      </div>
      <div class="ml-auto">${typeBadge(k.type)}</div>
    </div>
    <div>
      <h3 class="font-semibold text-gray-900 text-sm leading-snug mb-1 line-clamp-2">${k.title}</h3>
      <p class="text-xs text-gray-500 line-clamp-2">${k.description}</p>
    </div>
    ${
      k.category_name
        ? `<span class="text-xs px-2 py-0.5 rounded-full w-fit" style="background:${k.category_color}20;color:${k.category_color}">${k.category_name}</span>`
        : ''
    }
    <div class="flex items-center gap-4 pt-2 border-t border-gray-50">
      <button onclick="toggleLike(${k.id}, this)" class="flex items-center gap-1.5 text-xs text-gray-400 hover:text-pink-500 transition-colors ${k.is_liked ? 'text-pink-500' : ''}">
        <i class="fa-${k.is_liked ? 'solid' : 'regular'} fa-heart"></i>
        <span class="like-count">${k.likes}</span>
      </button>
      <button onclick="openComments(${k.id})" class="flex items-center gap-1.5 text-xs text-gray-400 hover:text-brand-500 transition-colors">
        <i class="fa-regular fa-comment"></i> ${k.comments_count}
      </button>
      <button onclick="openKnowledgeDetail(${k.id})" class="flex items-center gap-1.5 text-xs text-gray-400 hover:text-brand-500 transition-colors">
        <i class="fa-regular fa-eye"></i>
      </button>
      <button onclick="toggleSave(${k.id}, this)" class="ml-auto flex items-center gap-1 text-xs text-gray-400 hover:text-brand-500 transition-colors ${k.is_saved ? 'text-brand-500' : ''}">
        <i class="fa-${k.is_saved ? 'solid' : 'regular'} fa-bookmark"></i>
      </button>
    </div>
  </div>`;
}

async function loadFeed(reset = true) {
  const grid = document.getElementById('feed-grid');
  const moreBtn = document.getElementById('load-more-btn');
  if (!grid) return;

  if (reset) {
    feedOffset = 0;
    grid.innerHTML = skeletonCards(3);
  }

  const res = await api('get_feed', { limit: 9, offset: feedOffset, type: currentFeedType });
  if (reset) grid.innerHTML = '';

  if (res.data && res.data.length) {
    res.data.forEach((k) => grid.insertAdjacentHTML('beforeend', knowledgeCard(k)));
    feedOffset += res.data.length;
    if (moreBtn) moreBtn.classList.toggle('hidden', res.data.length < 9);
  } else if (reset) {
    grid.innerHTML = emptyState('No hay conocimientos aún', 'Sé el primero en compartir algo.');
    if (moreBtn) moreBtn.classList.add('hidden');
  }
}

function loadMoreFeed() {
  loadFeed(false);
}

function filterFeed(type) {
  currentFeedType = type;
  document.querySelectorAll('.feed-filter-btn').forEach((b) =>
    b.classList.remove('bg-brand-600', 'text-white', 'border-brand-600')
  );
  const active = document.querySelector(`[data-type="${type}"]`);
  if (active) active.classList.add('bg-brand-600', 'text-white', 'border-brand-600');
  loadFeed(true);
}

async function toggleLike(id, btn) {
  const res = await api('toggle_like', { knowledge_id: id }, 'POST');
  if (!res.success) return;
  const icon = btn.querySelector('i');
  const count = btn.querySelector('.like-count');
  if (icon) icon.className = res.liked ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
  btn.classList.toggle('text-pink-500', !!res.liked);
  if (count) count.textContent = String(parseInt(count.textContent || '0', 10) + (res.liked ? 1 : -1));
}

async function toggleSave(id, btn) {
  const res = await api('toggle_save', { knowledge_id: id }, 'POST');
  if (!res.success) return;
  const icon = btn.querySelector('i');
  if (icon) icon.className = res.saved ? 'fa-solid fa-bookmark' : 'fa-regular fa-bookmark';
  btn.classList.toggle('text-brand-500', !!res.saved);
}

async function openComments(kid) {
  const res = await api('get_comments', { knowledge_id: kid });
  const comments = res.data || [];
  openModal(`
  <div class="p-6">
    <div class="flex items-center justify-between mb-5">
      <h3 class="font-display font-bold text-lg">Comentarios</h3>
      <button onclick="closeModal()" class="text-gray-400 hover:text-gray-600"><i class="fa-solid fa-xmark text-xl"></i></button>
    </div>
    <div class="space-y-3 mb-5 max-h-60 overflow-y-auto">
      ${
        comments.length
          ? comments
              .map(
                (c) => `
        <div class="flex gap-2.5">
          ${avatarEl(c.name, 7, c.avatar)}
          <div class="bg-gray-50 rounded-xl px-3 py-2 flex-1">
            <div class="text-xs font-semibold text-gray-700">${c.name}</div>
            <div class="text-xs text-gray-600 mt-0.5">${c.content}</div>
            <div class="text-xs text-gray-400 mt-1">${timeAgo(c.created_at)}</div>
          </div>
        </div>`
              )
              .join('')
          : '<p class="text-center text-gray-400 text-sm py-4">Sé el primero en comentar</p>'
      }
    </div>
    <div class="flex gap-2">
      <input id="comment-input" type="text" placeholder="Escribe un comentario..." class="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm transition-all">
      <button onclick="submitComment(${kid})" class="btn-primary px-4 py-2 text-sm"><i class="fa-solid fa-paper-plane"></i></button>
    </div>
  </div>`);
}

async function submitComment(kid) {
  const input = document.getElementById('comment-input');
  const content = (input?.value || '').trim();
  if (!content) return;
  const res = await api('add_comment', { knowledge_id: kid, content }, 'POST');
  if (res.success) {
    input.value = '';
    openComments(kid);
  }
}

function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  return Promise.resolve();
}

async function openKnowledgeDetail(kid) {
  const res = await api('get_knowledge_detail', { knowledge_id: kid });
  if (!res.success) return alert(res.error || 'No se pudo cargar');
  const k = res.data.knowledge;
  const canEdit = !!res.data.can_edit;
  const fileLink = k.file_path ? `uploads/${k.file_path}` : null;
  const shareUrl = `${window.location.origin}${window.location.pathname}#k=${k.id}`;

  openModal(`
  <div class="p-6">
    <div class="flex items-start justify-between gap-4 mb-4">
      <div class="min-w-0">
        <div class="flex items-center gap-2 mb-1">
          ${typeBadge(k.type)}
          ${k.category_name ? `<span class="text-xs text-gray-400">${k.category_name}</span>` : ''}
        </div>
        <h3 class="font-display font-bold text-xl text-gray-900">${k.title}</h3>
        <div class="text-xs text-gray-400 mt-1">Por ${k.author_name} · ${timeAgo(k.created_at)}</div>
      </div>
      <button onclick="closeModal()" class="text-gray-400 hover:text-gray-600">
        <i class="fa-solid fa-xmark text-xl"></i>
      </button>
    </div>

    <p class="text-sm text-gray-700 leading-relaxed whitespace-pre-line">${k.description}</p>

    ${fileLink ? `
      <div class="mt-4 p-3 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-between gap-3">
        <div class="text-xs text-gray-600 truncate"><i class="fa-solid fa-paperclip mr-2 text-gray-400"></i>${k.file_path}</div>
        <a href="${fileLink}" target="_blank" class="btn-secondary px-3 py-2 text-xs">Ver</a>
      </div>
    ` : ''}

    <div class="flex gap-2 mt-5">
      <button onclick="copyShare('${shareUrl.replace(/'/g, "\\'")}')" class="btn-secondary px-3 py-2 text-xs">
        <i class="fa-regular fa-share-from-square mr-1"></i> Copiar enlace
      </button>
      <button onclick="reuseKnowledge(${k.id})" class="btn-secondary px-3 py-2 text-xs">
        <i class="fa-regular fa-copy mr-1"></i> Reutilizar
      </button>
      <button onclick="openComments(${k.id})" class="btn-secondary px-3 py-2 text-xs">
        <i class="fa-regular fa-comment mr-1"></i> Comentarios
      </button>
      ${canEdit ? `
        <button onclick="openEditKnowledge(${k.id})" class="btn-primary px-3 py-2 text-xs ml-auto">
          <i class="fa-regular fa-pen-to-square mr-1"></i> Editar
        </button>
        <button onclick="deleteKnowledge(${k.id})" class="btn-secondary px-3 py-2 text-xs">
          <i class="fa-regular fa-trash-can mr-1"></i> Eliminar
        </button>
      ` : `<span class="ml-auto"></span>`}
    </div>
  </div>`);
}

async function copyShare(url) {
  await copyToClipboard(url);
  alert('Enlace copiado');
}

async function reuseKnowledge(kid) {
  const res = await api('reuse_knowledge', { knowledge_id: kid }, 'POST');
  if (!res.success) return alert(res.error || 'No se pudo reutilizar');
  const k = res.data;
  window.__draftKnowledge = k;
  showPage('create');
}

async function openEditKnowledge(kid) {
  const res = await api('get_knowledge_detail', { knowledge_id: kid });
  if (!res.success) return alert(res.error || 'No se pudo cargar');
  const k = res.data.knowledge;
  const categoriesRes = await api('get_categories');
  const cats = categoriesRes.data || [];
  openModal(`
  <div class="p-6">
    <div class="flex items-center justify-between mb-5">
      <h3 class="font-display font-bold text-lg">Editar publicación</h3>
      <button onclick="closeModal()" class="text-gray-400 hover:text-gray-600"><i class="fa-solid fa-xmark text-xl"></i></button>
    </div>
    <div class="space-y-3">
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Título</label>
        <input id="e-title" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" value="${(k.title || '').replace(/\"/g,'&quot;')}">
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Tipo</label>
        <select id="e-type" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white">
          ${['Explícito','Tácito'].map(t=>`<option value="${t}" ${k.type===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Categoría</label>
        <select id="e-category" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white">
          <option value="">Sin categoría</option>
          ${cats.map(c=>`<option value="${c.id}" ${String(k.category_id||'')===String(c.id)?'selected':''}>${c.name}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Descripción</label>
        <textarea id="e-description" rows="6" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none">${k.description || ''}</textarea>
      </div>
      <div id="e-error" class="text-red-500 text-xs hidden"></div>
      <button onclick="submitEditKnowledge(${k.id})" class="btn-primary w-full py-3 text-sm">Guardar cambios</button>
    </div>
  </div>`);
}

async function submitEditKnowledge(kid) {
  const title = document.getElementById('e-title')?.value.trim() || '';
  const type = document.getElementById('e-type')?.value || 'Explícito';
  const category_id = document.getElementById('e-category')?.value || '';
  const description = document.getElementById('e-description')?.value.trim() || '';
  const err = document.getElementById('e-error');
  const res = await api('update_knowledge', { knowledge_id: kid, title, type, category_id, description }, 'POST');
  if (res.success) {
    closeModal();
    // refrescar vistas básicas
    if (document.getElementById('feed-grid')) loadFeed(true);
  } else if (err) {
    err.textContent = res.error || 'No se pudo guardar';
    err.classList.remove('hidden');
  }
}

async function deleteKnowledge(kid) {
  if (!confirm('¿Eliminar esta publicación?')) return;
  const res = await api('delete_knowledge', { knowledge_id: kid }, 'POST');
  if (res.success) {
    closeModal();
    if (document.getElementById('feed-grid')) loadFeed(true);
  } else {
    alert(res.error || 'No se pudo eliminar');
  }
}

// ─── CASES ─────────────────────────────────────────────────────
pageLoaders.cases = async () => {
  const el = document.getElementById('page-cases');
  el.innerHTML = `
  <div class="p-6 max-w-6xl mx-auto">
    <div class="mb-6">
      <h1 class="font-display font-bold text-2xl text-gray-900">Casos prácticos</h1>
      <p class="text-gray-500 text-sm mt-1">Resuelve situaciones reales y pon en práctica lo que sabes.</p>
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <div class="p-4 border-b border-gray-50">
          <h2 class="font-semibold text-gray-800 text-sm">Lista de casos</h2>
        </div>
        <div id="cases-list" class="p-3 space-y-1"></div>
      </div>
      <div class="lg:col-span-2" id="case-detail-area">
        <div class="bg-white rounded-2xl border border-gray-100 p-8 flex flex-col items-center justify-center h-full text-center text-gray-400">
          <i class="fa-solid fa-puzzle-piece text-4xl mb-3 text-gray-200"></i>
          <p class="text-sm">Selecciona un caso para comenzar</p>
        </div>
      </div>
    </div>
  </div>`;
  loadCases();
};

async function loadCases() {
  const res = await api('get_cases');
  const list = document.getElementById('cases-list');
  list.innerHTML = (res.data || [])
    .map(
      (c) => `
    <div onclick="loadCaseDetail(${c.id})" class="case-item flex items-center gap-3 ${c.solved ? 'solved' : ''}" id="case-item-${c.id}">
      <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
        c.solved_correct ? 'bg-green-100' : c.solved ? 'bg-red-100' : 'bg-brand-50'
      }">
        <i class="fa-solid ${
          c.solved_correct ? 'fa-check text-green-600' : c.solved ? 'fa-xmark text-red-500' : 'fa-puzzle-piece text-brand-400'
        } text-xs"></i>
      </div>
      <div class="min-w-0">
        <div class="text-sm font-medium text-gray-800 truncate">${c.title}</div>
        <div class="text-xs text-gray-400">${c.level}</div>
      </div>
    </div>`
    )
    .join('');
}

async function loadCaseDetail(cid) {
  document.querySelectorAll('.case-item').forEach((i) => i.classList.remove('active'));
  document.getElementById('case-item-' + cid)?.classList.add('active');
  const res = await api('get_case_detail', { case_id: cid });
  const c = res.data;
  document.getElementById('case-detail-area').innerHTML = `
  <div class="bg-white rounded-2xl border border-gray-100 p-6">
    <div class="flex items-center justify-between mb-4">
      <h2 class="font-display font-bold text-lg text-gray-900">${c.title}</h2>
      <span class="text-xs px-2.5 py-1 bg-brand-50 text-brand-600 rounded-full font-semibold">Nivel: ${c.level}</span>
    </div>
    <div class="bg-gray-50 rounded-xl p-4 mb-5">
      <div class="text-xs font-semibold text-gray-500 mb-1.5">Situación</div>
      <p class="text-sm text-gray-700 leading-relaxed">${c.situation}</p>
    </div>
    <div class="text-xs font-semibold text-gray-500 mb-3">¿Qué harías?</div>
    <div class="space-y-3">
      ${c.options
        .map(
          (o, i) => `
      <label class="flex items-start gap-3 p-4 border-2 border-gray-100 rounded-xl cursor-pointer hover:border-brand-200 hover:bg-brand-50 transition-all" for="opt-${o.id}">
        <input type="radio" name="case-option-${cid}" id="opt-${o.id}" value="${o.id}" class="mt-0.5 accent-brand-600">
        <span class="text-sm text-gray-700">${String.fromCharCode(65 + i)}. ${o.option_text}</span>
      </label>`
        )
        .join('')}
    </div>
    <div id="case-result-${cid}" class="hidden mt-5"></div>
    <button onclick="submitCase(${cid})" id="submit-case-${cid}" class="btn-primary mt-5 px-6 py-3 text-sm w-full">Enviar respuesta</button>
  </div>`;
}

async function submitCase(cid) {
  const selected = document.querySelector(`input[name="case-option-${cid}"]:checked`);
  if (!selected) return alert('Selecciona una opción');
  const res = await api('submit_case', { case_id: cid, option_id: selected.value }, 'POST');
  const resultEl = document.getElementById('case-result-' + cid);
  document.getElementById('submit-case-' + cid)?.classList.add('hidden');
  resultEl.innerHTML = res.correct
    ? `<div class="bg-green-50 border border-green-200 rounded-2xl p-5">
        <div class="flex items-center gap-2 mb-3">
          <div class="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center"><i class="fa-solid fa-check text-white text-sm"></i></div>
          <div class="font-display font-bold text-green-800 text-lg">¡Excelente decisión!</div>
        </div>
        <p class="text-sm text-green-700 leading-relaxed">${res.explanation}</p>
      </div>`
    : `<div class="bg-orange-50 border border-orange-200 rounded-2xl p-5">
        <div class="flex items-center gap-2 mb-3">
          <div class="w-8 h-8 bg-orange-400 rounded-full flex items-center justify-center"><i class="fa-solid fa-lightbulb text-white text-sm"></i></div>
          <div class="font-display font-bold text-orange-800 text-lg">Aprendizaje clave</div>
        </div>
        <p class="text-sm text-orange-700 leading-relaxed">${res.explanation || 'Esa no era la mejor decisión. Intenta reflexionar sobre la gestión del conocimiento.'}</p>
      </div>`;
  resultEl.classList.remove('hidden');
  loadCases();
}

// ─── ORGANIZATIONS ─────────────────────────────────────────────
pageLoaders.organizations = async () => {
  const el = document.getElementById('page-organizations');
  el.innerHTML = `
  <div class="p-6 max-w-7xl mx-auto">
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="font-display font-bold text-2xl text-gray-900">Organizaciones</h1>
        <p class="text-gray-500 text-sm mt-1">Conecta con comunidades y comparte conocimiento de forma estructurada.</p>
      </div>
      <button onclick="openCreateOrg()" class="btn-primary px-4 py-2.5 text-sm flex items-center gap-2">
        <i class="fa-solid fa-plus"></i> Crear organización
      </button>
    </div>
    <div class="search-bar flex items-center gap-2 px-4 py-2.5 bg-white mb-6">
      <i class="fa-solid fa-magnifying-glass text-gray-400 text-sm"></i>
      <input type="text" placeholder="Buscar organizaciones..." id="org-search" class="flex-1 text-sm border-none outline-none bg-transparent" oninput="searchOrgs(this.value)">
    </div>
    <div id="orgs-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
  </div>`;
  loadOrgs();
};

async function loadOrgs(search = '') {
  const res = await api('get_organizations', { search });
  const grid = document.getElementById('orgs-grid');
  grid.innerHTML = (res.data || [])
    .map((o) => {
      const color = o.color || '#7c3aed';
      return `
      <div class="org-card p-5">
        <div class="flex items-start gap-3 mb-3">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg flex-shrink-0" style="background:${color}20;color:${color}">
            ${o.name[0]}
          </div>
          <div class="min-w-0">
            <div class="font-semibold text-gray-900 text-sm truncate">${o.name}</div>
            ${o.category ? `<span class="text-xs px-2 py-0.5 rounded-full font-medium" style="background:${color}15;color:${color}">${o.category}</span>` : ''}
          </div>
        </div>
        ${o.description ? `<p class="text-xs text-gray-500 mb-3 line-clamp-2">${o.description}</p>` : ''}
        <div class="flex items-center gap-3 text-xs text-gray-400 mb-4">
          <span><i class="fa-solid fa-users mr-1"></i>${o.members_count} miembros</span>
          ${o.my_role ? `<span class="ml-auto"><i class="fa-solid fa-shield-halved mr-1"></i>${o.my_role}</span>` : ''}
        </div>
        ${
          o.my_role && o.unread_count
            ? `<div class="mb-3 text-xs font-semibold text-pink-600"><i class="fa-solid fa-comments mr-1"></i>${o.unread_count} mensajes sin leer</div>`
            : ''
        }
        ${
          o.my_role
            ? `<button onclick="showOrgDetail(${o.id})" class="w-full py-2 rounded-xl text-sm font-semibold text-white" style="background:${color}">Entrar</button>`
            : `<button onclick="joinOrg(${o.id}, this)" class="w-full py-2 rounded-xl text-sm font-semibold border-2 transition-all hover:text-white" style="border-color:${color};color:${color}" onmouseover="this.style.background='${color}'" onmouseout="this.style.background=''">Unirse</button>`
        }
      </div>`;
    })
    .join('');
}

function searchOrgs(val) {
  clearTimeout(window._orgTimer);
  window._orgTimer = setTimeout(() => loadOrgs(val), 250);
}

async function joinOrg(id, btn) {
  const res = await api('join_org', { org_id: id }, 'POST');
  if (res.success) {
    btn.textContent = 'Unido ✓';
    btn.disabled = true;
    loadOrgs(document.getElementById('org-search')?.value || '');
  }
}

function openCreateOrg() {
  openModal(`
  <div class="p-6">
    <div class="flex items-center justify-between mb-5">
      <h3 class="font-display font-bold text-lg">Crear organización</h3>
      <button onclick="closeModal()" class="text-gray-400 hover:text-gray-600">
        <i class="fa-solid fa-xmark text-xl"></i>
      </button>
    </div>

    <div class="space-y-3">
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Nombre</label>
        <input id="org-name" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" placeholder="Nombre de la organización">
      </div>

      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Categoría</label>
        <input id="org-category" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" placeholder="Educación, Tecnología...">
      </div>

      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Descripción</label>
        <textarea id="org-description" rows="4" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none" placeholder="¿De qué trata?"></textarea>
      </div>

      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Color</label>
        <input id="org-color" type="color" class="w-16 h-10 p-1 border border-gray-200 rounded-xl" value="#7C3AED">
      </div>

      <div id="org-error" class="text-red-500 text-xs hidden"></div>

      <button onclick="submitCreateOrg()" class="btn-primary w-full py-3 text-sm">
        Crear organización
      </button>
    </div>
  </div>`);
}

async function submitCreateOrg() {
  const name = document.getElementById('org-name')?.value.trim() || '';
  const category = document.getElementById('org-category')?.value.trim() || '';
  const description = document.getElementById('org-description')?.value.trim() || '';
  const color = document.getElementById('org-color')?.value || '#7C3AED';
  const err = document.getElementById('org-error');

  const res = await api('create_organization', { name, category, description, color }, 'POST');
  if (res.success) {
    closeModal();
    showOrgDetail(res.org_id);
  } else if (err) {
    err.textContent = res.error || 'No se pudo crear';
    err.classList.remove('hidden');
  }
}

let orgFeedOffset = 0;

async function showOrgDetail(orgId) {
  const container = document.getElementById('page-organizations');
  if (!container) return;
  if (orgChatInterval) {
    clearInterval(orgChatInterval);
    orgChatInterval = null;
  }
  currentOrgChatId = orgId;
  latestOrgMessageId = 0;

  container.innerHTML = `<div class="p-6 max-w-7xl mx-auto"><div class="skeleton h-40 rounded-2xl"></div></div>`;
  const d = await api('get_organization_detail', { org_id: orgId });

  if (!d.success) {
    container.innerHTML = `<div class="p-6 max-w-7xl mx-auto">${emptyState('Error', d.error || 'No se pudo cargar')}</div>`;
    return;
  }

  const org = d.data.org;
  const role = d.data.my_role;
  const color = org.color || '#7c3aed';

  container.innerHTML = `
  <div class="p-6 max-w-7xl mx-auto">
    <div class="flex items-start justify-between gap-4 mb-6">
      <div class="flex items-start gap-4">
        <div class="w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-xl" style="background:${color}20;color:${color}">
          ${org.name[0]}
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="font-display font-bold text-2xl text-gray-900">${org.name}</h1>
            ${role ? `<span class="text-xs px-2.5 py-1 rounded-full font-semibold" style="background:${color}15;color:${color}">${role}</span>` : ''}
          </div>
          <div class="text-sm text-gray-500 mt-1">${org.description || ''}</div>
          <div class="text-xs text-gray-400 mt-2"><i class="fa-solid fa-users mr-1"></i>${org.members_count} miembros</div>
        </div>
      </div>

      <button onclick="openCreateKnowledgeInOrg(${org.id})" class="btn-primary px-4 py-2.5 text-sm flex items-center gap-2">
        <i class="fa-solid fa-plus"></i> Publicar en la org
      </button>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
      <div class="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-5">
        <div class="flex items-center justify-between">
          <div class="font-semibold text-gray-900">Conocimiento de la organización</div>
          <button onclick="pageLoaders.organizations()" class="btn-secondary px-3 py-2 text-xs">Volver</button>
        </div>
        <div id="org-feed" class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4"></div>
        <div class="text-center mt-5">
          <button id="org-more" class="btn-secondary px-6 py-2.5 text-sm">Cargar más</button>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-gray-100 p-5">
        <div class="flex items-center justify-between">
          <div class="font-semibold text-gray-900">Equipos</div>
          <button onclick="openCreateTeam(${org.id})" class="btn-secondary px-3 py-2 text-xs">Crear</button>
        </div>
        <div id="org-teams" class="space-y-3 mt-4"></div>
      </div>

      <div class="bg-white rounded-2xl border border-gray-100 p-5">
        <div class="font-semibold text-gray-900">Miembros</div>
        <div id="org-members" class="space-y-2 mt-4"></div>
      </div>

      <div class="bg-white rounded-2xl border border-gray-100 p-5 lg:col-span-3">
        <div class="flex items-center justify-between gap-3 mb-3">
          <div class="font-semibold text-gray-900">Chat de la organización</div>
          <div id="org-chat-meta" class="text-xs text-gray-400"></div>
        </div>
        <div id="org-chat-messages" class="space-y-2 h-64 overflow-y-auto bg-gray-50 border border-gray-100 rounded-xl p-3"></div>
        <div class="flex gap-2 mt-3">
          <input id="org-chat-input" type="text" placeholder="Escribe un mensaje..." class="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm">
          <button onclick="sendOrgMessage(${org.id})" class="btn-primary px-4 py-2 text-sm">Enviar</button>
        </div>
        <div id="org-chat-error" class="text-red-500 text-xs mt-2 hidden"></div>
      </div>
    </div>
  </div>`;

  document.getElementById('org-more').onclick = () => loadOrgFeed(orgId, false);
  const chatInput = document.getElementById('org-chat-input');
  if (chatInput) {
    chatInput.addEventListener('keyup', (e) => {
      if (e.key === 'Enter') sendOrgMessage(orgId);
    });
  }
  loadOrgFeed(orgId, true);
  showOrgTeams(orgId);
  loadOrgMembers(orgId);
  loadOrgMessages(orgId, true);
  orgChatInterval = setInterval(() => {
    if (currentOrgChatId !== orgId) return;
    if (document.visibilityState !== 'visible') return;
    loadOrgMessages(orgId, false);
  }, 4000);
}

async function loadOrgMembers(orgId) {
  const el = document.getElementById('org-members');
  if (!el) return;
  const res = await api('get_org_members', { org_id: orgId });
  if (!res.success) {
    el.innerHTML = `<div class="text-xs text-gray-400">${res.error || 'No se pudo cargar miembros'}</div>`;
    return;
  }
  const members = res.data || [];
  const canManage = !!res.can_manage_members;
  const myRole = res.my_role || '';
  if (!members.length) {
    el.innerHTML = `<div class="text-xs text-gray-400">No hay miembros todavía.</div>`;
    return;
  }
  el.innerHTML = members
    .map(
      (m) => `
      <div class="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50">
        ${avatarEl(m.name, 7, m.avatar)}
        <div class="min-w-0 flex-1">
          <div class="text-sm font-medium text-gray-800 truncate">${m.name}</div>
          <div class="text-xs text-gray-400">@${m.username}</div>
        </div>
        ${
          canManage && !m.is_owner && !m.is_me
            ? `<select id="mrole-${m.id}" class="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white">
                ${['Administrador', 'Líder', 'Miembro'].map((r) => `<option value="${r}" ${m.role === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
              <button onclick="saveOrgMemberRole(${orgId}, ${m.id})" class="btn-secondary px-2 py-1 text-xs">Guardar</button>
              <button onclick="removeOrgMember(${orgId}, ${m.id})" class="btn-secondary px-2 py-1 text-xs text-red-600">Expulsar</button>`
            : `<span class="text-[11px] px-2 py-0.5 rounded-full bg-brand-50 text-brand-600 font-semibold">${m.role}${m.is_owner ? ' · Propietario' : m.is_me ? ` · Tú (${myRole})` : ''}</span>`
        }
      </div>
    `
    )
    .join('');
}

async function loadOrgMessages(orgId, scrollToBottom = false) {
  if (isOrgChatLoading) return;
  const list = document.getElementById('org-chat-messages');
  const meta = document.getElementById('org-chat-meta');
  if (!list) return;
  isOrgChatLoading = true;
  const useSince = latestOrgMessageId > 0 && !scrollToBottom;
  const res = await api('get_org_messages', { org_id: orgId, limit: 60, since_id: useSince ? latestOrgMessageId : 0 });
  isOrgChatLoading = false;
  if (!res.success) {
    list.innerHTML = `<div class="text-xs text-gray-400">${res.error || 'No se pudo cargar chat'}</div>`;
    return;
  }
  const me = (window.__currentUserName || '').trim().toLowerCase();
  const msgs = res.data || [];
  if (typeof res.latest_message_id === 'number') {
    latestOrgMessageId = Math.max(latestOrgMessageId, res.latest_message_id);
  }
  if (meta) {
    const unread = parseInt(res.unread_count || 0, 10);
    const seenText = res.last_seen_at ? ` · Última vez visto: ${timeAgo(res.last_seen_at)}` : '';
    meta.textContent = unread > 0 ? `${unread} sin leer${seenText}` : `Todo al día${seenText}`;
  }
  if (!msgs.length && !list.innerHTML) {
    list.innerHTML = `<div class="text-xs text-gray-400">Aún no hay mensajes. Sé el primero en escribir.</div>`;
    return;
  }
  const html = msgs
    .map((m) => {
      const mine = me && String(m.name || '').trim().toLowerCase() === me;
      return `
      <div class="flex ${mine ? 'justify-end' : 'justify-start'}">
        <div class="${mine ? 'bg-brand-600 text-white' : 'bg-white text-gray-800'} max-w-[80%] rounded-xl px-3 py-2 border border-gray-100">
          <div class="text-[11px] ${mine ? 'text-brand-100' : 'text-gray-400'} mb-0.5">${m.name} · ${timeAgo(m.created_at)}</div>
          <div class="text-sm whitespace-pre-wrap break-words">${m.content}</div>
        </div>
      </div>
    `;
    })
    .join('');
  if (useSince && list.innerHTML && msgs.length) list.insertAdjacentHTML('beforeend', html);
  else list.innerHTML = html || `<div class="text-xs text-gray-400">Aún no hay mensajes. Sé el primero en escribir.</div>`;
  const shouldScroll = scrollToBottom || useSince;
  if (shouldScroll) list.scrollTop = list.scrollHeight;
  if (latestOrgMessageId > 0 && document.visibilityState === 'visible') {
    api('mark_org_chat_seen', { org_id: orgId, last_seen_message_id: latestOrgMessageId }, 'POST');
  }
}

async function sendOrgMessage(orgId) {
  const input = document.getElementById('org-chat-input');
  const err = document.getElementById('org-chat-error');
  const content = (input?.value || '').trim();
  if (!content) return;
  const res = await api('send_org_message', { org_id: orgId, content }, 'POST');
  if (!res.success) {
    if (err) {
      err.textContent = res.error || 'No se pudo enviar el mensaje';
      err.classList.remove('hidden');
    }
    return;
  }
  if (err) err.classList.add('hidden');
  input.value = '';
  loadOrgMessages(orgId, true);
}

async function saveOrgMemberRole(orgId, userId) {
  const select = document.getElementById(`mrole-${userId}`);
  if (!select) return;
  const role = select.value;
  const res = await api('update_org_member_role', { org_id: orgId, target_user_id: userId, role }, 'POST');
  if (!res.success) {
    alert(res.error || 'No se pudo actualizar el rol');
    return;
  }
  loadOrgMembers(orgId);
}

async function removeOrgMember(orgId, userId) {
  if (!confirm('¿Seguro que deseas expulsar este miembro?')) return;
  const res = await api('remove_org_member', { org_id: orgId, target_user_id: userId }, 'POST');
  if (!res.success) {
    alert(res.error || 'No se pudo expulsar al miembro');
    return;
  }
  loadOrgMembers(orgId);
}

async function loadOrgFeed(orgId, reset = true) {
  const grid = document.getElementById('org-feed');
  const more = document.getElementById('org-more');
  if (!grid) return;

  if (reset) {
    orgFeedOffset = 0;
    grid.innerHTML = skeletonCards(3);
  }

  const res = await api('get_org_feed', { org_id: orgId, limit: 9, offset: orgFeedOffset });
  if (reset) grid.innerHTML = '';

  if (res.data?.length) {
    res.data.forEach((k) => grid.insertAdjacentHTML('beforeend', knowledgeCard(k)));
    orgFeedOffset += res.data.length;
    if (more) more.classList.toggle('hidden', res.data.length < 9);
  } else if (reset) {
    grid.innerHTML = emptyState('Aún no hay publicaciones', 'Sé el primero en compartir conocimiento en esta organización.');
    if (more) more.classList.add('hidden');
  }
}

async function showOrgTeams(orgId) {
  const list = document.getElementById('org-teams');
  if (!list) return;
  list.innerHTML = `<div class="skeleton h-20 rounded-2xl mb-3"></div><div class="skeleton h-20 rounded-2xl"></div>`;

  const res = await api('get_org_teams', { org_id: orgId });
  if (!res.success) {
    list.innerHTML = emptyState('Error', res.error || 'No se pudo cargar equipos');
    return;
  }

  const teams = res.data || [];
  if (!teams.length) {
    list.innerHTML = `<div class="text-center text-sm text-gray-400 py-6">Aún no hay equipos.</div>`;
    return;
  }

  list.innerHTML = teams
    .map(
      (t) => `
    <div class="bg-white border border-gray-100 rounded-2xl p-4 card-hover">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="font-semibold text-gray-900 truncate">${t.name}</div>
          <div class="text-xs text-gray-500 mt-1 line-clamp-2">${t.description || ''}</div>
          <div class="text-xs text-gray-400 mt-2"><i class="fa-solid fa-users mr-1"></i>${t.members_count || 0} miembros</div>
        </div>
        <div class="flex flex-col gap-2">
          ${
            t.my_role
              ? `<button onclick="showTeamDetail(${t.id})" class="btn-primary px-3 py-2 text-xs">Entrar</button>`
              : `<button onclick="joinTeam(${t.id})" class="btn-secondary px-3 py-2 text-xs">Unirme</button>`
          }
        </div>
      </div>
    </div>`
    )
    .join('');
}

function openCreateTeam(orgId) {
  openModal(`
  <div class="p-6">
    <div class="flex items-center justify-between mb-5">
      <h3 class="font-display font-bold text-lg">Crear equipo</h3>
      <button onclick="closeModal()" class="text-gray-400 hover:text-gray-600">
        <i class="fa-solid fa-xmark text-xl"></i>
      </button>
    </div>
    <div class="space-y-3">
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Nombre</label>
        <input id="team-name" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" placeholder="Nombre del equipo">
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Descripción</label>
        <textarea id="team-description" rows="4" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none" placeholder="¿Qué hará este equipo?"></textarea>
      </div>
      <div id="team-error" class="text-red-500 text-xs hidden"></div>
      <button onclick="submitCreateTeam(${orgId})" class="btn-primary w-full py-3 text-sm">Crear equipo</button>
    </div>
  </div>`);
}

async function submitCreateTeam(orgId) {
  const name = document.getElementById('team-name')?.value.trim() || '';
  const description = document.getElementById('team-description')?.value.trim() || '';
  const err = document.getElementById('team-error');
  const res = await api('create_team', { org_id: orgId, name, description }, 'POST');
  if (res.success) {
    closeModal();
    showTeamDetail(res.team_id);
  } else if (err) {
    err.textContent = res.error || 'No se pudo crear';
    err.classList.remove('hidden');
  }
}

async function joinTeam(teamId) {
  const res = await api('join_team', { team_id: teamId }, 'POST');
  if (res.success) showTeamDetail(teamId);
  else alert(res.error || 'No se pudo unir');
}

async function showTeamDetail(teamId) {
  const container = document.getElementById('page-organizations');
  if (!container) return;

  container.innerHTML = `
  <div class="p-6 max-w-7xl mx-auto">
    <div class="flex items-start justify-between gap-4 mb-6">
      <div>
        <h1 class="font-display font-bold text-2xl text-gray-900">Equipo</h1>
        <p class="text-sm text-gray-500">Conocimiento compartido por el equipo.</p>
      </div>
      <button onclick="openCreateKnowledgeInTeam(${teamId})" class="btn-primary px-4 py-2.5 text-sm flex items-center gap-2">
        <i class="fa-solid fa-plus"></i> Publicar en el equipo
      </button>
    </div>
    <div class="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
      <div class="flex items-center justify-between">
        <div class="font-semibold text-gray-900">Feed del equipo</div>
        <button onclick="pageLoaders.organizations()" class="btn-secondary px-3 py-2 text-xs">Volver</button>
      </div>
      <div id="team-feed" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4"></div>
      <div class="text-center mt-5">
        <button id="team-more" class="btn-secondary px-6 py-2.5 text-sm">Cargar más</button>
      </div>
    </div>
  </div>`;

  window.__teamFeedOffset = 0;
  document.getElementById('team-more').onclick = () => loadTeamFeed(teamId, false);
  loadTeamFeed(teamId, true);
}

async function loadTeamFeed(teamId, reset = true) {
  const grid = document.getElementById('team-feed');
  const more = document.getElementById('team-more');
  if (!grid) return;

  if (reset) {
    window.__teamFeedOffset = 0;
    grid.innerHTML = skeletonCards(3);
  }

  const res = await api('get_feed', { team_id: teamId, limit: 9, offset: window.__teamFeedOffset });
  if (reset) grid.innerHTML = '';

  if (res.data?.length) {
    res.data.forEach((k) => grid.insertAdjacentHTML('beforeend', knowledgeCard(k)));
    window.__teamFeedOffset += res.data.length;
    if (more) more.classList.toggle('hidden', res.data.length < 9);
  } else if (reset) {
    grid.innerHTML = emptyState('Aún no hay publicaciones', 'Sé el primero en compartir en este equipo.');
    if (more) more.classList.add('hidden');
  }
}

function openCreateKnowledgeInOrg(orgId) {
  window.__currentOrgId = orgId;
  showPage('create');
}

function openCreateKnowledgeInTeam(teamId) {
  window.__currentTeamId = teamId;
  showPage('create');
}

// ─── CREATE KNOWLEDGE ──────────────────────────────────────────
let categories = [];
pageLoaders.create = async () => {
  const el = document.getElementById('page-create');
  if (!categories.length) {
    const res = await api('get_categories');
    categories = res.data || [];
  }
  el.innerHTML = `
  <div class="p-6 max-w-2xl mx-auto">
    <div class="flex items-center gap-3 mb-6">
      <button onclick="showPage('home')" class="w-8 h-8 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50">
        <i class="fa-solid fa-arrow-left text-sm"></i>
      </button>
      <h1 class="font-display font-bold text-2xl text-gray-900">Crear conocimiento</h1>
    </div>
    <div class="bg-white rounded-2xl border border-gray-100 p-6 space-y-5">
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-2 block">Título</label>
        <input id="k-title" type="text" placeholder="Escribe un título atractivo" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all">
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-2 block">Tipo de conocimiento</label>
        <div class="grid grid-cols-2 gap-3">
          <label class="border-2 rounded-xl p-4 cursor-pointer transition-all hover:border-brand-300 border-brand-500 bg-brand-50" id="type-explicit">
            <input type="radio" name="k-type" value="Explícito" class="hidden" checked>
            <div class="flex items-center gap-2 mb-1.5">
              <i class="fa-solid fa-book text-brand-600"></i>
              <span class="text-sm font-semibold text-brand-700">Explícito</span>
            </div>
            <p class="text-xs text-gray-500">Información estructurada, documentos, guías, datos.</p>
          </label>
          <label class="border-2 rounded-xl p-4 cursor-pointer transition-all hover:border-pink-300" id="type-tacit">
            <input type="radio" name="k-type" value="Tácito" class="hidden">
            <div class="flex items-center gap-2 mb-1.5">
              <i class="fa-solid fa-brain text-pink-500"></i>
              <span class="text-sm font-semibold text-pink-600">Tácito</span>
            </div>
            <p class="text-xs text-gray-500">Experiencias, aprendizajes personales, consejos.</p>
          </label>
        </div>
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-2 block">Categoría</label>
        <select id="k-category" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all bg-white">
          <option value="">Selecciona una categoría</option>
          ${categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-2 block">Descripción</label>
        <textarea id="k-description" rows="5" placeholder="Escribe aquí tu conocimiento..." class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm transition-all resize-none"></textarea>
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-2 block">Adjuntar archivo <span class="text-gray-400">(opcional)</span></label>
        <div class="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-brand-300 transition-colors cursor-pointer" onclick="document.getElementById('k-file').click()">
          <i class="fa-solid fa-paperclip text-gray-400 text-xl mb-2"></i>
          <p class="text-sm text-gray-500">Arrastra tu archivo aquí o <span class="text-brand-600 font-medium">selecciona</span></p>
          <input type="file" id="k-file" class="hidden">
          <div id="file-name" class="text-xs text-brand-600 mt-1 hidden"></div>
        </div>
      </div>
      <div id="create-error" class="text-red-500 text-xs hidden"></div>
      <button onclick="submitKnowledge()" class="btn-primary w-full py-3 text-sm">
        <i class="fa-solid fa-paper-plane mr-2"></i> Publicar conocimiento
      </button>
    </div>
  </div>`;

  // Prefill si viene de "Reutilizar"
  if (window.__draftKnowledge) {
    const d = window.__draftKnowledge;
    window.__draftKnowledge = null;
    const title = document.getElementById('k-title');
    const desc = document.getElementById('k-description');
    const cat = document.getElementById('k-category');
    if (title) title.value = d.title || '';
    if (desc) desc.value = d.description || '';
    if (cat) cat.value = d.category_id || '';
    const typeVal = d.type || 'Explícito';
    const typeRadio = document.querySelector(`input[name="k-type"][value="${typeVal}"]`);
    if (typeRadio) typeRadio.checked = true;
    document.getElementById('type-explicit').classList.toggle('border-brand-500', typeVal === 'Explícito');
    document.getElementById('type-explicit').classList.toggle('bg-brand-50', typeVal === 'Explícito');
    document.getElementById('type-tacit').classList.toggle('border-pink-500', typeVal === 'Tácito');
    document.getElementById('type-tacit').classList.toggle('bg-pink-50', typeVal === 'Tácito');
  }

  document.querySelectorAll('input[name="k-type"]').forEach((radio) => {
    radio.closest('label').addEventListener('click', () => {
      document.getElementById('type-explicit').classList.remove('border-brand-500', 'bg-brand-50');
      document.getElementById('type-tacit').classList.remove('border-pink-500', 'bg-pink-50');
      const target = radio.value === 'Explícito' ? document.getElementById('type-explicit') : document.getElementById('type-tacit');
      const cls = radio.value === 'Explícito' ? ['border-brand-500', 'bg-brand-50'] : ['border-pink-500', 'bg-pink-50'];
      target.classList.add(...cls);
    });
  });

  document.getElementById('k-file').addEventListener('change', (e) => {
    const fn = document.getElementById('file-name');
    fn.textContent = e.target.files[0]?.name || '';
    fn.classList.toggle('hidden', !e.target.files[0]);
  });
};

async function submitKnowledge() {
  const title = document.getElementById('k-title')?.value.trim();
  const type = document.querySelector('input[name="k-type"]:checked')?.value || 'Explícito';
  const category_id = document.getElementById('k-category')?.value || '';
  const description = document.getElementById('k-description')?.value.trim();
  const fileInput = document.getElementById('k-file');
  const err = document.getElementById('create-error');

  if (!title || !description) {
    err.textContent = 'Título y descripción son obligatorios';
    err.classList.remove('hidden');
    return;
  }

  const fd = new FormData();
  fd.append('title', title);
  fd.append('type', type);
  fd.append('category_id', category_id);
  fd.append('description', description);
  if (window.__currentOrgId) fd.append('org_id', window.__currentOrgId);
  if (window.__currentTeamId) fd.append('team_id', window.__currentTeamId);
  if (fileInput?.files?.[0]) fd.append('file', fileInput.files[0]);

  const res = await api('create_knowledge', fd, 'POST');
  if (res.success) {
    const backToOrgId = window.__currentOrgId || null;
    window.__currentOrgId = null;
    const backToTeamId = window.__currentTeamId || null;
    window.__currentTeamId = null;
    if (backToTeamId) showTeamDetail(backToTeamId);
    else if (backToOrgId) showOrgDetail(backToOrgId);
    else showPage('home');
  }
  else {
    err.textContent = res.error || 'Error al publicar';
    err.classList.remove('hidden');
  }
}

// ─── SEARCH ────────────────────────────────────────────────────
let searchType = '';
pageLoaders.search = async () => {
  const el = document.getElementById('page-search');
  el.innerHTML = `
  <div class="p-6 max-w-4xl mx-auto">
    <h1 class="font-display font-bold text-2xl text-gray-900 mb-6">Buscar conocimiento</h1>
    <div class="search-bar flex items-center gap-3 px-5 py-3 bg-white mb-5">
      <i class="fa-solid fa-magnifying-glass text-gray-400"></i>
      <input type="text" id="search-input" placeholder="trabajo en equipo, liderazgo, tecnología..." class="flex-1 text-sm border-none outline-none bg-transparent">
      <button onclick="doSearch()" class="btn-primary px-5 py-2 text-sm">Buscar</button>
    </div>
    <div class="flex gap-2 mb-6 flex-wrap">
      ${['Todo', 'Explícito', 'Tácito']
        .map(
          (t) =>
            `<button onclick="setSearchType('${t}')" class="search-type-btn btn-secondary text-xs px-3 py-1.5 ${
              t === 'Todo' ? 'bg-brand-600 text-white border-brand-600' : ''
            }" data-stype="${t}">${t}</button>`
        )
        .join('')}
    </div>
    <div id="search-results" class="space-y-3"></div>
  </div>`;
  document.getElementById('search-input').addEventListener('keyup', (e) => e.key === 'Enter' && doSearch());
};

function setSearchType(t) {
  searchType = t === 'Todo' ? '' : t;
  document.querySelectorAll('.search-type-btn').forEach((b) => {
    const isActive = b.dataset.stype === t;
    b.className = `search-type-btn text-xs px-3 py-1.5 rounded-xl font-medium border transition-all ${
      isActive ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-gray-600 border-gray-200 hover:border-brand-300'
    }`;
  });
  doSearch();
}

async function doSearch() {
  const q = document.getElementById('search-input')?.value.trim() || '';
  const res = await api('get_feed', { limit: 20, offset: 0, type: searchType, search: q });
  const container = document.getElementById('search-results');
  if (!res.data?.length) {
    container.innerHTML = emptyState('Sin resultados', 'Intenta con otras palabras clave.');
    return;
  }
  container.innerHTML = res.data
    .map(
      (k) => `
  <div class="bg-white rounded-xl border border-gray-100 p-4 flex items-start gap-3 card-hover">
    ${avatarEl(k.author_name, 8, k.avatar)}
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2 mb-1">
        ${typeBadge(k.type)}
        ${k.category_name ? `<span class="text-xs text-gray-400">${k.category_name}</span>` : ''}
      </div>
      <h3 class="font-semibold text-gray-900 text-sm mb-0.5">${k.title}</h3>
      <p class="text-xs text-gray-500 line-clamp-2">${k.description}</p>
      <div class="flex items-center gap-3 mt-2 text-xs text-gray-400">
        <span>Por ${k.author_name}</span>
        <span>·</span><span>${timeAgo(k.created_at)}</span>
      </div>
    </div>
  </div>`
    )
    .join('');
}

// ─── PROFILE ───────────────────────────────────────────────────
pageLoaders.profile = async () => {
  const el = document.getElementById('page-profile');
  el.innerHTML = `<div class="p-6 max-w-4xl mx-auto"><div class="skeleton h-48 rounded-2xl mb-4"></div><div class="skeleton h-32 rounded-2xl"></div></div>`;
  const res = await api('get_profile');
  if (!res.success) {
    el.innerHTML = '<div class="p-6 text-center text-gray-500">Inicia sesión para ver tu perfil.</div>';
    return;
  }
  const u = res.data;
  const progress = Math.min(100, Math.round((u.points / u.next_level_points) * 100));
  el.innerHTML = `
  <div class="p-6 max-w-4xl mx-auto">
    <div class="bg-white rounded-2xl border border-gray-100 p-6 mb-5">
      <div class="flex items-start gap-5">
        ${
          u.avatar
            ? `<img src="uploads/${u.avatar}" class="w-20 h-20 rounded-2xl object-cover avatar-ring flex-shrink-0" alt="${(u.name || 'Avatar').replace(/"/g, '&quot;')}">`
            : `<div class="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-400 to-pink-400 flex items-center justify-center text-white font-bold text-3xl avatar-ring flex-shrink-0">
                ${u.name[0].toUpperCase()}
              </div>`
        }
        <div class="flex-1">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h1 class="font-display font-bold text-2xl text-gray-900">${u.name}</h1>
              <p class="text-gray-400 text-sm">@${u.username}</p>
            </div>
            <button onclick="openProfileSettings()" class="w-10 h-10 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50" title="Ajustes">
              <i class="fa-solid fa-gear text-sm"></i>
            </button>
          </div>
          <div class="flex items-center gap-2 mt-2">
            <span class="text-xs px-2.5 py-1 bg-brand-50 text-brand-600 rounded-full font-semibold">Nivel: ${u.level}</span>
            <span class="text-xs text-gray-500 font-medium">Puntos: ${u.points} ⭐</span>
          </div>
          <div class="mt-3">
            <div class="flex justify-between text-xs text-gray-500 mb-1">
              <span>Progreso al siguiente nivel</span>
              <span>${u.points}/${u.next_level_points}</span>
            </div>
            <div class="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div class="progress-bar h-full" style="width:${progress}%"></div>
            </div>
          </div>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-gray-50">
        ${[
          ['Conocimientos', u.knowledge_count],
          ['Guardados', u.saved_count],
          ['Organizaciones', u.org_count],
          ['Casos resueltos', u.cases_count],
        ]
          .map(
            ([label, val]) => `
        <div class="text-center">
          <div class="text-2xl font-bold text-gray-900">${val}</div>
          <div class="text-xs text-gray-400 mt-0.5">${label}</div>
        </div>`
          )
          .join('')}
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-gray-100 p-6">
      <h2 class="font-semibold text-gray-900 mb-4">Mis publicaciones recientes</h2>
      <div class="space-y-3">
        ${
          (u.recent_knowledge || []).length
            ? u.recent_knowledge
                .map(
                  (k) => `
        <div class="flex items-start gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${k.type === 'Explícito' ? 'bg-brand-50' : 'bg-pink-50'}">
            <i class="fa-solid ${k.type === 'Explícito' ? 'fa-book text-brand-500' : 'fa-brain text-pink-500'} text-xs"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">${typeBadge(k.type)}</div>
            <div class="text-sm font-medium text-gray-800 mt-0.5 truncate">${k.title}</div>
            <div class="text-xs text-gray-400 mt-0.5">${timeAgo(k.created_at)}</div>
          </div>
        </div>`
                )
                .join('')
            : '<p class="text-sm text-gray-400 text-center py-4">Aún no has publicado conocimiento.</p>'
        }
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-gray-100 p-6 mt-5">
      <h2 class="font-semibold text-gray-900 mb-4">Conocimientos guardados</h2>
      <div class="space-y-3">
        ${
          (u.saved_knowledge || []).length
            ? u.saved_knowledge
                .map(
                  (k) => `
        <div class="flex items-start gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${k.type === 'Explícito' ? 'bg-brand-50' : 'bg-pink-50'}">
            <i class="fa-solid ${k.type === 'Explícito' ? 'fa-book text-brand-500' : 'fa-brain text-pink-500'} text-xs"></i>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">${typeBadge(k.type)}</div>
            <button onclick="openKnowledgeDetail(${k.id})" class="text-sm font-medium text-gray-800 mt-0.5 truncate hover:text-brand-600 text-left">
              ${k.title}
            </button>
            <div class="text-xs text-gray-400 mt-0.5">Por ${k.author_name} · ${timeAgo(k.created_at)}</div>
          </div>
        </div>`
                )
                .join('')
            : '<p class="text-sm text-gray-400 text-center py-4">Aún no has guardado conocimientos.</p>'
        }
      </div>
    </div>
  </div>`;
};

async function openProfileSettings() {
  const res = await api('get_my_settings');
  if (!res.success) {
    alert(res.error || 'No se pudo cargar configuración');
    return;
  }
  const u = res.data;
  openModal(`
  <div class="p-6">
    <div class="flex items-center justify-between mb-5">
      <h3 class="font-display font-bold text-lg">Configuración de perfil</h3>
      <button onclick="closeModal()" class="text-gray-400 hover:text-gray-600"><i class="fa-solid fa-xmark text-xl"></i></button>
    </div>
    <div class="space-y-3">
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Nombre</label>
        <input id="s-name" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" value="${(u.name || '').replace(/"/g, '&quot;')}">
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Username</label>
        <input id="s-username" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" value="${(u.username || '').replace(/"/g, '&quot;')}">
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
        <input id="s-email" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" value="${(u.email || '').replace(/"/g, '&quot;')}">
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Confirmar email</label>
        <input id="s-email-confirm" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm" value="${(u.email || '').replace(/"/g, '&quot;')}">
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Bio</label>
        <textarea id="s-bio" rows="3" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none">${u.bio || ''}</textarea>
      </div>
      <div>
        <label class="text-xs font-semibold text-gray-600 mb-1 block">Avatar</label>
        <input id="s-avatar" type="file" accept=".png,.jpg,.jpeg,.webp" class="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white">
      </div>
      <div class="pt-2 border-t border-gray-100">
        <div class="text-xs font-semibold text-gray-600 mb-2">Cambiar contraseña (opcional)</div>
        <input id="s-current-password" type="password" placeholder="Contraseña actual" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm mb-2">
        <input id="s-new-password" type="password" placeholder="Nueva contraseña" class="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm">
      </div>
      <div id="settings-error" class="text-red-500 text-xs hidden"></div>
      <button onclick="submitProfileSettings()" class="btn-primary w-full py-3 text-sm">Guardar cambios</button>
    </div>
  </div>`);
}

async function submitProfileSettings() {
  const name = document.getElementById('s-name')?.value.trim() || '';
  const username = document.getElementById('s-username')?.value.trim() || '';
  const email = document.getElementById('s-email')?.value.trim() || '';
  const confirm_email = document.getElementById('s-email-confirm')?.value.trim() || '';
  const bio = document.getElementById('s-bio')?.value.trim() || '';
  const avatarFile = document.getElementById('s-avatar')?.files?.[0] || null;
  const current_password = document.getElementById('s-current-password')?.value || '';
  const new_password = document.getElementById('s-new-password')?.value || '';
  const err = document.getElementById('settings-error');

  const fd = new FormData();
  fd.append('name', name);
  fd.append('username', username);
  fd.append('email', email);
  fd.append('confirm_email', confirm_email);
  fd.append('bio', bio);
  fd.append('current_password', current_password);
  fd.append('new_password', new_password);
  if (avatarFile) fd.append('avatar', avatarFile);

  const res = await api('update_my_settings', fd, 'POST');
  if (!res.success) {
    if (err) {
      err.textContent = res.error || 'No se pudo actualizar';
      err.classList.remove('hidden');
    }
    return;
  }

  closeModal();
  showPage('profile');
}

// ─── NOTIFICATIONS ─────────────────────────────────────────────
pageLoaders.notifications = async () => {
  const el = document.getElementById('page-notifications');
  el.innerHTML = `
  <div class="p-6 max-w-2xl mx-auto">
    <h1 class="font-display font-bold text-2xl text-gray-900 mb-6">Notificaciones</h1>
    <div id="notif-list" class="space-y-2"></div>
  </div>`;
  const res = await api('get_notifications');
  const list = document.getElementById('notif-list');
  list.innerHTML = res.data?.length
    ? res.data
        .map(
          (n) => `
  <div class="bg-white border border-gray-100 rounded-xl p-4 flex items-start gap-3 ${!n.is_read ? 'border-l-4 border-l-brand-400' : ''}">
    <div class="w-8 h-8 rounded-full bg-brand-50 flex items-center justify-center flex-shrink-0">
      <i class="fa-solid fa-bell text-brand-500 text-xs"></i>
    </div>
    <div>
      <p class="text-sm text-gray-700">${n.message}</p>
      <p class="text-xs text-gray-400 mt-1">${timeAgo(n.created_at)}</p>
    </div>
  </div>`
        )
        .join('')
    : emptyState('Sin notificaciones', 'Cuando haya actividad, aparecerá aquí.');
};

// ─── Exponer helpers globales usados por HTML inline ───────────
window.showPage = showPage;
window.api = api;
window.authTab = authTab;
window.doLogin = doLogin;
window.doRegister = doRegister;
window.loadMoreFeed = loadMoreFeed;
window.filterFeed = filterFeed;
window.toggleLike = toggleLike;
window.toggleSave = toggleSave;
window.openComments = openComments;
window.openKnowledgeDetail = openKnowledgeDetail;
window.copyShare = copyShare;
window.reuseKnowledge = reuseKnowledge;
window.openEditKnowledge = openEditKnowledge;
window.submitEditKnowledge = submitEditKnowledge;
window.deleteKnowledge = deleteKnowledge;
window.submitComment = submitComment;
window.loadCaseDetail = loadCaseDetail;
window.submitCase = submitCase;
window.searchOrgs = searchOrgs;
window.joinOrg = joinOrg;
window.openCreateOrg = openCreateOrg;
window.submitCreateOrg = submitCreateOrg;
window.showOrgDetail = showOrgDetail;
window.sendOrgMessage = sendOrgMessage;
window.saveOrgMemberRole = saveOrgMemberRole;
window.removeOrgMember = removeOrgMember;
window.openCreateKnowledgeInOrg = openCreateKnowledgeInOrg;
window.openCreateKnowledgeInTeam = openCreateKnowledgeInTeam;
window.openCreateTeam = openCreateTeam;
window.submitCreateTeam = submitCreateTeam;
window.joinTeam = joinTeam;
window.showTeamDetail = showTeamDetail;
window.submitKnowledge = submitKnowledge;
window.setSearchType = setSearchType;
window.doSearch = doSearch;
window.closeModal = closeModal;
window.openProfileSettings = openProfileSettings;
window.submitProfileSettings = submitProfileSettings;
