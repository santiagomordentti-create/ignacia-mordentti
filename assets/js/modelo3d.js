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
   Sin "explotada", cada pieza se aleja del centro sola. */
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

  let p = 0, pSuave = 0, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(contenedor);
  function dibujar() {
    pSuave += (p - pSuave) * 0.1;
    // todo el recorrido: gira · desde la mitad: se abre en piezas
    grupo.rotation.y = giro0 + pSuave * vuelta;
    grupo.rotation.x = Math.sin(pSuave * Math.PI) * 0.12;
    const t = Math.max(0, (pSuave - 0.45) / 0.55);
    const abre = t * t * (3 - 2 * t) * radio;
    piezas.forEach(({ o, pos, dir }) => { o.position.copy(pos).addScaledVector(dir, abre); });
    renderer.render(escena, cam);
  }
  if (opts.estatico) { p = pSuave = 0.15; dibujar(); return { progreso() {} }; }
  renderer.setAnimationLoop(() => { if (visible) dibujar(); });
  return { progreso(v) { p = v; } };
}
