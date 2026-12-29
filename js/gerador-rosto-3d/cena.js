import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/**
 * @typedef {Object} CenaRosto
 * @property {THREE.WebGLRenderer} renderer
 * @property {THREE.Scene} scene
 * @property {THREE.PerspectiveCamera} camera
 * @property {OrbitControls} orbit
 * @property {THREE.Group} raiz
 * @property {THREE.Group} grupoCabeca
 * @property {THREE.Group} grupoOlhos
 * @property {THREE.Group} grupoCabelo
 * @property {THREE.HemisphereLight} hemi
 * @property {THREE.DirectionalLight} key
 * @property {THREE.DirectionalLight} fill
 * @property {THREE.DirectionalLight} rim
 * @property {(exposicao: number) => void} definirExposicao
 * @property {() => void} redimensionar
 * @property {() => void} renderizar
 * @property {() => void} atualizarOrbit
 * @property {() => number} contarTriangulos
 * @property {() => void} descartar
 */

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {CenaRosto}
 */
export function criarCena(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x8a96a0, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 40);
  camera.position.set(0.5, 0.1, 3.2);

  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  orbit.minDistance = 1.3;
  orbit.maxDistance = 5;
  orbit.target.set(0, 0.02, 0);
  orbit.maxPolarAngle = Math.PI * 0.92;
  orbit.update();

  const hemi = new THREE.HemisphereLight(0xfff5ee, 0x4a382e, 1.1);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2e8, 1.6);
  key.position.set(2.2, 3.2, 2.6);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xa8c8e8, 0.75);
  fill.position.set(-2.4, 1.2, 1.4);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffd0b8, 0.85);
  rim.position.set(-0.4, 1.6, -2.8);
  scene.add(rim);

  const ambient = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(ambient);

  const raiz = new THREE.Group();
  scene.add(raiz);

  const grupoCabeca = new THREE.Group();
  const grupoOlhos = new THREE.Group();
  const grupoCabelo = new THREE.Group();
  raiz.add(grupoCabeca);
  raiz.add(grupoOlhos);
  raiz.add(grupoCabelo);

  function redimensionar() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function definirExposicao(exposicao) {
    renderer.toneMappingExposure = exposicao;
  }

  function renderizar() {
    renderer.render(scene, camera);
  }

  function atualizarOrbit() {
    orbit.update();
  }

  function contarTriangulos() {
    let tris = 0;
    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const g = obj.geometry;
      const idx = g.index;
      if (idx) tris += idx.count / 3;
      else if (g.attributes.position) tris += g.attributes.position.count / 3;
    });
    return Math.round(tris);
  }

  function descartar() {
    orbit.dispose();
    renderer.dispose();
  }

  redimensionar();

  return {
    renderer,
    scene,
    camera,
    orbit,
    raiz,
    grupoCabeca,
    grupoOlhos,
    grupoCabelo,
    hemi,
    key,
    fill,
    rim,
    definirExposicao,
    redimensionar,
    renderizar,
    atualizarOrbit,
    contarTriangulos,
    descartar,
  };
}
