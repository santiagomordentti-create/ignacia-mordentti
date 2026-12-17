/* La mesa de trabajo: herramientas apoyadas sobre la madera, a lo largo de la portada.
   Cada pieza se ubica relativa a su zona (x, y en % de la zona; w = ancho).
   Versión dibujada: assets/img/mesa/<pieza>.svg
   Versión foto:     assets/img/mesa/foto/<pieza>.png  → se ve con ?mesa=foto
   Si falta la foto de una pieza, se usa el dibujo. */
(() => {
  const PIEZAS = [
    // zona Proyectos: base de corte con herramientas de corte
    { zona: '.tira-wrap', pieza: 'lapiz',    x: 1.2,  y: 16, w: 'clamp(14px, 1.5vw, 22px)', rot: 6,   vel: .5 },
    { zona: '.tira-wrap', pieza: 'cinta',    x: 88,   y: 2,  w: 'clamp(84px, 11vw, 170px)', rot: 0,   vel: -.4, movil: '72px' },
    { zona: '.tira-wrap', pieza: 'tijera',   x: 92.5, y: 52, w: 'clamp(56px, 5.6vw, 92px)', rot: -24, vel: .6 },
    { zona: '.tira-wrap', pieza: 'cuter',    x: 1.6,  y: 64, w: 'clamp(20px, 2.3vw, 36px)', rot: 14,  vel: -.5 },
    // zona Sobre mí: la hoja con la foto
    { zona: '.sobre', pieza: 'cinta-tira', x: 44,  y: -2.5, w: 'clamp(110px, 11vw, 160px)', rot: -3, vel: 0, encima: true, movil: '100px' },
    { zona: '.sobre', pieza: 'cafe',       x: 74,  y: 84,   w: 'clamp(120px, 13vw, 190px)', rot: 0,  vel: 0, debajo: true },
    { zona: '.sobre', pieza: 'escuadra',   x: 90,  y: -6,   w: 'clamp(120px, 14vw, 220px)', rot: 14, vel: -.6 },
    { zona: '.sobre', pieza: 'lapicera',   x: -4,  y: 26,   w: 'clamp(14px, 1.5vw, 22px)',  rot: -14, vel: .5 },
    { zona: '.sobre', pieza: 'goma',       x: -5,  y: 78,   w: 'clamp(80px, 8vw, 120px)',   rot: 68, vel: -.3 },
    { zona: '.sobre', pieza: 'muestras',   x: 96,  y: 70,   w: 'clamp(110px, 11vw, 170px)', rot: 18, vel: .4 },
    // zona Contacto: la cartulina negra
    { zona: '.contacto', pieza: 'cinta-tira', x: 2,  y: -1.2, w: 'clamp(100px, 10vw, 150px)', rot: -32, vel: 0, encima: true, movil: '90px' },
    { zona: '.contacto', pieza: 'sobre',      x: 78, y: -9,   w: 'clamp(150px, 19vw, 290px)', rot: 9,   vel: -.5, movil: '120px' },
    { zona: '.contacto', pieza: 'hilo',       x: -6, y: 70,   w: 'clamp(110px, 12vw, 180px)', rot: 0,   vel: .4 },
    { zona: '.contacto', pieza: 'lapiz',      x: 100.5, y: 34,   w: 'clamp(14px, 1.5vw, 22px)',  rot: -10, vel: -.4 },
  ];

  const foto = new URLSearchParams(location.search).get('mesa') === 'foto';
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movil = matchMedia('(max-width: 700px)');
  const base = 'assets/img/mesa/';
  const creadas = [];

  PIEZAS.forEach(p => {
    const zona = document.querySelector(p.zona);
    if (!zona) return;
    let capa = zona.querySelector(':scope > .utiles');
    if (!capa) { capa = document.createElement('div'); capa.className = 'utiles'; capa.setAttribute('aria-hidden', 'true'); zona.prepend(capa); }
    const el = document.createElement('span');
    el.className = 'util util-' + p.pieza + (p.debajo ? ' debajo' : '') + (p.encima ? ' encima' : '') + (p.movil ? ' en-movil' : '');
    el.style.cssText = `left:${p.x}%;top:${p.y}%;--w:${p.w};--wm:${p.movil || p.w};--rot:${p.rot}deg`;
    const img = new Image();
    img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
    img.src = foto ? base + 'foto/' + p.pieza + '.png' : base + p.pieza + '.svg';
    if (foto) { el.classList.add('es-foto'); img.onerror = () => { img.onerror = null; el.classList.remove('es-foto'); img.src = base + p.pieza + '.svg'; }; }
    el.appendChild(img);
    capa.appendChild(el);
    creadas.push({ el, p, zona });
  });
  if (foto) document.documentElement.classList.add('mesa-foto');

  // la madera de la zona fijada (proyectos) empata con la del resto de la mesa
  const wrap = document.querySelector('.tira-wrap');
  const alinear = () => {
    if (!wrap) return;
    const ref = wrap.parentElement.classList.contains('pin-spacer') ? wrap.parentElement : wrap;
    wrap.style.backgroundPositionY = -Math.round(ref.getBoundingClientRect().top + scrollY) + 'px';
  };
  alinear();

  if (quieto || !window.gsap || !window.ScrollTrigger) return;
  ScrollTrigger.addEventListener('refresh', alinear);
  // al scrollear, cada herramienta se corre un poco a su ritmo: parece apoyada, no pintada
  creadas.forEach(({ el, p, zona }) => {
    if (!p.vel) return;
    gsap.fromTo(el, { y: () => p.vel * 60, rotate: 0 }, {
      y: () => -p.vel * 60, rotate: p.vel * 4, ease: 'none',
      scrollTrigger: { trigger: zona.closest('section') || zona, start: 'top bottom', end: 'bottom top', scrub: .8, invalidateOnRefresh: true }
    });
  });
})();
