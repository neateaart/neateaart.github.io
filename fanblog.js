// =====================================================
// 1. CONFIGURACIÓN DE SUPABASE
// =====================================================

const SUPABASE_URL = 'https://omaklvjndanwfdxsalkm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9tYWtsdmpuZGFud2ZkeHNhbGttIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY0OTk2OTYsImV4cCI6MjEwMjA3NTY5Nn0.QFWJRs4DLOTQVrzl3JadzGnKXXDXlLMGa37iQxaGFw0';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// URLs de las imágenes del perfil (cámbialas por las tuyas)
const PROFILE_AVATAR_URL = 'https://TU-URL-AQUI/avatar.jpg';
const PROFILE_BANNER_URL = 'https://TU-URL-AQUI/banner.jpg';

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
    return fecha.toLocaleDateString('es-ES', {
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
// 4. CARGAR POSTS
// =====================================================

async function cargarPosts() {
    const { data, error } = await supabaseClient
        .from('NeaBlog')
        .select('id, titulo, imagen, texto, created_at')
        .order('id', { ascending: true });

    if (error) {
        console.error('Error cargando posts:', error);
        feed.innerHTML = '<p class="post-empty">Error al cargar los posts.</p>';
        return;
    }

    if (!data || data.length === 0) {
        feed.innerHTML = '<p class="post-empty">Aún no hay posts.</p>';
        return;
    }

    feed.innerHTML = data.map(post => `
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
        </article>
    `).join('');
}

// =====================================================
// 4b. CARGAR PERFIL (imágenes + contadores)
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
        console.error('Error verificando correo:', error);
        return null;
    }
    return data; // null si no existe, {email, nombre} si existe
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

    // Pintar nombre en el recuadro de bienvenida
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

// Permitir Enter en el input
emailInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') intentarEntrar();
});

// Si ya validó antes (localStorage), entra directo
const emailGuardado = localStorage.getItem('nea_email');
if (emailGuardado) {
    mostrarBlog();
}