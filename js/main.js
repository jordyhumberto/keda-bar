document.documentElement.classList.add('js');

// Menú en pantallas pequeñas
const boton = document.querySelector('.menu-boton');
const menu = document.querySelector('.menu');

function abrirMenu(abierto) {
    menu.classList.toggle('abierto', abierto);
    boton.setAttribute('aria-expanded', String(abierto));
}

boton.addEventListener('click', () => abrirMenu(!menu.classList.contains('abierto')));
menu.addEventListener('click', e => { if (e.target.closest('a')) abrirMenu(false); });
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('abierto')) {
        abrirMenu(false);
        boton.focus();
    }
});

// Marca en el menú la sección que se está viendo
const enlaces = [...menu.querySelectorAll('a')];
const observador = new IntersectionObserver(entradas => {
    entradas.filter(e => e.isIntersecting).forEach(({ target }) => {
        enlaces.forEach(a => {
            if (a.hash === `#${target.id}`) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
        });
    });
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main section[id]').forEach(s => observador.observe(s));

// Carrusel
const fotos = [...document.querySelectorAll('.carrusel img')];
const botonPausa = document.querySelector('[data-accion="pausa"]');
let actual = 0;
let temporizador = null;

function mostrar(indice) {
    actual = (indice + fotos.length) % fotos.length;
    fotos.forEach((foto, i) => {
        foto.classList.toggle('activa', i === actual);
        foto.setAttribute('aria-hidden', String(i !== actual));
    });
}

function reproducir(activo) {
    clearInterval(temporizador);
    temporizador = activo ? setInterval(() => mostrar(actual + 1), 6000) : null;
    botonPausa.textContent = activo ? '❚❚' : '▶';
    botonPausa.setAttribute('aria-label', activo ? 'Pausar el carrusel' : 'Reanudar el carrusel');
}

document.querySelector('.carrusel__controles').addEventListener('click', e => {
    const accion = e.target.dataset.accion;
    if (accion === 'pausa') return reproducir(!temporizador);
    if (!accion) return;
    mostrar(actual + (accion === 'siguiente' ? 1 : -1));
    reproducir(Boolean(temporizador));
});

mostrar(0);
reproducir(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);

document.getElementById('anio').textContent = new Date().getFullYear();
