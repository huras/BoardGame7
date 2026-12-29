import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CAMADA } from "./params.js";

/**
 * @param {HTMLCanvasElement} canvas
 */
export function criarCena(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x1a120c, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x1a120c, 6, 14);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40);
  camera.position.set(1.6, 1.85, 2.4);
  camera.layers.enable(CAMADA.fantasma);
  camera.layers.enable(CAMADA.destaque);

  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  orbit.minDistance = 1.4;
  orbit.maxDistance = 6;
  orbit.target.set(0, 0.35, 0);
  orbit.maxPolarAngle = Math.PI * 0.48;
  orbit.minPolarAngle = 0.15;
  orbit.update();

  const hemi = new THREE.HemisphereLight(0xffe8d0, 0x2a1a10, 0.85);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff0e0, 1.55);
  key.position.set(3.2, 5.5, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 16;
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0004;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xa8c0e0, 0.45);
  fill.position.set(-2.8, 2.2, 1.2);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffc890, 0.55);
  rim.position.set(-0.6, 2.4, -3.2);
  scene.add(rim);

  const ambient = new THREE.AmbientLight(0xffffff, 0.22);
  scene.add(ambient);

  const raiz = new THREE.Group();
  scene.add(raiz);

  const grupoBancada = new THREE.Group();
  const grupoPlaca = new THREE.Group();
  const grupoPecas = new THREE.Group();
  const grupoBandeja = new THREE.Group();
  const grupoFantasma = new THREE.Group();
  const grupoEfeitos = new THREE.Group();

  raiz.add(grupoBancada);
  raiz.add(grupoPlaca);
  raiz.add(grupoPecas);
  raiz.add(grupoBandeja);
  raiz.add(grupoFantasma);
  raiz.add(grupoEfeitos);

  grupoFantasma.layers.set(CAMADA.fantasma);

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

  function definirOrbitAtivo(ativo) {
    orbit.enabled = ativo;
  }

  function renderizar() {
    renderer.render(scene, camera);
  }

  function atualizarOrbit() {
    orbit.update();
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
    grupoBancada,
    grupoPlaca,
    grupoPecas,
    grupoBandeja,
    grupoFantasma,
    grupoEfeitos,
    key,
    definirExposicao,
    definirOrbitAtivo,
    redimensionar,
    renderizar,
    atualizarOrbit,
    descartar,
  };
}
