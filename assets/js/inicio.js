/* Página principal: hero, datos de proyectos, lista, sobre mí y contacto.
   El carrusel 3D vive en carrusel.js (módulo con Three.js). */
(async function () {
  const { reducido, productos, img, dibujar, hayGsap } = window.IM;
  const animar = hayGsap && !reducido;

  /* ---------- HERO ---------- */
  if (animar) {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.hero h1 .linea > span', { yPercent: 110, duration: 1.4, stagger: 0.12 })
      .add(dibujar(document.querySelector('.hero .trazo path'), { duration: 1.4 }), '-=0.9')
      .from('.hero .rol', { opacity: 0, y: 14, duration: 1 }, '-=1')
      .from('.topbar, .hero .bajar', { opacity: 0, duration: 1 }, '-=0.8');
    gsap.to('.hero h1', { yPercent: -18, opacity: 0.25, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ---------- DATOS ---------- */
  const lista = await productos();
  const fmt = (i) => String(i + 1).padStart(2, '0');

  // lista simple
  const ol = document.getElementById('lista');
  lista.forEach((p, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="/proyectos/${p.slug}"><span class="num">${fmt(i)}</span><span class="nom"></span><span class="cat"></span><span class="an"></span></a>`;
    li.querySelector('.nom').textContent = p.nombre;
    li.querySelector('.cat').textContent = p.categoria;
    li.querySelector('.an').textContent = p.anio;
    ol.appendChild(li);
  });
  if (animar) {
    gsap.from('#lista li', { opacity: 0, y: 24, duration: 0.9, stagger: 0.07, ease: 'power3.out',
      scrollTrigger: { trigger: '#lista', start: 'top 85%' } });
  }

  /* ---------- TIRA: piezas compartidas con carrusel.js ---------- */
  const tira = document.getElementById('tira');
  const pista = document.getElementById('pista');
  const nombreEl = document.getElementById('actual-nombre');
  const metaEl = document.getElementById('actual-meta');
  const contEl = document.getElementById('contador');

  // un link por proyecto: en 3D quedan ocultos (para teclado y lectores de pantalla)
  const tarjetas = lista.map((p, i) => {
    const a = document.createElement('a');
    a.className = 'tarjeta';
    a.href = `/proyectos/${p.slug}`;
    a.setAttribute('aria-label', `${p.nombre}, ${p.categoria}, ${p.anio}`);
    a.appendChild(img(p.portada, '', { sizes: '(max-width: 700px) 65vw, 30vw', eager: i < 3 }));
    a.draggable = false;
    pista.appendChild(a);
    return a;
  });

  let actual = -1;
  function marcar(i) {
    if (i === actual) return;
    actual = i;
    nombreEl.textContent = lista[i].nombre;
    metaEl.textContent = `${lista[i].categoria}, ${lista[i].anio}`;
    contEl.textContent = `${fmt(i)} / ${fmt(lista.length - 1)}`;
  }
  marcar(0);

  // versión sin movimiento (reduced motion o sin WebGL): fila con scroll horizontal nativo
  function plana() {
    tira.classList.add('plana');
    tira.addEventListener('scroll', () => {
      const i = Math.round(tira.scrollLeft / (tarjetas[0].offsetWidth + 16));
      marcar(Math.max(0, Math.min(lista.length - 1, i)));
    });
  }

  window.IM.tira = { lista, tarjetas, marcar, plana, tira, animar };
  document.dispatchEvent(new CustomEvent('im:tira'));
  if (!animar) plana();

  /* ---------- SOBRE MÍ y CONTACTO ---------- */
  if (!animar) return;
  ScrollTrigger.create({ trigger: '.contacto', start: 'top 40px', end: 'bottom top',
    toggleClass: { targets: '.topbar', className: 'oscuro' } });
  gsap.from('.lamina-foto', { rotate: -8, y: 60, opacity: 0, duration: 1.3, ease: 'expo.out',
    scrollTrigger: { trigger: '.sobre', start: 'top 70%' } });
  gsap.from('.sobre h2, .sobre .destacada, .sobre .texto p, .sobre dl', { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: 'power3.out',
    scrollTrigger: { trigger: '.sobre', start: 'top 65%' } });
  const pc = document.querySelector('.contacto .trazo path');
  gsap.set(pc, { strokeDasharray: pc.getTotalLength(), strokeDashoffset: pc.getTotalLength() });
  ScrollTrigger.create({ trigger: '.contacto', start: 'top 60%', once: true, onEnter: () => dibujar(pc) });
})();

/* ---------- FORMULARIO (abre el mail con el mensaje armado) ---------- */
(function () {
  const f = document.getElementById('form');
  if (!f) return;
  const err = document.getElementById('form-error');
  f.addEventListener('input', () => { err.textContent = ''; });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(f);
    const nombre = (d.get('nombre') || '').trim();
    const email = (d.get('email') || '').trim();
    const msj = (d.get('mensaje') || '').trim();
    if (!nombre || !email || !msj) { err.textContent = 'Completá tu nombre, tu mail y el mensaje.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Revisá tu mail: parece que le falta algo.'; return; }
    const asunto = encodeURIComponent(`Proyecto — ${nombre}`);
    const cuerpo = encodeURIComponent(`${msj}\n\n${nombre}\n${email}`);
    window.location.href = `mailto:ignaciamordentti@gmail.com?subject=${asunto}&body=${cuerpo}`;
  });
})();
