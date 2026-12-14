/* Carrusel de proyectos en WebGL.
   Las fotos corren sobre una tira horizontal: planas a la izquierda y en el centro, y hacia
   el borde derecho se abren en curva (arriba sube, abajo baja) cada vez más rápido. La forma
   se calcula por vértice en el shader según la posición X en pantalla, así que los bordes de
   cada foto son curvos. Al salir por la izquierda la foto se estira como un elástico.
   Gira solo (loop infinito) y el usuario lo toma con scroll, rueda o arrastre, con inercia.

   Para probar la forma en vivo: agregá ?ajustes a la dirección (ej. /?ajustes). */
import * as THREE from 'three';

/* ================= FORMA DEL RECORRIDO (editable) =================
   inicio     punto de la pantalla (0 = izquierda, 1 = derecha) donde empieza la curva
   intensidad cuánto crece la altura en el borde derecho (1 = el doble de alta)
   exponente  qué tan de golpe crece: 1 = recta, 2.5 = curva que se acelera
   abre       cuánto se ensanchan / corren a la derecha las fotos al curvarse
   empuje     cuánto se acercan a la cámara (sensación de cilindro)
   zonaSalida ancho de la zona izquierda donde la foto se estira al salir (0–1 de la pantalla)
   elastico   cuánto se estira al salir
   alto       alto de las fotos en la zona plana (fracción del alto de la tira)
   separacion luz entre fotos (fracción del ancho de una foto)
   velocidad  autoplay, en fotos por segundo                                         */
const FORMA_ESCRITORIO = {
  inicio: 0.38, intensidad: 1.05, exponente: 2.4, abre: 0.2, empuje: 0.06,
  zonaSalida: 0.2, elastico: 1.1, alto: 0.38, separacion: 0.05, velocidad: 0.1,
};
const FORMA_CELULAR = {
  inicio: 0.42, intensidad: 0.85, exponente: 2.4, abre: 0.16, empuje: 0.05,
  zonaSalida: 0.22, elastico: 0.9, alto: 0.23, separacion: 0.06, velocidad: 0.2,
};

function arrancar() {
  const T = window.IM && window.IM.tira;
  if (!T) return document.addEventListener('im:tira', arrancar, { once: true });
  if (!T.animar) return; // reduced motion o sin GSAP: queda la fila plana
  try { montar(T); } catch (e) { console.warn('Carrusel 3D no disponible:', e); T.plana(); }
}
arrancar();

function montar({ lista, tarjetas, marcar, tira }) {
  const movil = window.matchMedia('(max-width: 700px)').matches;
  const F = Object.assign({}, movil ? FORMA_CELULAR : FORMA_ESCRITORIO);
  const n = lista.length;
  const MAX = n * 8;                          // mallas creadas; se usan las que hagan falta
  const segX = movil ? 32 : 56;               // segmentos a lo ancho: bordes curvos de verdad
  const D = 10;                               // distancia de la tira a la cámara
  const FOV = 40;

  /* ---------- three ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: !movil, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, movil ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'tira-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  tira.classList.add('webgl');
  tira.appendChild(canvas);

  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  cam.position.set(0, 0, 0);
  cam.lookAt(0, 0, -1);

  const geo = new THREE.PlaneGeometry(1, 1, segX, 1);

  // Uniforms compartidos por todas las fotos (la forma) + propios de cada una
  const U = {
    uHalfW: { value: 1 }, uD: { value: D }, uW: { value: 1 }, uH: { value: 1 },
    uInicio: { value: F.inicio }, uInt: { value: F.intensidad }, uExp: { value: F.exponente },
    uAbre: { value: F.abre }, uEmpuje: { value: F.empuje },
    uZona: { value: F.zonaSalida }, uElast: { value: F.elastico },
    uVel: { value: 0 }, uEstira: { value: 1 },
  };

  const vert = /* glsl */`
    uniform float uX;       // centro de la foto (x en el plano de la tira)
    uniform float uW, uH, uHalfW, uD;
    uniform float uInicio, uInt, uExp, uAbre, uEmpuje, uZona, uElast, uVel;
    varying vec2 vUv;
    varying float vNdc;
    varying float vSale;
    void main() {
      vUv = uv;
      float v = min(abs(uVel), 3.0);
      float x = uX + position.x * uW;
      float xs = (x / uHalfW + 1.0) * 0.5;                 // 0 izquierda · 1 derecha de la pantalla
      // curva hacia la derecha: plana hasta "inicio", después crece cada vez más rápido
      float t = clamp((xs - uInicio) / (1.0 - uInicio), 0.0, 1.6);
      float k = pow(t, uExp) * (1.0 + v * 0.12);
      float escalaY = 1.0 + uInt * k;
      float xo = x + uAbre * k * uHalfW;                   // se abre hacia la derecha (más ancha)
      float z = -uD + min(uEmpuje * k, 0.6) * uD;          // y se acerca un poco a la cámara
      // salida por la izquierda: se estira como un elástico
      float s = clamp((uZona - xs) / uZona, 0.0, 2.5);
      float e = uElast * (1.0 + v * 0.35);
      xo -= e * s * s * uW * 0.6;
      float y = position.y * uH * escalaY;
      gl_Position = projectionMatrix * viewMatrix * vec4(xo, y, z, 1.0);
      vNdc = gl_Position.x / gl_Position.w;
      vSale = clamp(s, 0.0, 1.0);
    }`;
  const frag = /* glsl */`
    uniform sampler2D uTex;
    uniform vec2 uCover;    // escala para que la foto cubra la tarjeta (como object-fit: cover)
    uniform float uVel;
    uniform float uDim;     // 0 normal · 1 apagada (otra foto tiene el hover)
    uniform float uAlpha;
    uniform float uEstira;  // 0 sin deformación
    varying vec2 vUv;
    varying float vNdc;
    varying float vSale;
    void main() {
      float e = smoothstep(0.35, 1.05, vNdc);              // sólo hacia el borde derecho
      float v = clamp(abs(uVel) * 0.35, 0.0, 1.0);
      float s = uEstira * (e * e * 0.35 + v * (0.15 + e * 0.3) + vSale * 0.3);
      vec2 uv = (vUv - 0.5) * uCover;
      uv.x *= 1.0 - s;
      uv += 0.5;
      float corr = uEstira * (sign(uVel) * (v * 0.03 + e * v * 0.05) + vSale * 0.02);
      vec4 c = texture2D(uTex, uv) * 0.4
             + texture2D(uTex, uv + vec2(corr, 0.0)) * 0.3
             + texture2D(uTex, uv + vec2(corr * 2.0, 0.0)) * 0.2
             + texture2D(uTex, uv + vec2(corr * 3.0, 0.0)) * 0.1;
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(c.rgb, vec3(l) * vec3(0.66, 0.6, 0.53), uDim * 0.85);
      gl_FragColor = vec4(c.rgb, uAlpha);
      #include <colorspace_fragment>
    }`;

  const cargador = new THREE.TextureLoader();
  const mats = [], mallas = [];
  const texturas = lista.map((p, k) => {
    const t = cargador.load(`/${p.portada}${movil ? '-sm' : ''}.webp`, (tx) => {
      const ar = tx.image.width / tx.image.height, car = 0.8;
      mats.forEach((m) => { if (m.userData.proy === k) m.uniforms.uCover.value.set(Math.min(1, car / ar), Math.min(1, ar / car)); });
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  });
  for (let i = 0; i < MAX; i++) {
    const proy = i % n;
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true,
      uniforms: Object.assign({}, U, {
        uX: { value: 0 }, uTex: { value: texturas[proy] }, uCover: { value: new THREE.Vector2(1, 1) },
        uDim: { value: 0 }, uAlpha: { value: 0 },
      }),
    });
    m.userData.proy = proy;
    const malla = new THREE.Mesh(geo, m);
    malla.frustumCulled = false; // la forma real la arma el shader
    escena.add(malla);
    mats.push(m); mallas.push(malla);
  }

  /* ---------- tamaño y largo del loop ---------- */
  let W = 1, H = 1, halfW = 1, halfH = 1, w = 1, h = 1, paso = 1, N = n, L = 1;
  function medir() {
    W = tira.clientWidth; H = tira.clientHeight;
    renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    halfH = D * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    halfW = halfH * cam.aspect;
    h = F.alto * 2 * halfH;      // alto de la foto en la zona plana (fracción del alto de la tira)
    w = h * 0.8;
    paso = w * (1 + F.separacion);
    // cuántas fotos hacen falta para cubrir la pantalla más el margen del loop (múltiplo de n)
    const necesarias = Math.ceil((2 * halfW + 4 * paso) / paso);
    N = Math.min(MAX, Math.max(n * 2, Math.ceil(necesarias / n) * n));
    L = N * paso;
    U.uHalfW.value = halfW; U.uW.value = w; U.uH.value = h;
    mallas.forEach((m, i) => { m.userData.activa = i < N; });
  }
  medir();
  new ResizeObserver(medir).observe(tira);

  /* ---------- la misma deformación que el shader, para saber qué foto se toca ---------- */
  const tmp = new THREE.Vector3();
  function deformar(x, yLocal, v) {
    v = Math.min(Math.abs(v), 3);
    const xs = (x / halfW + 1) * 0.5;
    const t = Math.max(0, Math.min(1.6, (xs - F.inicio) / (1 - F.inicio)));
    const k = Math.pow(t, F.exponente) * (1 + v * 0.12);
    let xo = x + F.abre * k * halfW;
    const z = -D + Math.min(F.empuje * k, 0.6) * D;
    const s = Math.max(0, Math.min(2.5, (F.zonaSalida - xs) / F.zonaSalida));
    xo -= F.elastico * (1 + v * 0.35) * s * s * w * 0.6;
    return tmp.set(xo, yLocal * h * (1 + F.intensidad * k), z).project(cam);
  }
  function tocar(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const px = ((cx - r.left) / r.width) * 2 - 1, py = -((cy - r.top) / r.height) * 2 + 1;
    const v = U.uVel.value;
    for (let i = 0; i < N; i++) {
      if (!mallas[i].visible) continue;
      const x0 = mats[i].uniforms.uX.value;
      const izq = deformar(x0 - w / 2, 0, v).x, der = deformar(x0 + w / 2, 0, v).x;
      if (px < izq || px > der) continue;
      // buscar la x local bajo el puntero (la deformación es monótona) y mirar el alto ahí
      let a = -0.5, b = 0.5;
      for (let it = 0; it < 12; it++) { const m = (a + b) / 2; if (deformar(x0 + m * w, 0, v).x < px) a = m; else b = m; }
      const xl = x0 + ((a + b) / 2) * w;
      const arriba = deformar(xl, 0.5, v).y, abajo = deformar(xl, -0.5, v).y;
      if (py <= arriba && py >= abajo) return i;
    }
    return -1;
  }

  /* ---------- movimiento ---------- */
  const st = { pos: 0, vel: F.velocidad, velVista: 0, hover: -1, arrastre: null, entrada: 0, tween: null };

  // mientras la sección está fija, el scroll vertical mueve el carrusel
  const pin = ScrollTrigger.create({
    trigger: '.tira-wrap', start: 'top top', end: () => '+=' + Math.round(window.innerHeight * 1.2),
    pin: true, anticipatePin: 1, invalidateOnRefresh: true,
  });
  let ultimoScroll = window.scrollY;

  tira.addEventListener('wheel', (e) => {             // trackpad horizontal
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); empujar(e.deltaX / (W * 0.22)); }
  }, { passive: false });

  function empujar(delta) {                           // delta en fotos: mueve ya y deja inercia
    if (st.tween) { st.tween.kill(); st.tween = null; }
    st.pos += delta;
    st.vel = Math.max(-5, Math.min(5, st.vel + delta * 4));
  }

  let raton = null;
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    st.arrastre = { x: e.clientX, y: e.clientY, ultX: e.clientX, t: performance.now(), movio: false, horiz: null, id: e.pointerId, v: 0 };
  });
  window.addEventListener('pointermove', (e) => {
    const a = st.arrastre;
    if (a && e.pointerId === a.id) {
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (a.horiz === null && Math.hypot(dx, dy) > 6) {
        a.horiz = e.pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy);
        if (a.horiz) { a.movio = true; tira.classList.add('arrastrando'); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
      }
      if (a.horiz) {
        const ahora = performance.now(), dt = Math.max(8, ahora - a.t) / 1000;
        const pxPorFoto = (paso / (2 * halfW)) * W;   // el arrastre sigue al dedo en la zona plana
        const d = -(e.clientX - a.ultX) / pxPorFoto;
        st.pos += d;
        a.v = a.v * 0.6 + (d / dt) * 0.4;
        a.ultX = e.clientX; a.t = ahora;
        if (st.tween) { st.tween.kill(); st.tween = null; }
      }
      return;
    }
    if (e.pointerType === 'mouse') raton = { x: e.clientX, y: e.clientY };
  });
  const soltar = (e) => {
    const a = st.arrastre;
    if (!a || (e && e.pointerId !== a.id)) return;
    if (a.movio) st.vel = Math.max(-5, Math.min(5, a.v)); // inercia al soltar
    tira.classList.remove('arrastrando');
    setTimeout(() => { st.arrastre = null; }, 0);
  };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  canvas.addEventListener('pointerleave', () => { st.hover = -1; raton = null; });

  canvas.addEventListener('click', (e) => {           // clic: abre el proyecto
    if (st.arrastre && st.arrastre.movio) return;
    const i = tocar(e.clientX, e.clientY);
    if (i >= 0) window.location.href = `/proyectos/${lista[i % n].slug}`;
  });

  // teclado: al enfocar un link oculto, el carrusel trae ese proyecto al centro
  tarjetas.forEach((tj, k) => tj.addEventListener('focus', () => {
    const base = Math.round(st.pos);
    let destino = base + (((k - base) % n) + n) % n;
    if (destino - st.pos > n / 2) destino -= n;
    st.vel = 0;
    st.tween = gsap.to(st, { pos: destino, duration: 1.1, ease: 'power3.inOut', onComplete: () => { st.tween = null; } });
  }));

  ScrollTrigger.create({ trigger: '.proyectos', start: 'top 80%', once: true,
    onEnter: () => gsap.to(st, { entrada: 1, duration: 1.8, ease: 'expo.out' }) });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(tira);

  let prevPos = st.pos;
  gsap.ticker.add((tiempo, dtMs) => {
    const dt = Math.min(0.05, dtMs / 1000);

    const y = window.scrollY, dy = y - ultimoScroll; ultimoScroll = y;
    if (dy !== 0 && pin.isActive && !st.arrastre) empujar(dy / (H * 0.9));

    // velocidad: vuelve de a poco al autoplay; con hover, más lento
    const objetivo = st.hover >= 0 ? F.velocidad * 0.25 : F.velocidad;
    if (!st.arrastre && !st.tween) {
      st.vel += (objetivo - st.vel) * (1 - Math.exp(-dt * 1.6));
      st.pos += st.vel * dt;
    }
    const velReal = (st.pos - prevPos) / Math.max(dt, 1e-4);
    prevPos = st.pos;
    st.velVista += (velReal - st.velVista) * (1 - Math.exp(-dt * 8));
    U.uVel.value = st.velVista - F.velocidad; // el autoplay solo no deforma

    if (!visible) return;

    // ubicar cada foto en la tira (loop infinito: al salir por la izquierda vuelve por la derecha)
    const xMin = -halfW - 2.5 * paso;
    for (let i = 0; i < MAX; i++) {
      const malla = mallas[i];
      if (!malla.userData.activa) { malla.visible = false; continue; }
      let x = (i - st.pos) * paso;
      x = xMin + (((x - xMin) % L) + L) % L;
      const m = mats[i].uniforms;
      m.uX.value = x;
      malla.visible = x < halfW + paso;  // lo que ya pasó el borde derecho (abierto) no se dibuja
      const orden = Math.abs(x) / paso;
      m.uAlpha.value = Math.max(0, Math.min(1, st.entrada * 2.2 - orden * 0.12));
    }
    if (raton && !st.arrastre) st.hover = tocar(raton.x, raton.y);
    for (let i = 0; i < N; i++) {
      const otra = st.hover >= 0 && st.hover !== i ? 1 : 0;
      mats[i].uniforms.uDim.value += (otra - mats[i].uniforms.uDim.value) * (1 - Math.exp(-dt * 8));
    }
    canvas.style.cursor = st.arrastre && st.arrastre.movio ? 'grabbing' : st.hover >= 0 ? 'pointer' : 'grab';

    // contador y texto: la foto del centro de la pantalla
    let mejor = 0, dMin = Infinity;
    for (let i = 0; i < N; i++) { const d = Math.abs(mats[i].uniforms.uX.value); if (d < dMin) { dMin = d; mejor = i; } }
    marcar(mejor % n);

    renderer.render(escena, cam);
  });

  /* ---------- panel de ajustes (?ajustes en la dirección) ---------- */
  if (/[?&]ajustes\b/.test(location.search)) panelAjustes(F, U, medir);
}

function panelAjustes(F, U, medir) {
  const campos = [
    ['inicio', 0, 0.9, 0.01, 'uInicio'], ['intensidad', 0, 4, 0.05, 'uInt'], ['exponente', 1, 5, 0.1, 'uExp'],
    ['abre', 0, 1.5, 0.01, 'uAbre'], ['empuje', 0, 0.6, 0.01, 'uEmpuje'], ['zonaSalida', 0.05, 0.6, 0.01, 'uZona'],
    ['elastico', 0, 3, 0.05, 'uElast'], ['alto', 0.2, 0.9, 0.01, null], ['separacion', 0, 0.3, 0.01, null],
    ['velocidad', 0, 0.6, 0.01, null],
  ];
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:300;background:rgba(47,39,33,.92);color:#F3ECDF;padding:12px 14px;border-radius:10px;font:12px/1.4 Inter,system-ui,sans-serif;width:250px;max-height:80vh;overflow:auto';
  p.innerHTML = '<b style="font-weight:500">Forma del carrusel</b>';
  campos.forEach(([k, min, max, step, u]) => {
    const l = document.createElement('label');
    l.style.cssText = 'display:grid;grid-template-columns:1fr auto;gap:2px 8px;margin-top:8px';
    const out = document.createElement('span'); out.textContent = F[k];
    const r = document.createElement('input');
    Object.assign(r, { type: 'range', min, max, step, value: F[k] });
    r.style.gridColumn = '1 / 3';
    r.addEventListener('input', () => {
      F[k] = parseFloat(r.value); out.textContent = F[k];
      if (u) U[u].value = F[k]; else medir();
    });
    l.append(document.createTextNode(k), out, r);
    p.append(l);
  });
  const b = document.createElement('button');
  b.textContent = 'Copiar valores';
  b.style.cssText = 'margin-top:10px;width:100%;padding:6px;border-radius:6px;border:0;background:#B4623E;color:#F3ECDF;cursor:pointer';
  b.addEventListener('click', () => {
    navigator.clipboard.writeText(JSON.stringify(F, null, 2)).then(() => { b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar valores'; }, 1500); });
  });
  p.append(b);
  document.body.append(p);
}
