// =====================================================
// 1. CONFIGURACIÓN DE SUPABASE
// =====================================================

const SUPABASE_URL = 'https://omaklvjndanwfdxsalkm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9tYWtsdmpuZGFud2ZkeHNhbGttIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY0OTk2OTYsImV4cCI6MjEwMjA3NTY5Nn0.QFWJRs4DLOTQVrzl3JadzGnKXXDXlLMGa37iQxaGFw0';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// URLs de las imágenes del perfil (cámbialas por las tuyas)
const PROFILE_AVATAR_URL = 'https://neateaart.github.io/profile.png';
const PROFILE_BANNER_URL = 'https://neateaart.github.io/BannerNea.jpg';

const feed = document.getElementById('posts-feed');
const loginScreen = document.getElementById('login-screen');
const emailInput = document.getElementById('email-input');
const loginBtn = document.getElementById('login-btn');
const loginMsg = document.getElementById('login-msg');
const blogWrapper = document.getElementById('blog-wrapper');
const bienvenidaNombre = document.getElementById('bienvenida-nombre');

// =====================================================
// 2. FORMATEAR FECHA
// =====================================================

function formatearFecha(iso) {
    const fecha = new Date(iso);
    return fecha.toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
}

// =====================================================
// 3. ESCAPAR HTML
// =====================================================

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// =====================================================
// 4. CARGAR POSTS + LIKES + CONTEO DE COMENTARIOS
// =====================================================

async function cargarPosts() {
    const emailActual = localStorage.getItem('nea_email') || '';

    // Traer posts
    const { data: posts, error: errorPosts } = await supabaseClient
        .from('NeaBlog')
        .select('id, titulo, imagen, texto, created_at')
        .order('id', { ascending: true });

    if (errorPosts) {
        console.error('Error loading posts:', errorPosts);
        feed.innerHTML = '<p class="post-empty">Error loading posts.</p>';
        return;
    }

    if (!posts || posts.length === 0) {
        feed.innerHTML = '<p class="post-empty">No posts yet.</p>';
        return;
    }

    // Traer todos los likes de una vez
    const { data: likes, error: errorLikes } = await supabaseClient
        .from('likes')
        .select('post_id, email');

    if (errorLikes) {
        console.error('Error loading likes:', errorLikes);
    }

    // Traer todos los comentarios (solo post_id para contar rápido)
    const { data: comentariosRaw, error: errorComentarios } = await supabaseClient
        .from('comentarios')
        .select('post_id');

    if (errorComentarios) {
        console.error('Error loading comments count:', errorComentarios);
    }

    // Agrupar likes por post y marcar los del usuario actual
    const likesPorPost = {};
    const misLikes = new Set();
    (likes || []).forEach(l => {
        likesPorPost[l.post_id] = (likesPorPost[l.post_id] || 0) + 1;
        if (l.email === emailActual) {
            misLikes.add(l.post_id);
        }
    });

    // Agrupar conteo de comentarios por post
    const comentariosPorPost = {};
    (comentariosRaw || []).forEach(c => {
        comentariosPorPost[c.post_id] = (comentariosPorPost[c.post_id] || 0) + 1;
    });

    // Pintar posts
    feed.innerHTML = posts.map(post => {
        const totalLikes = likesPorPost[post.id] || 0;
        const yaDiLike = misLikes.has(post.id);
        const totalComentarios = comentariosPorPost[post.id] || 0;

        return `
            <article class="post-card">
                <img class="post-image" src="${post.imagen}" alt="${escapeHtml(post.titulo)}" loading="lazy">
                <div class="post-body">
                    <h2 class="post-title">${escapeHtml(post.titulo)}</h2>
                    <p class="post-text">${escapeHtml(post.texto)}</p>
                </div>
                <div class="post-meta">
                    <span class="post-id">Post ${post.id}</span>
                    <span class="post-date">${formatearFecha(post.created_at)}</span>
                </div>

                <div class="post-actions">
                    <button class="like-btn ${yaDiLike ? 'liked' : ''}" data-post-id="${post.id}">
                        <svg class="like-svg" viewBox="0 0 24 24" width="20" height="20">
                            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                        </svg>
                        <span class="like-count">${totalLikes}</span>
                    </button>

                    <button class="comments-toggle-btn" data-post-id="${post.id}">
                        <svg class="comment-svg" viewBox="0 0 24 24" width="20" height="20">
                            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
                        </svg>
                        <span class="comments-count">${totalComentarios}</span> Comments
                    </button>
                </div>

                <div class="comments-section" id="comments-${post.id}" style="display:none;">
                    <div class="comments-list" id="comments-list-${post.id}">
                        <p class="comments-loading">Loading comments...</p>
                    </div>

                    <div class="comment-form">
                        <textarea
                            class="comment-input"
                            id="comment-input-${post.id}"
                            placeholder="Write a comment..."
                            maxlength="250"
                            rows="2"
                        ></textarea>
                        <div class="comment-form-footer">
                            <span class="comment-counter" id="comment-counter-${post.id}">0/250</span>
                            <button class="comment-submit-btn" data-post-id="${post.id}">Post comment</button>
                        </div>
                    </div>
                </div>
            </article>
        `;
    }).join('');

    // Asignar eventos a los botones de like
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleLike(btn));
    });

    // Asignar eventos a los botones de comentarios (abrir/cerrar)
    document.querySelectorAll('.comments-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleComentarios(btn));
    });

    // Asignar eventos a los textareas (contador)
    document.querySelectorAll('.comment-input').forEach(textarea => {
        textarea.addEventListener('input', () => actualizarContador(textarea));
    });

    // Asignar eventos a los botones de publicar
    document.querySelectorAll('.comment-submit-btn').forEach(btn => {
        btn.addEventListener('click', () => publicarComentario(btn));
    });
}

// =====================================================
// 4b. TOGGLE LIKE (dar / quitar)
// =====================================================

async function toggleLike(btn) {
    const postId = btn.dataset.postId;
    const email = localStorage.getItem('nea_email');
    const yaDiLike = btn.classList.contains('liked');

    btn.disabled = true;

    if (yaDiLike) {
        const { error } = await supabaseClient
            .from('likes')
            .delete()
            .eq('post_id', postId)
            .eq('email', email);

        if (error) {
            console.error('Error removing like:', error);
            btn.disabled = false;
            return;
        }

        btn.classList.remove('liked');
        btn.querySelector('.like-count').textContent = Number(btn.querySelector('.like-count').textContent) - 1;
    } else {
        const { error } = await supabaseClient
            .from('likes')
            .insert({ post_id: postId, email: email });

        if (error && error.code !== '23505') {
            console.error('Error adding like:', error);
            btn.disabled = false;
            return;
        }

        btn.classList.add('liked');
        btn.querySelector('.like-count').textContent = Number(btn.querySelector('.like-count').textContent) + 1;
    }

    btn.disabled = false;
}

// =====================================================
// 4c. TOGGLE COMENTARIOS (abrir / cerrar)
// =====================================================

async function toggleComentarios(btn) {
    const postId = btn.dataset.postId;
    const section = document.getElementById(`comments-${postId}`);

    if (!section) return;

    const estaAbierto = section.style.display !== 'none';

    if (estaAbierto) {
        section.style.display = 'none';
        btn.classList.remove('active');
        return;
    }

    section.style.display = 'block';
    btn.classList.add('active');

    await cargarComentariosDePost(postId);
}

// =====================================================
// 4d. CARGAR COMENTARIOS DE UN POST
// =====================================================

async function cargarComentariosDePost(postId) {
    const lista = document.getElementById(`comments-list-${postId}`);
    const emailActual = localStorage.getItem('nea_email') || '';

    if (!lista) return;

    lista.innerHTML = '<p class="comments-loading">Loading comments...</p>';

    const { data: comentarios, error } = await supabaseClient
        .from('comentarios')
        .select('id, email, nombre, texto, created_at')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error loading comments:', error);
        lista.innerHTML = '<p class="comments-loading">Error loading comments.</p>';
        return;
    }

    if (!comentarios || comentarios.length === 0) {
        lista.innerHTML = '<p class="comments-empty">No comments yet. Be the first!</p>';
        return;
    }

    lista.innerHTML = comentarios.map(c => {
        const esMio = c.email === emailActual;
        return `
            <div class="comment-item" data-comment-id="${c.id}">
                <div class="comment-header">
                    <strong class="comment-name">${escapeHtml(c.nombre)}</strong>
                    <span class="comment-date">${formatearFecha(c.created_at)}</span>
                    ${esMio ? `<button class="comment-delete-btn" data-comment-id="${c.id}">Delete</button>` : ''}
                </div>
                <p class="comment-text">${escapeHtml(c.texto)}</p>
            </div>
        `;
    }).join('');

    // Asignar eventos a los botones de borrar
    lista.querySelectorAll('.comment-delete-btn').forEach(btn => {
        btn.addEventListener('click', () => borrarComentario(btn));
    });
}

// =====================================================
// 4e. PUBLICAR COMENTARIO
// =====================================================

async function publicarComentario(btn) {
    const postId = btn.dataset.postId;
    const input = document.getElementById(`comment-input-${postId}`);
    const texto = input.value.trim();
    const email = localStorage.getItem('nea_email');
    const nombre = localStorage.getItem('nea_nombre') || email;

    if (!texto) return;
    if (texto.length > 250) {
        alert('Maximum 250 characters.');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Posting...';

    const { error } = await supabaseClient
        .from('comentarios')
        .insert({ post_id: postId, email, nombre, texto });

    btn.disabled = false;
    btn.textContent = 'Post comment';

    if (error) {
        console.error('Error posting comment:', error);
        alert('Could not post comment. Try again.');
        return;
    }

    // Limpiar input y contador
    input.value = '';
    actualizarContador(input);

    // Recargar la lista de comentarios de ese post
    await cargarComentariosDePost(postId);

    // Actualizar el contador del botón "Comentarios (N)"
    const toggleBtn = document.querySelector(`.comments-toggle-btn[data-post-id="${postId}"]`);
    if (toggleBtn) {
        const countSpan = toggleBtn.querySelector('.comments-count');
        countSpan.textContent = Number(countSpan.textContent) + 1;
    }
}

// =====================================================
// 4f. BORRAR COMENTARIO
// =====================================================

async function borrarComentario(btn) {
    const commentId = btn.dataset.commentId;
    const email = localStorage.getItem('nea_email');

    if (!confirm('Delete this comment?')) return;

    btn.disabled = true;

    const { error } = await supabaseClient
        .from('comentarios')
        .delete()
        .eq('id', commentId)
        .eq('email', email);

    if (error) {
        console.error('Error deleting comment:', error);
        btn.disabled = false;
        return;
    }

    // Encontrar el post_id del comentario borrado para recargar la lista
    const commentItem = btn.closest('.comment-item');
    const lista = commentItem.closest('.comments-list');
    const listaId = lista.id; // "comments-list-<postId>"
    const postId = listaId.replace('comments-list-', '');

    // Recargar la lista y actualizar contador
    await cargarComentariosDePost(postId);

    const toggleBtn = document.querySelector(`.comments-toggle-btn[data-post-id="${postId}"]`);
    if (toggleBtn) {
        const countSpan = toggleBtn.querySelector('.comments-count');
        countSpan.textContent = Math.max(0, Number(countSpan.textContent) - 1);
    }
}

// =====================================================
// 4g. ACTUALIZAR CONTADOR DE CARACTERES
// =====================================================

function actualizarContador(textarea) {
    const postId = textarea.id.replace('comment-input-', '');
    const counter = document.getElementById(`comment-counter-${postId}`);
    if (!counter) return;

    const len = textarea.value.length;
    counter.textContent = `${len}/250`;
    counter.style.color = len >= 250 ? '#e53935' : '#888';
}

// =====================================================
// 4h. CARGAR PERFIL (imágenes + contadores)
// =====================================================

async function cargarPerfil() {
    document.getElementById('profile-avatar').src = PROFILE_AVATAR_URL;
    document.getElementById('profile-banner-img').src = PROFILE_BANNER_URL;

    const { count: totalPosts } = await supabaseClient
        .from('NeaBlog')
        .select('*', { count: 'exact', head: true });

    const { count: totalFans } = await supabaseClient
        .from('correos_autorizados')
        .select('*', { count: 'exact', head: true });

    document.getElementById('stat-posts').textContent = totalPosts ?? 0;
    document.getElementById('stat-fans').textContent = totalFans ?? 0;
}

// =====================================================
// 5. VERIFICAR CORREO
// =====================================================

async function verificarCorreo(email) {
    const { data, error } = await supabaseClient
        .from('correos_autorizados')
        .select('email, nombre')
        .eq('email', email)
        .maybeSingle();

    if (error) {
        console.error('Error verifying email:', error);
        return null;
    }
    return data;
}

// =====================================================
// 6. FLUJO DE LOGIN
// =====================================================

async function intentarEntrar() {
    const email = emailInput.value.trim().toLowerCase();

    if (!email) {
        loginMsg.textContent = 'Please enter your email.';
        loginMsg.style.color = 'red';
        return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = 'Verifying...';
    loginMsg.textContent = '';

    const autorizado = await verificarCorreo(email);

    loginBtn.disabled = false;
    loginBtn.textContent = 'Enter';

    if (!autorizado) {
        loginMsg.textContent = 'That email is not authorized.';
        loginMsg.style.color = 'red';
        return;
    }

    localStorage.setItem('nea_email', email);
    localStorage.setItem('nea_nombre', autorizado.nombre || email);

    mostrarBlog();
}

// =====================================================
// 7. MOSTRAR BLOG
// =====================================================

function mostrarBlog() {
    loginScreen.style.display = 'none';
    blogWrapper.style.display = 'flex';

    const nombreGuardado = localStorage.getItem('nea_nombre');
    if (nombreGuardado) {
        bienvenidaNombre.textContent = nombreGuardado;
    }

    cargarPerfil();
    cargarPosts();
}

// =====================================================
// 8. EVENTOS E INICIALIZACIÓN
// =====================================================

loginBtn.addEventListener('click', intentarEntrar);

emailInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') intentarEntrar();
});

const emailGuardado = localStorage.getItem('nea_email');
if (emailGuardado) {
    mostrarBlog();
}