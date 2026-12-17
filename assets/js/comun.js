/* Utilidades compartidas: scroll suave, datos e imágenes */
(function () {
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hayGsap = typeof window.gsap !== 'undefined';
  if (hayGsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  let lenis = null;
  if (!reducido && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    if (hayGsap) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  // anclas internas con scroll suave
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const destino = id.length > 1 && document.querySelector(id);
    if (!destino) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(destino, { offset: 0 });
    else destino.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth' });
    destino.setAttribute('tabindex', '-1');
    destino.focus({ preventScroll: true });
  });

  // cuando una imagen termina de cargar cambia la altura de la página: recalcular secciones fijas
  let tRef = null;
  function refrescar() {
    if (!hayGsap || !window.ScrollTrigger) return;
    clearTimeout(tRef);
    tRef = setTimeout(() => ScrollTrigger.refresh(), 150);
  }

  let cache = null;
  async function productos() {
    if (!cache) {
      const r = await fetch('/products.json');
      cache = (await r.json()).productos;
    }
    return cache;
  }

  // <img> con versión chica y grande en webp
  function img(base, alt, opts = {}) {
    const el = document.createElement('img');
    el.src = `/${base}-sm.webp`;
    el.srcset = `/${base}-sm.webp 800w, /${base}.webp 1600w`;
    el.sizes = opts.sizes || '(max-width: 700px) 90vw, 50vw';
    el.alt = alt || '';
    el.decoding = 'async';
    if (!opts.eager) el.loading = 'lazy';
    el.addEventListener('load', refrescar, { once: true });
    return el;
  }

  // opts.manual: no se reproduce solo al verse (lo controla quien lo usa, ej. el rollo)
  function video(base, nota, opts = {}) {
    const v = document.createElement('video');
    v.src = `/${base}.mp4`;
    v.poster = `/${base}.jpg`;
    v.muted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'none';
    v.setAttribute('aria-label', nota || '');
    // solo se reproduce cuando está a la vista
    if (opts.manual) return v;
    const io = new IntersectionObserver(([en]) => {
      if (reducido) return;
      if (en.isIntersecting) v.play().catch(() => {}); else v.pause();
    }, { threshold: 0.25 });
    io.observe(v);
    return v;
  }

  // texto con [FALTA]/[CONFIRMAR...] resaltado
  function conFaltantes(txt) {
    const frag = document.createDocumentFragment();
    String(txt).split(/(\[[^\]]+\])/).forEach((parte) => {
      if (!parte) return;
      if (/^\[.*\]$/.test(parte)) {
        const s = document.createElement('span'); s.className = 'falta'; s.textContent = parte; frag.appendChild(s);
      } else frag.appendChild(document.createTextNode(parte));
    });
    return frag;
  }

  // anima el dibujo de un trazo SVG
  function dibujar(path, opts = {}) {
    if (!hayGsap || reducido) return;
    const L = path.getTotalLength();
    gsap.set(path, { strokeDasharray: L, strokeDashoffset: L });
    return gsap.to(path, Object.assign({ strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, opts));
  }

  window.IM = { reducido, lenis, productos, img, video, conFaltantes, dibujar, hayGsap };
})();
