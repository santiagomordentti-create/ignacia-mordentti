/* La mesa de trabajo: herramientas apoyadas sobre la madera, a lo largo de la portada.
   Cada pieza se ubica relativa a su zona (x, y en % de la zona; w = ancho).
   Versión dibujada: assets/img/mesa/<pieza>.svg
   Versión foto:     assets/img/mesa/foto/<pieza>.png  → se ve con ?mesa=foto
   Si falta la foto de una pieza, se usa el dibujo. */
(() => {
  const PIEZAS = [
    // la hoja, pegada a la mesa por las esquinas de arriba
    { zona: '.hero', pieza: 'cinta-tira', x: 1.5,  y: -1.5, w: 'clamp(90px, 9vw, 140px)', rot: -38, vel: 0, encima: true, movil: '80px' },
    { zona: '.hero', pieza: 'cinta-tira', x: 98.5, y: -1.5, w: 'clamp(90px, 9vw, 140px)', rot: 38,  vel: 0, encima: true, movil: '80px' },
    { zona: '.hero', pieza: 'lapiz',      x: 101.5, y: 30,  w: 'clamp(14px, 1.5vw, 22px)', rot: 16, vel: .4 },
    // zona Proyectos: la base de corte y las herramientas de corte
    { zona: '.tira-wrap', pieza: 'lapiz',  x: -3.4, y: 16, w: 'clamp(14px, 1.5vw, 22px)', rot: 6,   vel: .5 },
    { zona: '.tira-wrap', pieza: 'cinta',  x: 92,   y: 2,  w: 'clamp(84px, 11vw, 170px)', rot: 0,   vel: -.4, movil: '72px' },
    { zona: '.tira-wrap', pieza: 'tijera', x: 101.5, y: 52, w: 'clamp(56px, 5.6vw, 92px)', rot: -24, vel: .6 },
    { zona: '.tira-wrap', pieza: 'cuter',  x: -2.8, y: 64, w: 'clamp(20px, 2.3vw, 36px)', rot: 14,  vel: -.5 },
    // zona Sobre mí
    { zona: '.sobre', pieza: 'cafe',     x: 12,  y: 86,  w: 'clamp(120px, 13vw, 190px)', rot: 0,  vel: 0, debajo: true },
    { zona: '.sobre', pieza: 'escuadra', x: 94,  y: 2,   w: 'clamp(120px, 14vw, 220px)', rot: 14, vel: -.6 },
    { zona: '.sobre', pieza: 'lapicera', x: -4,  y: 26,  w: 'clamp(14px, 1.5vw, 22px)',  rot: -14, vel: .5 },
    { zona: '.sobre', pieza: 'goma',     x: -5,  y: 78,  w: 'clamp(80px, 8vw, 120px)',   rot: 68, vel: -.3 },
    { zona: '.sobre', pieza: 'muestras', x: 97,  y: 70,  w: 'clamp(110px, 11vw, 170px)', rot: 18, vel: .4 },
    // zona Contacto: la cartulina negra
    { zona: '.contacto', pieza: 'cinta-tira', x: 2,  y: -1.2, w: 'clamp(100px, 10vw, 150px)', rot: -32, vel: 0, encima: true, movil: '90px' },
    { zona: '.contacto', pieza: 'hilo',       x: -6, y: 70,   w: 'clamp(110px, 12vw, 180px)', rot: 0,   vel: .4 },
    { zona: '.contacto', pieza: 'lapiz',      x: 101, y: 34,  w: 'clamp(14px, 1.5vw, 22px)',  rot: -10, vel: -.4 },
  ];
  // bocetos reales de Ignacia, como si estuvieran dibujados en la hoja
  const BOCETOS = [
    { zona: '.hero',     pieza: 'boceto-bruma',  x: 12, y: 16, w: 'clamp(150px, 15vw, 240px)', rot: -4 },
    { zona: '.hero',     pieza: 'boceto-domus',  x: 87, y: 40, w: 'clamp(150px, 15vw, 230px)', rot: 5,  op: .38 },
    { zona: '.sobre',    pieza: 'boceto-doggy',  x: 66, y: 74, w: 'clamp(160px, 16vw, 250px)', rot: -7 },
    { zona: '.contacto', pieza: 'boceto-terere', x: 30, y: -9, w: 'clamp(240px, 26vw, 400px)', rot: -2 },
  ];
  // la luz de la ventana, que vuelve a caer sobre la hoja más abajo
  const LUCES = [
    { zona: '.sobre',    img: 'luz-v', x: 0, y: -15, w: 60, flip: true },
    { zona: '.contacto', img: 'luz-h', x: 35, y: -35, w: 75 },
  ];

  const foto = new URLSearchParams(location.search).get('mesa') === 'foto';
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movil = matchMedia('(max-width: 700px)');
  const base = 'assets/img/mesa/';
  const creadas = [];

  BOCETOS.forEach(b => { b.boceto = true; b.vel = 0; });
  PIEZAS.concat(BOCETOS).forEach(p => {
    const zona = document.querySelector(p.zona);
    if (!zona) return;
    let capa = zona.querySelector(':scope > .utiles');
    if (!capa) { capa = document.createElement('div'); capa.className = 'utiles'; capa.setAttribute('aria-hidden', 'true'); zona.prepend(capa); }
    const el = document.createElement('span');
    el.className = 'util util-' + p.pieza + (p.boceto ? ' dibujo' : '') + (p.debajo ? ' debajo' : '') + (p.encima ? ' encima' : '') + (p.movil ? ' en-movil' : '');
    el.style.cssText = `left:${p.x}%;top:${p.y}%;--w:${p.w};--wm:${p.movil || p.w};--rot:${p.rot}deg`;
    const img = new Image();
    img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
    img.src = p.boceto ? base + p.pieza + '.png' : foto ? base + 'foto/' + p.pieza + '.png' : base + p.pieza + '.svg';
    if (foto && !p.boceto) { el.classList.add('es-foto'); img.onerror = () => { img.onerror = null; el.classList.remove('es-foto'); img.src = base + p.pieza + '.svg'; }; }
    el.appendChild(img);
    capa.appendChild(el);
    creadas.push({ el, p, zona });
  });
  LUCES.forEach(l => {
    const zona = document.querySelector(l.zona);
    if (!zona) return;
    const el = document.createElement('div');
    el.className = 'luz'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `left:${l.x}%;top:${l.y}%;width:${l.w}%` + (l.flip ? ';transform:scaleX(-1)' : '');
    el.innerHTML = `<img src="${base + l.img}.webp" alt="" loading="lazy" decoding="async">`;
    zona.appendChild(el);
  });
  if (foto) document.documentElement.classList.add('mesa-foto');


  if (quieto || !window.gsap || !window.ScrollTrigger) return;
  // al scrollear, cada herramienta se corre un poco a su ritmo: parece apoyada, no pintada
  creadas.forEach(({ el, p, zona }) => {
    if (!p.vel) return;
    gsap.fromTo(el, { y: () => p.vel * 60, rotate: 0 }, {
      y: () => -p.vel * 60, rotate: p.vel * 4, ease: 'none',
      scrollTrigger: { trigger: zona.closest('section') || zona, start: 'top bottom', end: 'bottom top', scrub: .8, invalidateOnRefresh: true }
    });
  });
})();
