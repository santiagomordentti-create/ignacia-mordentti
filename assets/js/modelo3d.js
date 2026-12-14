/* Visor 3D liviano: el producto gira y se abre en piezas con el scroll.
   Se carga solo en productos con "modelo" en products.json (archivo .glb). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export async function montar(contenedor, url, opts = {}) {
  const movil = window.innerWidth < 800;
  const renderer = new THREE.WebGLRenderer({ antialias: !movil, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, movil ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  contenedor.append(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Modelo 3D del producto');

  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  escena.add(new THREE.HemisphereLight(0xfff3e0, 0x8a5a3b, 1.4));
  const sol = new THREE.DirectionalLight(0xffe8cc, 2.2); sol.position.set(3, 5, 4); escena.add(sol);
  const relleno = new THREE.DirectionalLight(0xe4d5bc, 0.8); relleno.position.set(-4, 2, -3); escena.add(relleno);

  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
  loader.setDRACOLoader(draco);
  const gltf = await loader.loadAsync('/' + url.replace(/^\//, ''));
  const raiz = gltf.scene;

  // centrar y escalar
  const caja = new THREE.Box3().setFromObject(raiz);
  const centro = caja.getCenter(new THREE.Vector3());
  const tam = caja.getSize(new THREE.Vector3());
  raiz.position.sub(centro);
  const grupo = new THREE.Group(); grupo.add(raiz); escena.add(grupo);
  const radio = Math.max(tam.x, tam.y, tam.z);
  cam.position.set(0, radio * 0.35, radio * 2.6);
  cam.lookAt(0, 0, 0);

  // piezas para la vista explotada: hijos directos (o mallas si hay uno solo)
  let piezas = raiz.children.length > 1 ? raiz.children : [];
  if (piezas.length < 2) { piezas = []; raiz.traverse((o) => { if (o.isMesh) piezas.push(o); }); }
  const base = piezas.map((o) => {
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).sub(centro);
    const dir = c.lengthSq() > 1e-8 ? c.clone().normalize() : new THREE.Vector3(0, 1, 0);
    return { o, pos: o.position.clone(), dir };
  });

  function medir() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  medir();
  new ResizeObserver(medir).observe(contenedor);

  let p = 0, pSuave = 0, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(contenedor);
  function dibujar() {
    pSuave += (p - pSuave) * 0.1;
    // 0 → 0.6: gira · 0.4 → 1: se abre en piezas
    grupo.rotation.y = pSuave * Math.PI * 1.5;
    grupo.rotation.x = Math.sin(pSuave * Math.PI) * 0.15;
    const abre = Math.max(0, (pSuave - 0.4) / 0.6);
    const e = abre * abre * (3 - 2 * abre) * radio * 0.45;
    base.forEach(({ o, pos, dir }) => { o.position.copy(pos).addScaledVector(dir, e / (o.parent ? o.parent.scale.x || 1 : 1)); });
    renderer.render(escena, cam);
  }
  if (opts.estatico) { p = pSuave = 0.15; dibujar(); return { progreso() {} }; }
  renderer.setAnimationLoop(() => { if (visible) dibujar(); });
  return { progreso(v) { p = v; } };
}
