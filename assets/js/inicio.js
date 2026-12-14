/* Página principal: hero, tira curva de proyectos, lista y contacto */
(async function () {
  const { reducido, lenis, productos, img, dibujar, hayGsap } = window.IM;
  const animar = hayGsap && !reducido;

  /* ---------- HERO ---------- */
  if (animar) {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.hero h1 .linea > span', { yPercent: 110, duration: 1.4, stagger: 0.12 })
      .add(dibujar(document.querySelector('.hero .trazo path'), { duration: 1.4 }), '-=0.9')
      .from('.hero .rol', { opacity: 0, y: 14, duration: 1 }, '-=1')
      .from('.topbar, .hero .bajar', { opacity: 0, duration: 1 }, '-=0.8');
    // el nombre se aleja un poco al bajar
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

  /* ---------- TIRA ---------- */
  const tira = document.getElementById('tira');
  const pista = document.getElementById('pista');
  const nombreEl = document.getElementById('actual-nombre');
  const metaEl = document.getElementById('actual-meta');
  const contEl = document.getElementById('contador');

  const tarjetas = lista.map((p, i) => {
    const a = document.createElement('a');
    a.className = 'tarjeta';
    a.href = `/proyectos/${p.slug}`;
    a.setAttribute('aria-label', `${p.nombre}, ${p.categoria}, ${p.anio}`);
    a.appendChild(img(p.portada, '', { sizes: '(max-width: 700px) 65vw, 30vw', eager: i < 4 }));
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

  // hover: las demás se apagan
  tira.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest('.tarjeta')) tira.classList.add('hay-hover'); });
  tira.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.tarjeta')) tira.classList.remove('hay-hover'); });

  if (!animar) {
    // versión sin movimiento: fila horizontal con scroll nativo
    tira.style.cssText = 'overflow-x:auto;display:flex;gap:1rem;padding:0 var(--pad);align-items:center;perspective:none';
    pista.style.cssText = 'position:static;display:flex;gap:1rem;height:auto';
    tarjetas.forEach((t) => { t.style.cssText = 'position:relative;margin:0;flex:0 0 min(60vw,320px)'; });
    tira.addEventListener('scroll', () => {
      const i = Math.round(tira.scrollLeft / (tarjetas[0].offsetWidth + 16));
      marcar(Math.max(0, Math.min(lista.length - 1, i)));
    });
    return;
  }

  let W, H, w, paso, max, o = 0, objetivo = 0, prev = 0, vel = 0;
  const entrada = { v: 0 };
  let inicio = 0;
  function medir() {
    W = tira.clientWidth; H = tira.clientHeight;
    const movil = W < 700;
    w = Math.round(Math.min(movil ? W * 0.62 : W * 0.215, H * 0.6, 400));
    paso = w * (movil ? 1.08 : 1.055);
    const pad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad')) || 24;
    const margen = movil ? 20 : Math.max(24, W * 0.03);
    // arranca llenando desde la izquierda y termina con la última tarjeta a la derecha
    inicio = margen + w / 2 - W / 2;
    const total = paso * (lista.length - 1) + w;
    max = Math.max(paso, total - (W - margen * 2));
    tarjetas.forEach((t) => t.style.setProperty('--w', w + 'px'));
  }
  medir();

  // el scroll vertical mueve la tira (sección fija mientras tanto)
  const largoPin = () => max * 1.4;
  const st = ScrollTrigger.create({
    trigger: '.tira-wrap',
    start: 'top top',
    end: () => '+=' + largoPin(),
    pin: true,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    onUpdate: (s) => { objetivo = s.progress * max; },
  });
  ScrollTrigger.addEventListener('refreshInit', medir);

  function render() {
    o += (objetivo - o) * 0.12;
    vel += ((o - prev) - vel) * 0.25;
    prev = o;
    const c = W / 2;
    let mejor = 0, mejorD = Infinity;
    for (let i = 0; i < tarjetas.length; i++) {
      const centro = c + inicio + i * paso - o;   // centro de la tarjeta en pantalla
      const n = (centro - c) / (W / 2);           // -1 izquierda · 0 centro · 1 borde derecho
      const der = Math.max(0, n);
      const z = der * der * 380 + Math.max(-1.5, Math.min(0, n)) * 30;
      const ry = n < 0 ? Math.min(1.5, -n) * 5 : -Math.min(1.6, n) * 20;
      const alto = 1 + der * 0.14;                // a la derecha se ve más alta
      const v = Math.min(1, Math.abs(vel) / 40);  // velocidad normalizada
      const estira = 1 + v * (0.08 + der * 0.25); // y alargada mientras entra
      const blur = v * (2 + der * 10);
      const e = Math.max(0, Math.min(1, entrada.v * 1.6 - i * 0.1)); // entrada escalonada
      const dy = (1 - e) * H * 0.35;
      tarjetas[i].style.opacity = e.toFixed(3);
      tarjetas[i].style.transform =
        `translate3d(${centro - w / 2}px,${dy}px,${z}px) rotateY(${ry}deg) scale(${estira}, ${alto})`;
      tarjetas[i].style.filter = blur > 0.3 && !tira.classList.contains('hay-hover') ? `blur(${blur.toFixed(1)}px)` : '';
      tarjetas[i].style.zIndex = String(100 - Math.round(Math.abs(n) * 10));
      const d = Math.abs(n);
      if (d < mejorD) { mejorD = d; mejor = i; }
    }
    marcar(Math.round(Math.max(0, Math.min(1, o / max)) * (lista.length - 1)));
  }
  gsap.ticker.add(render);

  // arrastrar (mouse y dedo): convierte el arrastre en scroll de la página
  let arrastre = null;
  tira.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    arrastre = { x: e.clientX, y: e.clientY, scroll: window.scrollY, movio: false, id: e.pointerId, horizontal: null };
  });
  window.addEventListener('pointermove', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
    if (arrastre.horizontal === null && Math.hypot(dx, dy) > 6) {
      arrastre.horizontal = Math.abs(dx) > Math.abs(dy) || e.pointerType === 'mouse';
      if (arrastre.horizontal) { arrastre.movio = true; tira.classList.add('arrastrando'); try { tira.setPointerCapture(e.pointerId); } catch (_) {} }
    }
    if (!arrastre.horizontal) return;
    const k = largoPin() / max;
    const y = Math.max(st.start, Math.min(st.end, arrastre.scroll - dx * k * 1.2));
    if (lenis) lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
  });
  const soltar = () => { if (!arrastre) return; tira.classList.remove('arrastrando'); setTimeout(() => { arrastre = null; }, 0); };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  tira.addEventListener('click', (e) => { if (arrastre && arrastre.movio) { e.preventDefault(); e.stopPropagation(); } }, true);

  // teclado: al enfocar una tarjeta, la tira la trae al centro
  tarjetas.forEach((t, i) => t.addEventListener('focus', () => {
    const y = st.start + Math.max(0, Math.min(1, (inicio + i * paso) / max)) * (st.end - st.start);
    if (lenis) lenis.scrollTo(y); else window.scrollTo(0, y);
  }));

  // entrada de la tira (se integra al bucle de render para no pisar sus transformaciones)
  ScrollTrigger.create({ trigger: '.proyectos', start: 'top 80%', once: true,
    onEnter: () => gsap.to(entrada, { v: 1, duration: 1.6, ease: 'expo.out' }) });

  /* ---------- SOBRE MÍ y CONTACTO ---------- */
  ScrollTrigger.create({ trigger: '.contacto', start: 'top 40px', end: 'bottom top',
    toggleClass: { targets: '.topbar', className: 'oscuro' } });
  gsap.from('.lamina-foto', { rotate: -8, y: 60, opacity: 0, duration: 1.3, ease: 'expo.out',
    scrollTrigger: { trigger: '.sobre', start: 'top 70%' } });
  gsap.from('.sobre h2, .sobre .destacada, .sobre .texto p, .sobre dl', { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: 'power3.out',
    scrollTrigger: { trigger: '.sobre', start: 'top 65%' } });
  const pc = document.querySelector('.contacto .trazo path');
  ScrollTrigger.create({ trigger: '.contacto', start: 'top 60%', once: true, onEnter: () => dibujar(pc) });
  gsap.set(pc, { strokeDasharray: pc.getTotalLength(), strokeDashoffset: pc.getTotalLength() });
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
