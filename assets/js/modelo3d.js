/* Visor 3D liviano: el producto gira y se abre en piezas con el scroll.
   Se carga solo en productos con "modelo" en products.json.

   "modelo" puede ser solo la ruta al .glb, o un objeto:
   {
     "src": "products/haze/modelo.glb",
     "giro": 120,                 // ángulo inicial (grados) para que arranque mostrando el frente
     "vuelta": 270,               // cuánto gira en todo el recorrido (grados)
     "explotada": {               // qué piezas se separan y hacia dónde (x, y, z en "tamaños del objeto")
       "Haze_Base_F": [-0.35, -0.12, 0]
     }
   }
   Sin "explotada", cada pieza se aleja del centro sola.
   Además se puede girar arrastrando con el mouse o el dedo (con inercia), y con el mouse
   encima el objeto lo sigue levemente. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export async function montar(contenedor, modelo, opts = {}) {
  const cfg = typeof modelo === 'string' ? { src: modelo } : modelo;
  const giro0 = THREE.MathUtils.degToRad(cfg.giro || 0);
  const vuelta = THREE.MathUtils.degToRad(cfg.vuelta != null ? cfg.vuelta : 270);
  const movil = window.innerWidth < 800;

  const renderer = new THREE.WebGLRenderer({ antialias: !movil, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, movil ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  contenedor.append(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', opts.etiqueta || 'Modelo 3D del producto');

  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.001, 100);
  escena.add(new THREE.HemisphereLight(0xfff3e0, 0x8a5a3b, 1.5));
  const sol = new THREE.DirectionalLight(0xffe8cc, 2.4); sol.position.set(3, 5, 4); escena.add(sol);
  const relleno = new THREE.DirectionalLight(0xe4d5bc, 0.9); relleno.position.set(-4, 2, -3); escena.add(relleno);

  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
  loader.setDRACOLoader(draco);
  const gltf = await loader.loadAsync('/' + cfg.src.replace(/^\//, ''));
  const raiz = gltf.scene;

  // centrar: el objeto queda apoyado y centrado en el origen
  const caja = new THREE.Box3().setFromObject(raiz);
  const centro = caja.getCenter(new THREE.Vector3());
  const tam = caja.getSize(new THREE.Vector3());
  raiz.position.sub(centro);
  const grupo = new THREE.Group(); grupo.add(raiz); escena.add(grupo);
  const radio = Math.max(tam.x, tam.y, tam.z);
  cam.position.set(0, radio * 0.55, radio * 2.5);
  cam.lookAt(0, -radio * 0.05, 0);

  // sombra de contacto suave debajo del objeto
  const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 128;
  const g = lienzo.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(47,39,33,0.35)'); grad.addColorStop(1, 'rgba(47,39,33,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(radio * 1.6, radio * 1.6),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lienzo), transparent: true, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = -tam.y / 2 - radio * 0.01;
  grupo.add(sombra);

  // piezas de la vista explotada
  let piezas;
  if (cfg.explotada) {
    piezas = [];
    Object.entries(cfg.explotada).forEach(([nombre, v]) => {
      const o = raiz.getObjectByName(nombre);
      if (o) piezas.push({ o, pos: o.position.clone(), dir: new THREE.Vector3(v[0], v[1], v[2]) });
    });
  } else {
    let lista = raiz.children.length > 1 ? raiz.children : [];
    if (lista.length < 2) { lista = []; raiz.traverse((o) => { if (o.isMesh) lista.push(o); }); }
    piezas = lista.map((o) => {
      const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).sub(centro);
      const dir = c.lengthSq() > 1e-12 ? c.clone().normalize().multiplyScalar(0.45) : new THREE.Vector3(0, 0.45, 0);
      return { o, pos: o.position.clone(), dir };
    });
  }

  function medir() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    // en pantallas angostas la cámara se aleja para que el objeto entre a lo ancho
    const lejos = 2.5 / Math.min(1, cam.aspect * 1.25);
    cam.position.set(0, radio * 0.55 * lejos / 2.5, radio * lejos);
    cam.lookAt(0, -radio * 0.05, 0);
    cam.updateProjectionMatrix();
  }
  medir();
  new ResizeObserver(medir).observe(contenedor);

  /* ---------- girar con el mouse o el dedo ---------- */
  const lienzo3d = renderer.domElement;
  lienzo3d.style.touchAction = 'pan-y';      // en el celular, el scroll vertical sigue funcionando
  lienzo3d.style.cursor = 'grab';
  const mano = { yaw: 0, pitch: 0, vYaw: 0, vPitch: 0, arrastre: null, mira: { x: 0, y: 0 }, miraSuave: { x: 0, y: 0 } };
  const PITCH_MAX = 0.6;
  lienzo3d.addEventListener('pointerdown', (e) => {
    mano.arrastre = { x: e.clientX, y: e.clientY, t: performance.now(), horiz: null, id: e.pointerId };
    mano.vYaw = mano.vPitch = 0;
  });
  window.addEventListener('pointermove', (e) => {
    const a = mano.arrastre;
    const r = lienzo3d.getBoundingClientRect();
    if (e.pointerType === 'mouse' && !a) {
      // con el mouse encima, el objeto lo sigue levemente
      const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      mano.mira.x = dentro ? ((e.clientX - r.left) / r.width - 0.5) * 2 : 0;
      mano.mira.y = dentro ? ((e.clientY - r.top) / r.height - 0.5) * 2 : 0;
    }
    if (!a || e.pointerId !== a.id) return;
    const dx = e.clientX - a.x, dy = e.clientY - a.y;
    if (a.horiz === null && Math.hypot(dx, dy) > 4) {
      // en pantallas táctiles, un gesto vertical se deja para el scroll de la página
      a.horiz = e.pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy);
      if (a.horiz) { lienzo3d.style.cursor = 'grabbing'; try { lienzo3d.setPointerCapture(e.pointerId); } catch (_) {} }
    }
    if (!a.horiz) return;
    const ahora = performance.now(), dt = Math.max(8, ahora - a.t) / 1000;
    const k = 6 / Math.max(300, r.width);    // un ancho del visor ≈ una vuelta
    const dYaw = dx * k, dPitch = e.pointerType === 'mouse' ? dy * k * 0.6 : 0;
    mano.yaw += dYaw;
    mano.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, mano.pitch + dPitch));
    mano.vYaw = mano.vYaw * 0.5 + (dYaw / dt) * 0.5;
    mano.vPitch = mano.vPitch * 0.5 + (dPitch / dt) * 0.5;
    a.x = e.clientX; a.y = e.clientY; a.t = ahora;
  });
  const soltar = (e) => {
    if (!mano.arrastre || (e && e.pointerId !== mano.arrastre.id)) return;
    mano.arrastre = null; lienzo3d.style.cursor = 'grab';
  };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  lienzo3d.addEventListener('pointerleave', () => { if (!mano.arrastre) { mano.mira.x = 0; mano.mira.y = 0; } });

  let p = 0, pSuave = 0, visible = true, ultimo = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(contenedor);
  function dibujar() {
    const ahora = performance.now(), dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
    pSuave += (p - pSuave) * 0.1;
    // inercia al soltar, y el ángulo vertical vuelve despacio a su lugar
    if (!mano.arrastre) {
      mano.yaw += mano.vYaw * dt;
      mano.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, mano.pitch + mano.vPitch * dt));
      const f = Math.exp(-dt * 3);
      mano.vYaw *= f; mano.vPitch *= f;
      mano.pitch *= Math.exp(-dt * 0.8);
    }
    mano.miraSuave.x += (mano.mira.x - mano.miraSuave.x) * (1 - Math.exp(-dt * 5));
    mano.miraSuave.y += (mano.mira.y - mano.miraSuave.y) * (1 - Math.exp(-dt * 5));
    // scroll: gira y desde la mitad se abre en piezas · mouse: se suma el giro del usuario
    grupo.rotation.y = giro0 + pSuave * vuelta + mano.yaw + mano.miraSuave.x * 0.25;
    grupo.rotation.x = Math.sin(pSuave * Math.PI) * 0.12 + mano.pitch + mano.miraSuave.y * 0.12;
    const t = Math.max(0, (pSuave - 0.45) / 0.55);
    const abre = t * t * (3 - 2 * t) * radio;
    piezas.forEach(({ o, pos, dir }) => { o.position.copy(pos).addScaledVector(dir, abre); });
    renderer.render(escena, cam);
  }
  if (opts.estatico) {
    // sin animaciones de scroll: queda quieto, pero igual se puede girar arrastrando (sin inercia)
    p = pSuave = 0.15; mano.mira = { x: 0, y: 0 };
    lienzo3d.addEventListener('pointermove', () => { if (mano.arrastre) { mano.vYaw = mano.vPitch = 0; dibujar(); } });
    dibujar(); return { progreso() {} };
  }
  renderer.setAnimationLoop(() => { if (visible) dibujar(); });
  return { progreso(v) { p = v; } };
}
