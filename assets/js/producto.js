/* Página de producto: para qué sirve → proceso → objeto final */
(async function () {
  const { reducido, productos, img, video, conFaltantes, dibujar, hayGsap, lenis } = window.IM;
  const animar = hayGsap && !reducido;
  const main = document.getElementById('p');

  const lista = await productos();
  const slug = (location.pathname.match(/\/proyectos\/([^/?#]+)/) || [])[1]
    || new URLSearchParams(location.search).get('p');
  const idx = Math.max(0, lista.findIndex((x) => x.slug === slug));
  const p = lista[idx];
  const sig = lista[(idx + 1) % lista.length];
  const fmt = (i) => String(i + 1).padStart(2, '0');

  // metadatos
  document.title = `${p.nombre} — Ignacia Mordentti`;
  document.querySelector('meta[name="description"]').content = `${p.nombre}: ${p.bajada}. ${p.uso}`.slice(0, 158);
  document.querySelector('meta[property="og:title"]').content = `${p.nombre} — Ignacia Mordentti`;
  document.querySelector('meta[property="og:image"]').content = `${location.origin}/${p.portada}.webp`;
  document.getElementById('p-contador').textContent = `${fmt(idx)} / ${fmt(lista.length - 1)}`;

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const titulo = (n, t) => { const d = el('div', 'p-seccion-titulo'); d.append(el('span', 'n', n), el('h2', null, t)); return d; };

  /* ---------- 1 · PARA QUÉ EXISTE ---------- */
  const intro = el('section', 'p-intro');
  intro.setAttribute('aria-labelledby', 'p-nombre');
  const iz = el('div');
  const h1 = el('h1', null, p.nombre); h1.id = 'p-nombre'; iz.append(h1);
  iz.append(el('p', 'bajada', p.bajada), el('p', 'uso', p.uso), el('p', 'quien', p.paraQuien));
  const meta = el('div', 'meta');
  const borradorMeta = /[?&]borrador\b/.test(location.search);
  [p.categoria, p.anio, p.tipo, p.materia]
    .map((m) => (borradorMeta ? String(m || '') : String(m || '').replace(/\s*\[[^\]]*\]\s*/g, ' ').trim()))
    .filter(Boolean)
    .forEach((m) => meta.append(el('span', null, m)));
  iz.append(meta);
  const fig = el('figure', 'imagen'); fig.style.margin = '0';
  fig.append(img(p.cabecera, `${p.nombre}: ${p.bajada}`, { eager: true, sizes: '(max-width: 800px) 100vw, 45vw' }));
  intro.append(iz, fig);
  main.append(intro);

  /* ---------- 2 · EL PROCESO ---------- */
  const proc = el('section', 'p-proceso');
  proc.setAttribute('aria-label', 'El proceso');
  proc.append(titulo('02', 'El proceso'));

  if (p.bocetos.length) {
    const esc = el('div', 'boceto-escena');
    const b = el('figure', 'boceto'); b.style.margin = '0';
    b.append(img(p.bocetos[0].src, p.bocetos[0].nota, { sizes: '(max-width: 800px) 90vw, 55vw' }));
    // máscara: un trazo de lápiz va "dibujando" el boceto al scrollear
    if (animar) {
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'mascara'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
      const mid = 'm-' + p.slug;
      let d = 'M -5 4';
      for (let y = 4; y <= 104; y += 9) d += ` L 105 ${y + 4} L -5 ${y + 9}`;
      svg.innerHTML = `<defs><mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="white"/><path d="${d}" fill="none" stroke="black" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></mask></defs><rect width="100" height="100" fill="#FBF7EF" mask="url(#${mid})"/>`;
      b.append(svg);
    }
    const t = el('div', 'boceto-texto');
    t.append(el('p', 'eyebrow', 'Boceto'), el('p', 'nota', p.bocetos[0].nota));
    if (p.bocetos.length > 1) {
      const ex = el('div', 'extra');
      p.bocetos.slice(1).forEach((bb) => {
        const f = el('figure', 'boceto-mini'); f.style.margin = '0';
        f.append(img(bb.src, bb.nota, { sizes: '30vw' }), el('figcaption', null, bb.nota));
        ex.append(f);
      });
      t.append(ex);
    }
    esc.append(b, t);
    proc.append(esc);
  }

  // la mesa de trabajo: fotos que caen una sobre otra
  const mesa = el('div', 'mesa');
  const pin = el('div', 'mesa-pin');
  const fotos = el('div', 'mesa-fotos');
  const notas = el('div', 'mesa-notas');
  notas.append(el('h3', null, 'Del taller'));
  const ol = el('ol');
  const giros = [-4, 3, -2, 5, -3, 2];
  const polas = p.proceso.map((it, i) => {
    const f = el('figure', 'polaroid'); f.style.margin = '0';
    f.style.setProperty('--r', giros[i % giros.length] + 'deg');
    f.append(it.video ? video(it.video, it.nota) : img(it.src, it.nota, { sizes: '(max-width: 800px) 75vw, 32vw' }));
    f.append(el('figcaption', null, it.nota));
    fotos.append(f);
    ol.append(el('li', i === 0 ? 'activa' : '', it.nota));
    return f;
  });
  notas.append(ol);
  const dec = el('div', 'decisiones');
  p.decisiones.forEach((d) => dec.append(el('span', null, d)));
  notas.append(dec);
  pin.append(fotos, notas);
  mesa.append(pin);
  proc.append(mesa);
  main.append(proc);

  /* ---------- 3 · EL OBJETO ---------- */
  const obj = el('section', 'p-objeto');
  obj.setAttribute('aria-label', 'El objeto terminado');
  obj.append(titulo('03', 'El objeto'));
  const esc = el('div', 'escenario');
  const epin = el('div', 'escenario-pin');
  const vis = el('div', 'escenario-visual');
  const capas = [];
  if (!p.modelo) {
    // sin modelo 3D: el boceto se funde en el objeto y después pasan las vistas
    const fuentes = (p.bocetos[0] ? [{ src: p.bocetos[0].src, alt: p.bocetos[0].nota }] : [])
      .concat(p.final.map((s, i) => ({ src: s, alt: `${p.nombre}, vista ${i + 1}` })));
    fuentes.forEach((f, i) => {
      const c = el('div', 'capa');
      // mismo marco 4:5 para todas las vistas: la nueva tapa entera a la anterior
      const cuadro = el('div', 'cuadro' + (i === 0 && p.bocetos[0] ? ' de-boceto' : ''));
      cuadro.append(img(f.src, f.alt, { sizes: '(max-width: 800px) 90vw, 55vw' }));
      c.append(cuadro);
      if (i > 0) c.style.opacity = '0';
      vis.append(c); capas.push(c);
    });
  }
  const partes = el('div', 'partes');
  partes.append(el('p', 'eyebrow', 'Cómo está hecho'));
  const pol = el('ol');
  const lis = p.partes.map((x, i) => {
    const li = el('li', i === 0 ? 'activa' : '');
    const s = el('div'); s.append(el('b', null, x.nombre), el('span', null, x.detalle));
    li.append(el('span', 'n', fmt(i)), s);
    pol.append(li); return li;
  });
  partes.append(pol);
  epin.append(vis, partes);
  esc.append(epin);
  obj.append(esc);

  if (p.pasos) {
    const ps = el('div', 'pasos');
    ps.setAttribute('aria-label', 'Modo de uso');
    p.pasos.forEach((x) => ps.append(el('div', null, x)));
    obj.append(ps);
  }

  const gal = el('div', 'galeria-final');
  const enGaleria = p.final.slice();
  enGaleria.forEach((s, i) => { const f = el('figure'); f.append(img(s, `${p.nombre}, foto ${i + 1}`, { sizes: '(max-width: 700px) 100vw, 60vw' })); gal.append(f); });
  if (p.video) { const f = el('figure'); f.append(video(p.video.src, p.video.nota)); gal.append(f); }
  obj.append(gal);
  main.append(obj);

  /* ---------- FICHA ---------- */
  const fi = el('section', 'ficha');
  fi.setAttribute('aria-labelledby', 'p-ficha');
  const fh = el('h2', null, 'Ficha'); fh.id = 'p-ficha';
  const dl = el('dl');
  // los datos que faltan ([FALTA], [CONFIRMAR…]) solo se ven con ?borrador en la dirección
  const borrador = /[?&]borrador\b/.test(location.search);
  Object.entries(Object.assign({ Año: p.anio, Materia: p.materia }, p.ficha)).forEach(([k, v]) => {
    let valor = String(v);
    if (!borrador) {
      valor = valor.replace(/\s*\[[^\]]*\]\s*/g, ' ').trim();
      if (!valor) return; // el dato entero falta: no se muestra la fila
    }
    const dd = el('dd'); dd.append(conFaltantes(valor));
    dl.append(el('dt', null, k), dd);
  });
  fi.append(fh, dl);
  main.append(fi);

  /* ---------- SIGUIENTE ---------- */
  const a = el('a', 'siguiente'); a.href = `/proyectos/${sig.slug}`;
  const ai = el('div', 'img'); ai.append(img(sig.portada, '', { sizes: '100vw' }));
  const at = el('div', 'txt'); at.append(el('span', null, 'Siguiente proyecto →'), el('b', null, sig.nombre));
  a.append(ai, at);
  const vb = el('div', 'volver-barra');
  const va = el('a', null, '← Volver a proyectos'); va.href = '/#proyectos';
  const vt = el('a', null, 'Contacto'); vt.href = '/#contacto';
  vb.append(va, vt);
  main.append(a, vb);

  /* ================= MOVIMIENTO ================= */
  if (!animar) {
    // sin movimiento: todo apilado y visible
    fotos.style.cssText = 'height:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1.5rem';
    polas.forEach((f) => { f.style.cssText = 'position:relative;left:auto;top:auto;transform:none;width:auto'; });
    pin.style.height = 'auto';
    epin.style.height = 'auto';
    vis.style.cssText = 'height:auto;display:grid;gap:1rem';
    capas.forEach((c) => { c.style.cssText = 'position:relative;opacity:1'; });
    if (p.modelo) { vis.style.height = '60svh'; vis.style.position = 'relative'; import('/assets/js/modelo3d.js').then((m) => m.montar(vis, p.modelo, { estatico: true, etiqueta: `Modelo 3D de ${p.nombre}` })); }
    return;
  }

  // 1 · entrada
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from(h1, { yPercent: 40, opacity: 0, duration: 1.3 })
    .from(intro.querySelectorAll('.bajada, .uso, .quien, .meta'), { y: 20, opacity: 0, duration: 1, stagger: 0.07 }, '-=1')
    .fromTo(fig, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'expo.inOut' }, 0.1)
    .from(fig.querySelector('img'), { scale: 1.25, duration: 2 }, 0.1);

  // 2 · boceto que se dibuja
  const trazo = proc.querySelector('.mascara path');
  if (trazo) {
    const L = trazo.getTotalLength();
    gsap.set(trazo, { strokeDasharray: L, strokeDashoffset: L });
    gsap.to(trazo, { strokeDashoffset: 0, ease: 'none',
      scrollTrigger: { trigger: '.boceto', start: 'top 80%', end: 'bottom 45%', scrub: 0.6 } });
    gsap.from('.boceto-texto > *', { y: 24, opacity: 0, stagger: 0.1, duration: 1,
      scrollTrigger: { trigger: '.boceto-escena', start: 'top 60%' } });
  }

  // 2 · fotos del taller que caen sobre la mesa (sección fija)
  polas.forEach((f, i) => { if (i > 0) gsap.set(f, { yPercent: 140, opacity: 0, rotate: giros[i % giros.length] * 3 }); });
  const lisP = [...ol.children];
  const tlm = gsap.timeline({
    scrollTrigger: {
      trigger: pin, start: 'top top', end: () => '+=' + (polas.length * window.innerHeight * 0.7),
      pin: true, scrub: 0.8, anticipatePin: 1,
      onUpdate: (s) => {
        const k = Math.min(polas.length - 1, Math.floor(s.progress * polas.length));
        lisP.forEach((li, j) => li.classList.toggle('activa', j === k));
      },
    },
  });
  polas.forEach((f, i) => {
    if (i === 0) return;
    tlm.to(polas.slice(0, i), { scale: '-=0.04', filter: 'brightness(0.92)', duration: 0.6 }, i)
       .to(f, { yPercent: 0, opacity: 1, rotate: giros[i % giros.length], duration: 1, ease: 'power3.out' }, i);
  });
  tlm.to({}, { duration: 0.5 });
  gsap.from(dec.children, { opacity: 0, y: 10, stagger: 0.06, duration: 0.6, scrollTrigger: { trigger: pin, start: 'top 40%' } });

  // 3 · escenario fijo: el objeto se revela / rota mientras pasan las partes
  const pasosEsc = Math.max(capas.length, lis.length, 3);
  let modelo = null;
  ScrollTrigger.create({
    trigger: epin, start: 'top top', end: () => '+=' + (pasosEsc * window.innerHeight * 0.6),
    pin: true, anticipatePin: 1, scrub: true,
    onUpdate: (s) => {
      const k = Math.min(lis.length - 1, Math.floor(s.progress * lis.length));
      lis.forEach((li, j) => li.classList.toggle('activa', j === k));
      if (modelo) modelo.progreso(s.progress);
      if (capas.length) {
        const x = s.progress * (capas.length - 1);
        capas.forEach((c, j) => {
          const d = x - j;                      // <0 todavía no llega · 0 visible · >0 ya pasó
          // la capa nueva aparece encima de la anterior, que sigue entera hasta quedar tapada
          const op = d < -0.35 ? 0 : d < 0 ? (d + 0.35) / 0.35 : d < 1 ? 1 : 0; // fundido corto
          c.style.opacity = op.toFixed(3);
          c.style.zIndex = String(j);
          c.style.transform = `translateY(${(Math.max(0, -d) * 8).toFixed(2)}%) scale(${(1 - Math.min(1, Math.max(0, d)) * 0.05).toFixed(3)})`;
        });
      }
    },
  });
  if (p.modelo) {
    // el 3D se carga recién cuando el escenario se acerca
    const io = new IntersectionObserver(async ([en]) => {
      if (!en.isIntersecting) return; io.disconnect();
      const m = await import('/assets/js/modelo3d.js');
      modelo = await m.montar(vis, p.modelo, { etiqueta: `Modelo 3D de ${p.nombre}` });
    }, { rootMargin: '600px' });
    io.observe(vis);
  }

  gsap.utils.toArray('.galeria-final figure').forEach((f) => {
    gsap.fromTo(f, { clipPath: 'inset(12% 8% 12% 8%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
      scrollTrigger: { trigger: f, start: 'top 95%', end: 'top 45%', scrub: true } });
  });
  gsap.from('.ficha dt, .ficha dd', { opacity: 0, y: 12, stagger: 0.03, duration: 0.6, scrollTrigger: { trigger: '.ficha', start: 'top 75%' } });

  // las imágenes cargadas tarde cambian alturas: recalcular
  window.addEventListener('load', () => ScrollTrigger.refresh());
  if (lenis) lenis.scrollTo(0, { immediate: true });
})();
