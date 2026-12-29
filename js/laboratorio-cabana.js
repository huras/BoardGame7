import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  PARTES_CABANA,
  criarCabanaComPartes,
} from "./batalha-tatica/render/render-3d/estruturas/cabanas.js";
import { aquecerTexturasSolo } from "./batalha-tatica/render/render-3d/materiais.js";

const canvas = document.querySelector("[data-canvas-cabana]");
const listaEl = document.querySelector("[data-lista-partes]");
const elParte = document.querySelector("[data-parte-ativa]");
const elGrande = document.querySelector("[data-grande]");
const elGrade = document.querySelector("[data-grade]");

aquecerTexturasSolo();

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x0c1410, 1);

const cena = new THREE.Scene();
cena.fog = new THREE.Fog(0x0c1410, 6, 16);

const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40);
camera.position.set(2.4, 1.8, 2.8);

const controles = new OrbitControls(camera, canvas);
controles.enableDamping = true;
controles.dampingFactor = 0.06;
controles.target.set(0, 0.55, 0);
controles.minDistance = 1.2;
controles.maxDistance = 9;
controles.maxPolarAngle = Math.PI * 0.49;

cena.add(new THREE.AmbientLight(0xb8c4b0, 0.55));
const sol = new THREE.DirectionalLight(0xfff0d8, 1.35);
sol.position.set(3.5, 6, 2.2);
sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024);
sol.shadow.camera.near = 0.5;
sol.shadow.camera.far = 18;
sol.shadow.camera.left = -4;
sol.shadow.camera.right = 4;
sol.shadow.camera.top = 4;
sol.shadow.camera.bottom = -4;
cena.add(sol);
cena.add(new THREE.HemisphereLight(0x88a090, 0x3a2a18, 0.35));

const chao = new THREE.Mesh(
  new THREE.CircleGeometry(4.5, 48),
  new THREE.MeshStandardMaterial({
    color: 0x3a5a40,
    roughness: 0.95,
  }),
);
chao.rotation.x = -Math.PI / 2;
chao.receiveShadow = true;
cena.add(chao);

const grade = new THREE.GridHelper(4, 8, 0x6a8060, 0x2a3a2c);
grade.position.y = 0.002;
cena.add(grade);

/** @type {THREE.Group | null} */
let cabana = null;
/** @type {Map<string, THREE.Object3D[]>} */
const meshesPorParte = new Map();
/** @type {Map<THREE.Material, { emissive: THREE.Color, emissiveIntensity: number }>} */
const matBackup = new Map();

let parteHover = null;
let parteAtiva = null;

function limparCabana() {
  if (!cabana) return;
  cena.remove(cabana);
  cabana.traverse((o) => {
    if (o.geometry) o.geometry.dispose?.();
  });
  cabana = null;
  meshesPorParte.clear();
  matBackup.clear();
}

function registrarPartes(raiz) {
  meshesPorParte.clear();
  matBackup.clear();
  raiz.traverse((o) => {
    if (!o.isMesh || !o.userData.parte) return;
    const id = o.userData.parte;
    if (!meshesPorParte.has(id)) meshesPorParte.set(id, []);
    meshesPorParte.get(id).push(o);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || matBackup.has(m)) continue;
      if (m.emissive == null) m.emissive = new THREE.Color(0x000000);
      matBackup.set(m, {
        emissive: m.emissive.clone(),
        emissiveIntensity: m.emissiveIntensity ?? 0,
      });
    }
  });
}

function montarModelo() {
  limparCabana();
  cabana = criarCabanaComPartes({
    grande: Boolean(elGrande?.checked),
    seed: 0xcaba,
    hChao: 0,
  });
  cena.add(cabana);
  registrarPartes(cabana);
  aplicarDestaque();
}

function aplicarDestaque() {
  const alvo = parteHover || parteAtiva;
  for (const [mat, bak] of matBackup) {
    mat.emissive.copy(bak.emissive);
    mat.emissiveIntensity = bak.emissiveIntensity;
  }
  if (!alvo) {
    if (elParte) elParte.textContent = "—";
    sincronizarListaUi();
    return;
  }
  const meshes = meshesPorParte.get(alvo) || [];
  for (const mesh of meshes) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      m.emissive.setHex(parteHover === alvo ? 0xffaa33 : 0x66aaff);
      m.emissiveIntensity = 0.85;
    }
  }
  const meta = PARTES_CABANA.find((p) => p.id === alvo);
  if (elParte) elParte.textContent = meta ? `${meta.rotulo} (${alvo})` : alvo;
  sincronizarListaUi();
}

function sincronizarListaUi() {
  listaEl?.querySelectorAll("[data-parte]").forEach((btn) => {
    const id = btn.getAttribute("data-parte");
    btn.classList.toggle("is-hover", id === parteHover);
    btn.classList.toggle("is-ativo", id === parteAtiva);
  });
}

function montarLista() {
  if (!listaEl) return;
  listaEl.innerHTML = "";
  for (const p of PARTES_CABANA) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lab-cabana__item";
    btn.dataset.parte = p.id;
    btn.innerHTML = `
      <span class="lab-cabana__item-titulo">${p.rotulo}</span>
      <span class="lab-cabana__item-id">${p.id}</span>
      <span class="lab-cabana__item-dica">${p.dica}</span>
    `;
    btn.addEventListener("pointerenter", () => {
      parteHover = p.id;
      aplicarDestaque();
    });
    btn.addEventListener("pointerleave", () => {
      if (parteHover === p.id) parteHover = null;
      aplicarDestaque();
    });
    btn.addEventListener("click", () => {
      parteAtiva = parteAtiva === p.id ? null : p.id;
      aplicarDestaque();
    });
    li.appendChild(btn);
    listaEl.appendChild(li);
  }
}

const raycaster = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();

function atualizarHoverCanvas(clientX, clientY) {
  if (!cabana) return;
  const ret = canvas.getBoundingClientRect();
  ponteiro.x = ((clientX - ret.left) / Math.max(1, ret.width)) * 2 - 1;
  ponteiro.y = -((clientY - ret.top) / Math.max(1, ret.height)) * 2 + 1;
  raycaster.setFromCamera(ponteiro, camera);
  const hits = raycaster.intersectObject(cabana, true);
  const hit = hits.find((h) => h.object?.userData?.parte);
  const id = hit?.object?.userData?.parte || null;
  if (id !== parteHover) {
    parteHover = id;
    aplicarDestaque();
  }
}

canvas.addEventListener("pointermove", (ev) => {
  if (ev.buttons) return;
  atualizarHoverCanvas(ev.clientX, ev.clientY);
});
canvas.addEventListener("pointerleave", () => {
  if (parteHover) {
    parteHover = null;
    aplicarDestaque();
  }
});
canvas.addEventListener("click", (ev) => {
  atualizarHoverCanvas(ev.clientX, ev.clientY);
  if (parteHover) {
    parteAtiva = parteAtiva === parteHover ? null : parteHover;
    aplicarDestaque();
  }
});

elGrande?.addEventListener("change", montarModelo);
elGrade?.addEventListener("change", () => {
  grade.visible = Boolean(elGrade.checked);
});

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

window.addEventListener("resize", redimensionar);

function loop() {
  requestAnimationFrame(loop);
  controles.update();
  renderer.render(cena, camera);
}

montarLista();
montarModelo();
redimensionar();
loop();
