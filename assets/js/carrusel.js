/* Carrusel de proyectos en WebGL: las fotos van sobre la cara interior de un cilindro
   con la cámara adentro. Gira solo (loop infinito) y el usuario lo toma con scroll,
   rueda o arrastre, con inercia. Un shader estira las fotos en los bordes y con la velocidad. */
import * as THREE from 'three';

function arrancar() {
  const T = window.IM && window.IM.tira;
  if (!T) return document.addEventListener('im:tira', arrancar, { once: true });
  if (!T.animar) return; // reduced motion o sin GSAP: queda la fila plana
  try { montar(T); } catch (e) { console.warn('Carrusel 3D no disponible:', e); T.plana(); }
}
arrancar();

function montar({ lista, tarjetas, marcar, plana, tira }) {
  const movil = window.matchMedia('(max-width: 700px)').matches;
  const n = lista.length;

  /* ---------- parámetros del cilindro ---------- */
  const R = 10;                                        // radio
  const copias = Math.max(2, Math.ceil((movil ? 24 : 20) / n)); // repetir el set para llenar la vuelta
  const N = n * copias;                                // tarjetas alrededor del cilindro
  const paso = (Math.PI * 2) / N;                      // ángulo por tarjeta
  const ancho = paso * 0.93;                           // ángulo que ocupa cada foto (deja una luz)
  const alto = R * ancho * 1.28;                       // proporción 4:5
  const segX = movil ? 24 : 48;                        // segmentos horizontales: la curva es real
  const camX = R * (movil ? 0.2 : 0.38);               // cámara corrida a la derecha: ese borde envuelve más
  const aCentro = Math.asin(camX / R);                 // ángulo del cilindro que queda en el centro de la pantalla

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
  const cam = new THREE.PerspectiveCamera(movil ? 52 : 41, 1, 0.1, 100);
  cam.position.set(camX, 0, 0);
  cam.lookAt(camX, 0, -R);

  const geo = new THREE.PlaneGeometry(1, 1, segX, 1);
  // recorrido: entra por la derecha curvándose sobre el cilindro y, del centro hacia la
  // izquierda, sigue en línea recta (tangente al cilindro, sin quiebre). Al salir se estira
  // como un elástico: cuanto más lejos del centro, más se alarga.
  const P0 = new THREE.Vector3(R * Math.sin(aCentro), 0, -R * Math.cos(aCentro)); // punto del centro
  const Tg = new THREE.Vector3(Math.cos(aCentro), 0, Math.sin(aCentro));          // tangente
  const ELASTICO = movil ? 0.9 : 1.15;
  const vert = /* glsl */`
    uniform float uS;       // posición del centro de la tarjeta (ángulo relativo al centro de la pantalla)
    uniform float uAncho;   // ángulo que ocupa
    uniform float uR;
    uniform float uAlto;
    uniform float uVel;     // velocidad (tarjetas/seg)
    uniform float uElast;   // cuánto se estira al salir
    varying vec2 vUv;
    varying float vNdc;
    varying float vSale;    // 0 en el centro · 1 saliendo por la izquierda
    void main() {
      vUv = uv;
      float s = uS + position.x * uAncho;
      float sale = smoothstep(0.0, 0.85, -s);
      // con velocidad la foto se alarga un poco en vertical hacia los bordes
      float borde = smoothstep(0.15, 1.0, abs(s));
      float y = position.y * uAlto * (1.0 + min(abs(uVel), 3.0) * 0.05 * borde + sale * 0.06);
      vec3 p;
      if (s >= 0.0) {
        float a = ${aCentro.toFixed(5)} + s;
        p = vec3(uR * sin(a), y, -uR * cos(a));
      } else {
        float e = uElast * (1.0 + min(abs(uVel), 3.0) * 0.35);
        float largo = uR * s * (1.0 + e * sale);
        p = vec3(${P0.x.toFixed(5)}, y, ${P0.z.toFixed(5)}) + vec3(${Tg.x.toFixed(5)}, 0.0, ${Tg.z.toFixed(5)}) * largo;
      }
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      vNdc = gl_Position.x / gl_Position.w;
      vSale = sale;
    }`;
  const frag = /* glsl */`
    uniform sampler2D uTex;
    uniform vec2 uCover;    // escala para que la foto cubra la tarjeta (como object-fit: cover)
    uniform float uVel;
    uniform float uDim;     // 0 normal · 1 apagada (otra foto tiene el hover)
    uniform float uAlpha;
    uniform float uEstira;  // 0 sin deformación (reduced motion)
    varying vec2 vUv;
    varying float vNdc;
    varying float vSale;
    void main() {
      // bordes de la pantalla = máximo estiramiento, centro = imagen limpia
      float e = smoothstep(0.15, 1.05, abs(vNdc));
      float v = clamp(abs(uVel) * 0.35, 0.0, 1.0);
      float s = uEstira * (e * e * 0.55 + v * (0.18 + e * 0.35) + vSale * 0.3);
      vec2 uv = (vUv - 0.5) * uCover;
      uv.x *= 1.0 - s;                         // se ve sólo una franja, estirada a todo el ancho
      uv += 0.5;
      // arrastre horizontal: unas muestras corridas según la velocidad
      float corr = uEstira * (sign(uVel) * (v * 0.035 + e * v * 0.05) + vSale * 0.02);
      vec4 c = texture2D(uTex, uv) * 0.4
             + texture2D(uTex, uv + vec2(corr, 0.0)) * 0.3
             + texture2D(uTex, uv + vec2(corr * 2.0, 0.0)) * 0.2
             + texture2D(uTex, uv + vec2(corr * 3.0, 0.0)) * 0.1;
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 apagado = vec3(l) * vec3(0.66, 0.6, 0.53);
      c.rgb = mix(c.rgb, apagado, uDim * 0.85);
      gl_FragColor = vec4(c.rgb, uAlpha);
      #include <colorspace_fragment>
    }`;

  const cargador = new THREE.TextureLoader();
  const texturas = lista.map((p) => {
    const t = cargador.load(`/${p.portada}${movil ? '-sm' : ''}.webp`, (tx) => {
      const ar = tx.image.width / tx.image.height, car = 0.8;
      mats.forEach((m) => { if (m.userData.proy === lista.indexOf(p)) m.uniforms.uCover.value.set(Math.min(1, car / ar), Math.min(1, ar / car)); });
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  });

  const mats = [];
  const mallas = [];
  for (let i = 0; i < N; i++) {
    const proy = i % n;
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, side: THREE.DoubleSide,
      uniforms: {
        uS: { value: 0 }, uElast: { value: ELASTICO }, uAncho: { value: ancho }, uR: { value: R }, uAlto: { value: alto },
        uVel: { value: 0 }, uTex: { value: texturas[proy] }, uCover: { value: new THREE.Vector2(1, 1) },
        uDim: { value: 0 }, uAlpha: { value: 0 }, uEstira: { value: 1 },
      },
    });
    m.userData.proy = proy;
    const malla = new THREE.Mesh(geo, m);
    malla.frustumCulled = false; // la forma real la define el shader
    escena.add(malla);
    mats.push(m); mallas.push(malla);
  }

  /* ---------- tamaño ---------- */
  let W = 1, H = 1;
  function medir() {
    W = tira.clientWidth; H = tira.clientHeight;
    renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  medir();
  new ResizeObserver(medir).observe(tira);

  /* ---------- movimiento ---------- */
  const AUTO = movil ? 0.22 : 0.1;   // tarjetas por segundo
  const st = { pos: 0, vel: AUTO, velVista: 0, hover: -1, arrastre: null, entrada: 0, tween: null };

  // scroll de la página: mientras la sección está fija, el scroll mueve el carrusel
  const pin = ScrollTrigger.create({
    trigger: '.tira-wrap', start: 'top top', end: () => '+=' + Math.round(window.innerHeight * 1.2),
    pin: true, anticipatePin: 1, invalidateOnRefresh: true,
  });
  let ultimoScroll = window.scrollY;

  // rueda / trackpad horizontal sobre el carrusel
  tira.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault();
      empujar(e.deltaX / (W * 0.22));
    }
  }, { passive: false });

  function empujar(delta) {
    // delta en tarjetas: mueve ya y deja inercia en esa dirección
    if (st.tween) { st.tween.kill(); st.tween = null; }
    st.pos += delta;
    st.vel += delta * 4;
    st.vel = Math.max(-5, Math.min(5, st.vel));
  }

  // arrastre (mouse y dedo)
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
        const d = -(e.clientX - a.ultX) / (W * (movil ? 0.38 : 0.2));
        st.pos += d;
        a.v = a.v * 0.6 + (d / dt) * 0.4;
        a.ultX = e.clientX; a.t = ahora;
        if (st.tween) { st.tween.kill(); st.tween = null; }
      }
      return;
    }
    if (e.pointerType === 'mouse') { raton = { x: e.clientX, y: e.clientY }; st.hover = tocar(e.clientX, e.clientY); }
  });
  let raton = null;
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

  // clic: abre el proyecto que está debajo del puntero
  canvas.addEventListener('click', (e) => {
    if (st.arrastre && st.arrastre.movio) return;
    const i = tocar(e.clientX, e.clientY);
    if (i >= 0) window.location.href = `/proyectos/${lista[i % n].slug}`;
  });

  // qué tarjeta hay bajo un punto de la pantalla: rayo contra el cilindro (no contra la malla,
  // porque la forma real la arma el shader)
  const rc = new THREE.Raycaster();
  function tocar(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    rc.setFromCamera(v, cam);
    const o = rc.ray.origin, d = rc.ray.direction;
    // 1) contra el cilindro (lado derecho)
    const A = d.x * d.x + d.z * d.z, B = 2 * (o.x * d.x + o.z * d.z), C = o.x * o.x + o.z * o.z - R * R;
    const t = (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A);
    let p = o.clone().addScaledVector(d, t);
    let u = (Math.atan2(p.x, -p.z) - aCentro) * R;           // coordenada a lo largo del recorrido
    if (u < 0) {
      // 2) lado izquierdo: contra el plano recto
      const nIn = new THREE.Vector3(-Math.sin(aCentro), 0, Math.cos(aCentro));
      const tp = P0.clone().sub(o).dot(nIn) / d.dot(nIn);
      p = o.clone().addScaledVector(d, tp);
      u = p.clone().sub(P0).dot(Tg);
    }
    const e = ELASTICO * (1 + Math.min(Math.abs(st.velVista - AUTO), 3) * 0.35);
    const f = (sv) => sv >= 0 ? R * sv : R * sv * (1 + e * suave(0, 0.85, -sv));
    for (let i = 0; i < N; i++) {
      if (!mallas[i].visible) continue;
      const sc = mats[i].uniforms.uS.value;
      if (u >= f(sc - ancho / 2) && u <= f(sc + ancho / 2) && Math.abs(p.y) < alto * 0.56) return i;
    }
    return -1;
  }
  function suave(a, b, x) { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }

  // teclado: al enfocar un link oculto, el carrusel trae ese proyecto al centro
  tarjetas.forEach((tj, k) => tj.addEventListener('focus', () => {
    const base = Math.round(st.pos);
    let destino = base + (((k - base) % n) + n) % n;
    if (destino - st.pos > n / 2) destino -= n;
    st.tween = gsap.to(st, { pos: destino, duration: 1.1, ease: 'power3.inOut', onComplete: () => { st.tween = null; } });
    st.vel = 0;
  }));

  // entrada al llegar a la sección
  ScrollTrigger.create({ trigger: '.proyectos', start: 'top 80%', once: true,
    onEnter: () => gsap.to(st, { entrada: 1, duration: 1.8, ease: 'expo.out' }) });

  // pausar el render cuando no se ve
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(tira);

  let prevPos = st.pos;
  gsap.ticker.add((tiempo, dtMs) => {
    const dt = Math.min(0.05, dtMs / 1000);

    // scroll vertical dentro de la sección fija → mueve el carrusel con inercia
    const y = window.scrollY, dy = y - ultimoScroll; ultimoScroll = y;
    if (dy !== 0 && pin.isActive && !st.arrastre) empujar(dy / (H * 0.9));

    // velocidad: vuelve de a poco al autoplay; con hover, más lento
    const objetivo = st.hover >= 0 ? AUTO * 0.25 : AUTO;
    if (!st.arrastre && !st.tween) {
      st.vel += (objetivo - st.vel) * (1 - Math.exp(-dt * 1.6));
      st.pos += st.vel * dt;
    }
    const velReal = (st.pos - prevPos) / Math.max(dt, 1e-4);
    prevPos = st.pos;
    st.velVista += (velReal - st.velVista) * (1 - Math.exp(-dt * 8));
    const vDef = st.velVista - AUTO; // el autoplay solo no deforma

    if (!visible) return;
    // el carrusel se mueve bajo el mouse quieto: recalcular qué foto tiene el hover
    if (raton && !st.arrastre) st.hover = tocar(raton.x, raton.y);

    // ubicar cada tarjeta sobre el cilindro (loop infinito: el ángulo da la vuelta)
    for (let i = 0; i < N; i++) {
      let sI = (i - st.pos) * paso;
      sI = sI - Math.PI * 2 * Math.floor((sI + Math.PI) / (Math.PI * 2)); // [-π, π): loop infinito
      const m = mats[i].uniforms;
      m.uS.value = sI;
      m.uVel.value = vDef;
      // a la derecha, detrás del plano de la cámara; a la izquierda, ya muy lejos: no se dibuja
      const atras = sI > Math.PI / 2 - aCentro - ancho / 2 - 0.03 || sI < -2.2;
      mallas[i].visible = !atras;
      const otra = st.hover >= 0 && st.hover !== i ? 1 : 0;
      m.uDim.value += (otra - m.uDim.value) * (1 - Math.exp(-dt * 8));
      const orden = ((i - Math.floor(st.pos)) % N + N) % N;
      m.uAlpha.value = Math.max(0, Math.min(1, st.entrada * 2.2 - Math.min(orden, N - orden) * 0.12));
    }
    canvas.style.cursor = st.arrastre && st.arrastre.movio ? 'grabbing' : st.hover >= 0 ? 'pointer' : 'grab';

    // contador y texto: la foto del centro
    const c = ((Math.round(st.pos) % N) + N) % N;
    marcar(c % n);

    renderer.render(escena, cam);
  });
}
