import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ETAPAS, ETAPA_POR_ID, ROTULO_ESTOQUE, formatarNumero, tijolosDoAndar, vazaoEtapa } from "./economia.js";
import {
  apagarSave,
  avancar,
  carregar,
  contratar,
  criarEstadoInicial,
  melhorarMaquina,
  produzirManual,
  salvar,
  simularAusencia,
} from "./estado.js";
import { InterfaceOlaria } from "./hud.js";
import { LAYOUT, descartarMateriais } from "./cena/comum.js";
import { criarTerreno } from "./cena/terreno.js";
import { criarEstacoes } from "./cena/estacoes.js";
import { criarTrabalhadores } from "./cena/trabalhadores.js";
import { criarPilhas } from "./cena/pilhas.js";
import { criarTorre } from "./cena/torre.js";

const INTERVALO_SAVE_S = 10;
const INTERVALO_HUD_S = 0.1;
const PAUSA_PARA_SIMULAR_S = 5;
const PAUSA_PARA_MODAL_S = 60;

const canvas = document.querySelector("[data-canvas-olaria]");
const raizHud = document.querySelector(".olaria");
const elRotulos = document.querySelector("[data-rotulos]");
if (!canvas || !raizHud) throw new Error("Página da olaria incompleta.");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const cena = new THREE.Scene();
const corCeu = new THREE.Color(0xe2b27c);
cena.background = corCeu;
cena.fog = new THREE.Fog(corCeu, 70, 220);

const camera = new THREE.PerspectiveCamera(45, 1, 0.3, 600);
camera.position.set(-2, 18, 36);
const controles = new OrbitControls(camera, canvas);
const ALVO_GERAL = new THREE.Vector3(-1, 1.5, 3);
controles.target.copy(ALVO_GERAL);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enablePan = false;
controles.minDistance = 8;
controles.maxDistance = 80;
controles.maxPolarAngle = Math.PI * 0.47;
controles.update();

cena.add(new THREE.HemisphereLight(0xffe2c0, 0x5a4028, 1.1));
const sol = new THREE.DirectionalLight(0xffd0a0, 2.6);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.camera.left = -40;
sol.shadow.camera.right = 40;
sol.shadow.camera.top = 40;
sol.shadow.camera.bottom = -40;
sol.shadow.camera.far = 200;
sol.shadow.bias = -0.0004;
sol.shadow.normalBias = 0.04;
const DIRECAO_SOL = new THREE.Vector3(-0.6, 0.75, 0.35).normalize();
cena.add(sol, sol.target);

const terreno = criarTerreno();
const torre = criarTorre();
const estacoes = criarEstacoes();
const trabalhadores = criarTrabalhadores();
const pilhas = criarPilhas();
cena.add(terreno.grupo, torre.grupo, estacoes.grupo, trabalhadores.grupo, pilhas.grupo);

let estado = carregar();
const resumoAusencia = simularAusencia(estado, (Date.now() - estado.salvoEm) / 1000);

const pulsos = Object.fromEntries(ETAPAS.map((e) => [e.id, 0]));
const ativos = Object.fromEntries(ETAPAS.map((e) => [e.id, false]));
const alvoFoco = ALVO_GERAL.clone();
let tempo = 0;

const hud = new InterfaceOlaria(raizHud, {
  aoProduzir(id, botao) {
    const r = botao.getBoundingClientRect();
    produzirEMostrar(id, r.left + r.width / 2, r.top);
  },
  aoContratar(id) {
    if (contratar(estado, id)) {
      hud.avisar(`Novo ${ETAPA_POR_ID[id].funcionario} contratado!`);
      atualizarHud();
    }
  },
  aoMelhorar(id) {
    if (melhorarMaquina(estado, id)) {
      const etapa = ETAPA_POR_ID[id];
      hud.avisar(`${etapa.nome}: ${etapa.maquinas[estado.etapas[id].maquina].nome}!`);
      sincronizarCena(false);
      atualizarHud();
    }
  },
  aoSelecionar(id) {
    estacoes.foco(id, torre.alturaPiso, alvoFoco);
    for (const [chave, el] of rotulos) el.classList.toggle("is-selecionado", chave === id);
  },
  aoRecomecar() {
    apagarSave();
    estado = criarEstadoInicial();
    sincronizarCena(true);
    atualizarHud();
    hud.avisar("Tudo recomeça no barro.");
  },
});

const rotulos = new Map();
for (const etapa of ETAPAS) {
  const el = document.createElement("span");
  el.className = "olaria__rotulo";
  el.textContent = etapa.nome;
  elRotulos?.appendChild(el);
  rotulos.set(etapa.id, el);
}

function tratarEventos(eventos) {
  for (const ev of eventos) {
    if (ev.tipo === "andar") {
      hud.avisar(`Andar ${formatarNumero(ev.andar)} concluído! +${formatarNumero(ev.bonus)} moedas`);
    }
  }
}

function produzirEMostrar(id, x, y) {
  const eventos = [];
  const q = produzirManual(estado, id, eventos);
  const etapa = ETAPA_POR_ID[id];
  if (q > 0) {
    hud.mostrarFlutuante(`+${formatarNumero(Math.round(q))}`, x, y);
    pulsos[id] = 0.5;
    trabalhadores.pulsar();
  } else {
    hud.mostrarFlutuante(`sem ${ROTULO_ESTOQUE[etapa.entrada]}`, x, y);
  }
  tratarEventos(eventos);
  atualizarHud();
}

function sincronizarCena(instantaneo) {
  for (const etapa of ETAPAS) estacoes.definirNivel(etapa.id, estado.etapas[etapa.id].maquina);
  pilhas.atualizar(estado.estoques);
  torre.definirProgresso(
    estado.andar,
    estado.progressoAndar / tijolosDoAndar(estado.andar),
    tempo,
    instantaneo
  );
}

function atualizarHud() {
  hud.atualizar(estado);
}

function atualizarAtivos(dt) {
  for (const etapa of ETAPAS) {
    pulsos[etapa.id] = Math.max(0, pulsos[etapa.id] - dt);
    const vazao = vazaoEtapa(etapa, estado.etapas[etapa.id]);
    const temEntrada = !etapa.entrada || estado.estoques[etapa.entrada] > 0.001;
    ativos[etapa.id] = (vazao > 0 && temEntrada) || pulsos[etapa.id] > 0;
  }
}

/* ---------- Clique na cena ---------- */

const raycaster = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
let inicioToque = null;

function etapaDoObjeto(obj) {
  for (let o = obj; o; o = o.parent) {
    if (o.userData?.etapa) return o.userData.etapa;
  }
  return null;
}

canvas.addEventListener("pointerdown", (ev) => {
  inicioToque = { x: ev.clientX, y: ev.clientY };
});
canvas.addEventListener("pointerup", (ev) => {
  if (!inicioToque) return;
  const moveu = Math.hypot(ev.clientX - inicioToque.x, ev.clientY - inicioToque.y);
  inicioToque = null;
  if (moveu > 6) return;
  const r = canvas.getBoundingClientRect();
  ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ponteiro, camera);
  const alvos = [estacoes.grupo, torre.grupo, trabalhadores.grupo, pilhas.grupo];
  for (const hit of raycaster.intersectObjects(alvos, true)) {
    if (!hit.object.visible) continue;
    const id = etapaDoObjeto(hit.object);
    if (!id) continue;
    hud.selecionar(id);
    produzirEMostrar(id, ev.clientX, ev.clientY);
    return;
  }
});

/* ---------- Rótulos e câmera ---------- */

const projecao = new THREE.Vector3();
function atualizarRotulos() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  for (const [id, el] of rotulos) {
    const pos = LAYOUT[id].pos;
    const altura = id === "torre" ? torre.alturaTopo + 2.5 : id === "forno" ? 4.5 : 3.4;
    projecao.set(pos.x, altura, pos.z).project(camera);
    const visivel = projecao.z < 1 && Math.abs(projecao.x) < 1.1 && Math.abs(projecao.y) < 1.1;
    el.hidden = !visivel;
    if (!visivel) continue;
    const x = (projecao.x * 0.5 + 0.5) * w;
    const y = (-projecao.y * 0.5 + 0.5) * h;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }
}

const deslocamento = new THREE.Vector3();
function seguirFoco(dt) {
  if (hud.selecionada === "torre") estacoes.foco("torre", torre.alturaPiso, alvoFoco);
  deslocamento.copy(alvoFoco).sub(controles.target).multiplyScalar(Math.min(1, dt * 3));
  if (deslocamento.lengthSq() < 1e-6) return;
  controles.target.add(deslocamento);
  camera.position.add(deslocamento);
}

function redimensionar() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const painel = raizHud.querySelector(".olaria__painel");
  const painelAoLado = w > 720 && painel && !painel.classList.contains("is-recolhido");
  if (painelAoLado) camera.setViewOffset(w, h, painel.offsetWidth / 2, 0, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
raizHud.querySelector("[data-painel-alternar]")?.addEventListener("click", redimensionar);
window.addEventListener("resize", redimensionar);
redimensionar();

/* ---------- Laço principal ---------- */

let acumuladorHud = 0;
let acumuladorSave = 0;
let ultimoReal = performance.now();

function quadro() {
  const agora = performance.now();
  const passouReal = (agora - ultimoReal) / 1000;
  ultimoReal = agora;

  if (passouReal > PAUSA_PARA_SIMULAR_S) {
    const resumo = simularAusencia(estado, passouReal);
    sincronizarCena(true);
    if (resumo && passouReal > PAUSA_PARA_MODAL_S) hud.mostrarAusencia(resumo);
  }

  const dt = Math.min(0.05, passouReal);
  tempo += dt;

  const eventos = [];
  avancar(estado, dt, eventos);
  tratarEventos(eventos);
  atualizarAtivos(dt);
  sincronizarCena(false);

  acumuladorHud += dt;
  if (acumuladorHud >= INTERVALO_HUD_S) {
    acumuladorHud = 0;
    atualizarHud();
  }
  acumuladorSave += dt;
  if (acumuladorSave >= INTERVALO_SAVE_S) {
    acumuladorSave = 0;
    salvar(estado);
  }

  const alturaPiso = torre.alturaPiso;
  torre.animar(tempo);
  estacoes.animar(tempo, { estado, ativos, alturaPiso });
  trabalhadores.atualizar({
    estado,
    ativos,
    selecionada: hud.selecionada,
    alturaTopo: alturaPiso,
    t: tempo,
    dt,
  });

  seguirFoco(dt);
  controles.update();
  sol.position.copy(controles.target).addScaledVector(DIRECAO_SOL, 80);
  sol.target.position.copy(controles.target);

  renderer.render(cena, camera);
  atualizarRotulos();
  requestAnimationFrame(quadro);
}

sincronizarCena(true);
hud.selecionar("barreiro", false);
alvoFoco.copy(ALVO_GERAL);
atualizarHud();
requestAnimationFrame(quadro);

if (resumoAusencia) hud.mostrarAusencia(resumoAusencia);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") salvar(estado);
});

window.addEventListener("pagehide", () => {
  salvar(estado);
  for (const d of [...torre.disposaveis, ...pilhas.disposaveis]) d.dispose?.();
  descartarMateriais();
  renderer.dispose();
});
