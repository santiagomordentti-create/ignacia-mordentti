/* La mesa de trabajo: la hoja larga está armada en CSS con las fotos (assets/img/mesa/tramos).
   Acá van los bocetos reales de Ignacia dibujados sobre la hoja, y la zona fijada
   de Proyectos se alinea con la hoja lisa del resto de la página. */
(() => {
  // x, y en % de la sección; w = ancho
  const BOCETOS = [
    { zona: '.hero',     pieza: 'boceto-bruma',  x: 24, y: 64, w: 'clamp(150px, 14vw, 230px)', rot: -4 },
    { zona: '.hero',     pieza: 'boceto-domus',  x: 78, y: 26, w: 'clamp(150px, 14vw, 220px)', rot: 5 },
    { zona: '.sobre',    pieza: 'boceto-doggy',  x: 70, y: 76, w: 'clamp(160px, 15vw, 240px)', rot: -7 },
    { zona: '.contacto', pieza: 'boceto-terere', x: 74, y: 8,  w: 'clamp(200px, 20vw, 320px)', rot: -2 },
  ];
  const base = 'assets/img/mesa/';
  BOCETOS.forEach(p => {
    const zona = document.querySelector(p.zona);
    if (!zona) return;
    let capa = zona.querySelector(':scope > .utiles');
    if (!capa) { capa = document.createElement('div'); capa.className = 'utiles'; capa.setAttribute('aria-hidden', 'true'); zona.querySelector(':scope > .tramo')?.after(capa) || zona.prepend(capa); }
    const el = document.createElement('span');
    el.className = 'util util-' + p.pieza + (p.movil ? ' en-movil' : '');
    el.style.cssText = `left:${p.x}%;top:${p.y}%;--w:${p.w};--wm:${p.movil || p.w};--rot:${p.rot}deg`;
    el.innerHTML = `<img src="${base + p.pieza}.png" alt="" loading="lazy" decoding="async">`;
    capa.appendChild(el);
  });

  // la hoja lisa de la zona fijada empata con la del resto de la página
  const wrap = document.querySelector('.tira-wrap');
  const alinear = () => {
    if (!wrap) return;
    const ref = wrap.parentElement.classList.contains('pin-spacer') ? wrap.parentElement : wrap;
    wrap.style.backgroundPositionY = -Math.round(ref.getBoundingClientRect().top + scrollY) + 'px';
  };
  alinear();
  addEventListener('load', alinear);
  if (window.ScrollTrigger) ScrollTrigger.addEventListener('refresh', alinear);
})();
