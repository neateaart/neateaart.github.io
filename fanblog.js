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
// 4. CARGAR POSTS + LIKES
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

    // Agrupar likes por post y marcar los del usuario actual
    const likesPorPost = {};
    const misLikes = new Set();
    (likes || []).forEach(l => {
        likesPorPost[l.post_id] = (likesPorPost[l.post_id] || 0) + 1;
        if (l.email === emailActual) {
            misLikes.add(l.post_id);
        }
    });

    // Pintar posts
    feed.innerHTML = posts.map(post => {
        const total = likesPorPost[post.id] || 0;
        const yaDiLike = misLikes.has(post.id);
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
                <button class="like-btn ${yaDiLike ? 'liked' : ''}" data-post-id="${post.id}">
                    <svg class="like-svg" viewBox="0 0 24 24" width="20" height="20">
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                    </svg>
                    <span class="like-count">${total}</span>
                </button>
            </article>
        `;
    }).join('');

    // Asignar eventos a los botones de like
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleLike(btn));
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
        // Quitar like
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
        // Dar like
        const { error } = await supabaseClient
            .from('likes')
            .insert({ post_id: postId, email: email });

        // 23505 = unique violation (ya existía el like, lo tratamos como éxito)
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
// 4c. CARGAR PERFIL (imágenes + contadores)
// =====================================================

async function cargarPerfil() {
    document.getElementById('profile-avatar').src = PROFILE_AVATAR_URL;
    document.getElementById('profile-banner-img').src = PROFILE_BANNER_URL;

    // Contar posts
    const { count: totalPosts } = await supabaseClient
        .from('NeaBlog')
        .select('*', { count: 'exact', head: true });

    // Contar fans (correos autorizados)
    const { count: totalFans } = await supabaseClient
        .from('correos_autorizados')
        .select('*', { count: 'exact', head: true });

    document.getElementById('stat-posts').textContent = totalPosts ?? 0;
    document.getElementById('stat-fans').textContent = totalFans ?? 0;
}

// =====================================================
// 5. VERIFICAR CORREO (trae también el nombre)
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

    // ✅ Autorizado: guardamos email y nombre
    localStorage.setItem('nea_email', email);
    localStorage.setItem('nea_nombre', autorizado.nombre || email);

    mostrarBlog();
}

// =====================================================
// 7. MOSTRAR BLOG + BIENVENIDA + PERFIL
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