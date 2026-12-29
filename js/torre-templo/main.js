import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { criarTemplo, ALTURA_NIVEL_TEMPLO, RAIO_BASE_TEMPLO, ANGULO_ENTRADA_TEMPLO } from "./templo.js";
import { criarSavana } from "../torre-infinita/savana.js";
import { criarCeu, instalarNevoaCeu, registrarNevoaNaCena } from "../torre-infinita/ceu.js";

instalarNevoaCeu();

const canvas = document.querySelector("[data-canvas-torre]");
const elStatus = document.querySelector("[data-status]");
const elAndar = document.querySelector("[data-andar]");
const elAltura = document.querySelector("[data-altura]");

if (!canvas) {
  throw new Error("Canvas da torre não encontrado.");
}

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const cena = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 4000);
camera.position.set(120, 10, 150);

const ALTURA_FOCO_MIN = 22;
const controles = new OrbitControls(camera, canvas);
controles.target.set(0, ALTURA_FOCO_MIN, 0);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enablePan = false;
controles.minDistance = 95;
controles.maxDistance = 600;
controles.minPolarAngle = Math.PI * 0.22;
controles.maxPolarAngle = Math.PI * 0.8;
controles.update();

const direcaoSol = new THREE.Vector3(-0.75, 0.32, 0.45).normalize();

cena.add(new THREE.HemisphereLight(0xffe0bc, 0x5a3a20, 0.95));

const sol = new THREE.DirectionalLight(0xffc890, 2.7);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
sol.shadow.camera.near = 5;
sol.shadow.camera.far = 800;
sol.shadow.camera.left = -130;
sol.shadow.camera.right = 130;
sol.shadow.camera.top = 130;
sol.shadow.camera.bottom = -130;
sol.shadow.bias = -0.0005;
sol.shadow.normalBias = 0.12;
cena.add(sol, sol.target);

const contraLuz = new THREE.DirectionalLight(0x8aa8ff, 0.45);
contraLuz.position.set(30, 20, -40);
cena.add(contraLuz);

const templo = criarTemplo();
cena.add(templo.grupo);

const savana = criarSavana({
  raioBase: RAIO_BASE_TEMPLO + 8,
  anguloTrilha: ANGULO_ENTRADA_TEMPLO,
  larguraTrilha: 2,
  folgaPatio: 8,
  alturaAbutres: 2,
  tamanhoTerreno: 3200,
});
cena.add(savana.grupo);

const ceu = criarCeu(cena, direcaoSol, {
  raioCeu: 3000,
  densidadeTerra: 0.0024,
  densidadeAlto: 0.005,
  faixaDensidade: [200, 700],
  faixaNoite: [300, 2200],
  totalNuvens: 200,
  alturaNuvens: [280, 360],
  raioNuvens: [60, 1300],
  larguraNuvens: [90, 260],
  nevoaNasNuvens: false,
});

registrarNevoaNaCena(cena);

const corSolTerra = new THREE.Color(0xffc890);
const corSolNoite = new THREE.Color(0x9aa8ff);

function redimensionar() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", redimensionar);
redimensionar();

const teclas = new Set();
const botoesPressionados = new Set();
let autoSubida = false;
let rapido = false;

window.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (["w", "s", "arrowup", "arrowdown"].includes(k)) {
    teclas.add(k);
    ev.preventDefault();
  }
  if (k === "shift") rapido = true;
});
window.addEventListener("keyup", (ev) => {
  const k = ev.key.toLowerCase();
  teclas.delete(k);
  if (k === "shift") rapido = false;
});
window.addEventListener("blur", () => {
  teclas.clear();
  botoesPressionados.clear();
  rapido = false;
});

const botaoAuto = document.querySelector('[data-acao="auto"]');

function alternarAutoSubida(ativo) {
  autoSubida = ativo;
  botaoAuto?.setAttribute("aria-pressed", String(ativo));
}

for (const botao of document.querySelectorAll("[data-acao]")) {
  const acao = botao.dataset.acao;
  if (acao === "subir" || acao === "descer") {
    botao.addEventListener("pointerdown", (ev) => {
      botao.setPointerCapture(ev.pointerId);
      botoesPressionados.add(acao);
      botao.classList.add("is-ativo");
    });
    const soltar = () => {
      botoesPressionados.delete(acao);
      botao.classList.remove("is-ativo");
    };
    botao.addEventListener("pointerup", soltar);
    botao.addEventListener("pointercancel", soltar);
  } else if (acao === "auto") {
    botao.addEventListener("click", () => alternarAutoSubida(!autoSubida));
  } else if (acao === "terreo") {
    botao.addEventListener("click", () => {
      alternarAutoSubida(false);
      moverFoco(ALTURA_FOCO_MIN - controles.target.y);
    });
  }
}

function moverFoco(delta) {
  const novo = Math.max(ALTURA_FOCO_MIN, controles.target.y + delta);
  const real = novo - controles.target.y;
  controles.target.y += real;
  camera.position.y += real;
}

function direcaoSubida() {
  let dir = 0;
  if (teclas.has("w") || teclas.has("arrowup") || botoesPressionados.has("subir")) dir += 1;
  if (teclas.has("s") || teclas.has("arrowdown") || botoesPressionados.has("descer")) dir -= 1;
  if (dir < 0 && autoSubida) alternarAutoSubida(false);
  if (dir === 0 && autoSubida) dir = 0.45;
  return dir;
}

const formatador = new Intl.NumberFormat("pt-BR");
let ultimoTextoNivel = "";

function atualizarPainel() {
  const nivel = Math.max(0, Math.floor(controles.target.y / ALTURA_NIVEL_TEMPLO));
  const texto = nivel === 0 ? "Pátio" : `Terraço ${formatador.format(nivel)}`;
  if (texto !== ultimoTextoNivel) {
    ultimoTextoNivel = texto;
    if (elAndar) elAndar.textContent = texto;
  }
  if (elAltura) elAltura.textContent = `${formatador.format(Math.round(controles.target.y))} m`;
}

const relogio = new THREE.Clock();
let tempo = 0;

function quadro() {
  const dt = Math.min(0.05, relogio.getDelta());
  tempo += dt;

  const dir = direcaoSubida();
  if (dir !== 0) {
    const velocidade = (rapido ? 200 : 30) * dir;
    moverFoco(velocidade * dt);
  }

  controles.update();
  if (camera.position.y < 1.8) camera.position.y = 1.8;

  templo.atualizar(controles.target.y);
  templo.animar(tempo);
  savana.animar(tempo);
  const noite = ceu.atualizar(camera);

  sol.position.copy(controles.target).addScaledVector(direcaoSol, 400);
  sol.target.position.copy(controles.target);
  sol.color.copy(corSolTerra).lerp(corSolNoite, noite);
  sol.intensity = THREE.MathUtils.lerp(2.7, 1.2, noite);

  atualizarPainel();
  renderer.render(cena, camera);
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);

if (elStatus) {
  elStatus.textContent = "Cada escada leva a mais escadas";
}

window.addEventListener("pagehide", () => {
  for (const d of [...templo.disposaveis, ...savana.disposaveis, ...ceu.disposaveis]) {
    if (d.dispose) d.dispose();
  }
  renderer.dispose();
});
