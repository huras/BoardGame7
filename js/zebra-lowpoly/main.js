import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { criarZebraLowPoly } from "./malha-zebra.js";

const canvas = document.querySelector("[data-canvas-zebra]");
const elStatus = document.querySelector("[data-status]");

if (!canvas) {
  throw new Error("Canvas da zebra não encontrado.");
}

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: "high-performance",
});
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const cena = new THREE.Scene();
cena.fog = new THREE.FogExp2(0xc4a574, 0.045);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
camera.position.set(4.0, 2.2, 4.8);

const controles = new OrbitControls(camera, canvas);
controles.target.set(0.2, 1.1, 0);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.minDistance = 2.4;
controles.maxDistance = 10;
controles.maxPolarAngle = Math.PI * 0.49;
controles.update();

cena.add(new THREE.HemisphereLight(0xffe6b8, 0x3a2a18, 0.85));

const sol = new THREE.DirectionalLight(0xfff0d2, 2.1);
sol.position.set(-4, 7, 3);
sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024);
sol.shadow.camera.near = 1;
sol.shadow.camera.far = 20;
sol.shadow.camera.left = -4;
sol.shadow.camera.right = 4;
sol.shadow.camera.top = 4;
sol.shadow.camera.bottom = -4;
sol.shadow.bias = -0.0005;
cena.add(sol);

const preenchimento = new THREE.DirectionalLight(0x9ec8ff, 0.55);
preenchimento.position.set(3, 2, -4);
cena.add(preenchimento);

const chao = new THREE.Mesh(
  new THREE.CircleGeometry(6.5, 48),
  new THREE.MeshStandardMaterial({
    color: 0xb8955a,
    roughness: 0.95,
    metalness: 0,
  }),
);
chao.rotation.x = -Math.PI / 2;
chao.receiveShadow = true;
cena.add(chao);

const { grupo: zebra, disposaveis } = criarZebraLowPoly();
cena.add(zebra);

function redimensionar() {
  const ret = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.floor(ret.width));
  const h = Math.max(1, Math.floor(ret.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

const ro = new ResizeObserver(() => redimensionar());
ro.observe(canvas.parentElement ?? canvas);
redimensionar();

let t0 = performance.now();
function quadro(agora) {
  const t = (agora - t0) / 1000;
  zebra.rotation.y = Math.PI * 0.15 + Math.sin(t * 0.35) * 0.08;
  zebra.position.y = Math.sin(t * 1.6) * 0.012;
  controles.update();
  renderer.render(cena, camera);
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);

if (elStatus) {
  elStatus.textContent = "Arraste para orbitar · scroll para zoom";
}

window.addEventListener("pagehide", () => {
  ro.disconnect();
  for (const d of disposaveis) {
    if (d.dispose) d.dispose();
  }
  chao.geometry.dispose();
  chao.material.dispose();
  renderer.dispose();
});
