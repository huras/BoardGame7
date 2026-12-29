import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { criarBabel, ALTURA_NIVEL, RAIO_BASE_BABEL, ANGULO_PORTAO_BABEL } from "./babel.js";
import { raioLajeExterno, raioNivel, nivelComFolga } from "./geometria-babel.js";
import { criarJogador } from "./jogador.js";
import { criarRetornos } from "./retorno.js";
import { criarEntradaJogador } from "./entrada-jogador.js";
import { criarItens } from "./itens-torre.js";
import { criarCombatentes } from "./combatentes.js";
import { criarHudCombate } from "./hud-combate.js";
import { criarVooCamera } from "./camera-transicao.js";
import { PAPEL } from "./construtores.js";
import { CATEGORIA, LISTA_CATEGORIAS, nivelMaisProximo, alturaDaCategoria, dicaDaCategoria } from "./catalogo-pessoas.js";
import { criarSavana } from "../torre-infinita/savana.js";
import { criarParedao } from "./cenario/paredao-canion.js";
import { raioParedao, fatorPassagem, LARGURA_RAMPA_PAREDAO, ALTURA_RAMPA_PAREDAO } from "./cenario/forma-paredao.js";
import { ZONA_CIDADE } from "./cidade/layout-cidade.js";
import { criarCeu, instalarNevoaCeu, registrarNevoaNaCena } from "../torre-infinita/ceu.js";
import { iniciarFisica } from "./fisica/mundo-fisico.js";
import { criarColisores } from "./fisica/colisores-torre.js";
import { atualizarCargas } from "./fisica/cargas-moveis.js";
import { criarDepuracaoFisica } from "./fisica/depuracao-fisica.js";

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

const camera = new THREE.PerspectiveCamera(50, 1, 1, 6000);
camera.position.set(330, 14, 420);

const ALTURA_FOCO_MIN = 45;
const DISTANCIA_MIN_FACHADA = 70;
const FOLGA_CAMERA_BAIXA = 15;
const ALCANCE_CAMERA_ABAIXO = 250;

function distanciaMinima(alturaFoco) {
  const nivelMaisLargo = Math.max(0, (alturaFoco - ALCANCE_CAMERA_ABAIXO) / ALTURA_NIVEL);
  const raio = raioLajeExterno(nivelMaisLargo);
  return Math.max(raio + DISTANCIA_MIN_FACHADA, (raio + FOLGA_CAMERA_BAIXA) / Math.sin(controles.maxPolarAngle));
}
const controles = new OrbitControls(camera, canvas);
controles.target.set(0, ALTURA_FOCO_MIN, 0);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enablePan = false;
controles.minDistance = 280;
controles.maxDistance = 1200;
controles.minPolarAngle = Math.PI * 0.22;
controles.maxPolarAngle = Math.PI * 0.8;
controles.update();

const direcaoSol = new THREE.Vector3(-0.75, 0.32, 0.45).normalize();

cena.add(new THREE.HemisphereLight(0xffd6b0, 0x4a3420, 0.95));

const sol = new THREE.DirectionalLight(0xffc890, 2.6);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
sol.shadow.camera.near = 10;
sol.shadow.camera.far = 1400;
cena.add(sol, sol.target);

const contraLuz = new THREE.DirectionalLight(0x8aa8ff, 0.45);
contraLuz.position.set(30, 20, -40);
cena.add(contraLuz);

const savana = criarSavana({
  raioBase: RAIO_BASE_BABEL,
  anguloTrilha: ANGULO_PORTAO_BABEL,
  larguraTrilha: 4,
  folgaPatio: 14,
  alturaAbutres: 3,
  tamanhoTerreno: 5200,
  raioPlano: ZONA_CIDADE.raioMax + 12,
  zonaCidade: ZONA_CIDADE,
  mesetas: false,
  texturaDetalhada: true,
  segmentosTerreno: 360,
  rampaParedao: {
    raioEm: raioParedao,
    fatorEm: fatorPassagem,
    largura: LARGURA_RAMPA_PAREDAO,
    altura: ALTURA_RAMPA_PAREDAO,
  },
});
cena.add(savana.grupo);

const paredao = criarParedao();
cena.add(paredao.grupo);

const babel = criarBabel();
cena.add(babel.grupo);

await iniciarFisica();
const colisores = criarColisores({ terreno: savana.terreno });
const depuracaoFisica = criarDepuracaoFisica(cena);
const corposComColisao = [];
const barrasDeVida = [];

const ceu = criarCeu(cena, direcaoSol, {
  raioCeu: 4500,
  densidadeTerra: 0.0016,
  densidadeAlto: 0.0025,
  faixaDensidade: [500, 1500],
  faixaNoite: [700, 4000],
  totalNuvens: 260,
  alturaNuvens: [430, 560],
  raioNuvens: [170, 2300],
  larguraNuvens: [200, 480],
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
  if (["w", "s", "a", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
    teclas.add(k);
    ev.preventDefault();
  }
  if (k === " " || k === "c" || k === "control") teclas.add(k);
  if (k === "shift") rapido = true;
  if (!jogador.ativo) return;
  if (k === "escape" && !entrada.travado && !entrada.soltouAgora()) sairDoConstrutor({ voar: true });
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
    botao.addEventListener("click", () => {
      sairDoConstrutor();
      alternarAutoSubida(!autoSubida);
    });
  } else if (acao === "terreo") {
    botao.addEventListener("click", () => {
      sairDoConstrutor();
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
  if (dir === 0 && autoSubida) dir = 0.5;
  return dir;
}

const retornos = criarRetornos({ construtores: babel.construtores, camera });
const entrada = criarEntradaJogador(canvas);
const itens = criarItens({ grupo: babel.grupo, disposaveis: babel.disposaveis });
const combatentes = criarCombatentes({ construtores: babel.construtores, retornos, itens });
const jogador = criarJogador({
  camera,
  construtores: babel.construtores,
  grupo: babel.grupo,
  matBloco: babel.matTijolo,
  disposaveis: babel.disposaveis,
  entrada,
  itens,
  combatentes,
});
combatentes.ligarJogador({
  get ativo() {
    return jogador.ativo;
  },
  posicao: jogador.posicao,
  receberGolpe: jogador.receberGolpe,
});
const hud = criarHudCombate({ camera, canvas });
const TEXTO_STATUS = "Os construtores nunca terminaram o topo · clique em alguém para controlar";
const TEXTO_JOGADOR =
  "WASD anda · Shift corre · mouse olha · clique golpeia · direito defende · meio trava alvo · Espaço pula (com alvo, esquiva) · F voa (Espaço sobe, C desce, Shift turbo) · E pega · G larga · Esc sai";
const LIMIAR_CLIQUE_PX = 6;
const LIMIAR_CLIQUE_MS = 400;
const NEAR_ORBITAL = camera.near;
const NEAR_JOGADOR = 0.15;
const SOMBRA_ORBITAL = 320;
const SOMBRA_JOGADOR = 70;
let inicioClique = null;
let cameraAntes = null;

/**
 * Enquadra a sombra do sol e escala os vieses pelo tamanho do texel: viés
 * fixo grande descola a sombra do ponto de contato (pés, base das casas).
 */
function ajustarSombra(meia) {
  const c = sol.shadow.camera;
  c.left = c.bottom = -meia;
  c.right = c.top = meia;
  c.updateProjectionMatrix();
  const texel = (meia * 2) / sol.shadow.mapSize.x;
  sol.shadow.normalBias = texel * 0.9;
  sol.shadow.bias = -(texel * 0.25) / (c.far - c.near);
}
ajustarSombra(SOMBRA_ORBITAL);

const voo = criarVooCamera(camera, { elVeu: document.querySelector("[data-veu]") });
const atores = [];
/** Enquadramento orbital para onde a câmera voa ao sair (Esc). */
const saida = { ativa: false, posicao: new THREE.Vector3(), alvo: new THREE.Vector3() };

function definirNear(near) {
  camera.near = near;
  camera.updateProjectionMatrix();
}

/** Assume `pessoa`: a câmera voa até ela, e quem estava sob controle volta ao lugar. */
function controlarConstrutor(pessoa) {
  pedidoPendente = null;
  if (pessoa.papel === PAPEL.JOGADOR) return;
  if (combatentes.morto(pessoa.chave)) {
    avisar("Essa pessoa morreu · escolha outra");
    return;
  }
  let retomada = null;
  if (pessoa.papel === PAPEL.RETORNO) retomada = retornos.retomar(pessoa.chave);
  else if (pessoa.papel === PAPEL.COMBATE) retomada = combatentes.retomar(pessoa.chave);
  let olharDe;
  if (voo.ativo) olharDe = voo.alvo.clone();
  else if (jogador.ativo) olharDe = jogador.olhos.clone();
  else olharDe = controles.target.clone();
  if (jogador.ativo) {
    retornos.adicionar(jogador.soltar());
  } else {
    if (!saida.ativa) cameraAntes = { posicao: camera.position.clone(), alvo: controles.target.clone() };
    saida.ativa = false;
    alternarAutoSubida(false);
    controles.enabled = false;
    if (elStatus) elStatus.textContent = TEXTO_JOGADOR;
  }
  colisores.garantirArredor(pessoa.x, pessoa.y, pessoa.z);
  jogador.assumir(pessoa, retomada);
  entrada.habilitar(true);
  entrada.travarMouse();
  const duracao = voo.iniciar(olharDe, jogador.cameraAlvo, jogador.olhos, {
    aoTerminar: () => {
      definirNear(NEAR_JOGADOR);
      ajustarSombra(SOMBRA_JOGADOR);
      jogador.assumirCamera();
    },
  });
  jogador.atrasar(duracao * 0.45);
}

const deslocamentoOrbita = new THREE.Vector3();
/** Ao sair, a câmera fica acima do foco: o voo só sobe depois de se afastar da fachada. */
const POLAR_MAXIMO_SAIDA = Math.PI * 0.42;

/**
 * Enquadramento orbital ao sair de quem estava em (x, z): inclinação (sempre
 * de cima) e distância de antes, mas do lado da torre onde a pessoa está e
 * nunca mais perto que o mínimo dessa altura, para o voo de volta não cruzar a torre.
 */
function enquadrarSaida(alturaFoco, x, z) {
  const antes = cameraAntes ?? { posicao: camera.position, alvo: controles.target };
  deslocamentoOrbita.subVectors(antes.posicao, antes.alvo);
  const distanciaAntes = Math.max(1, deslocamentoOrbita.length());
  const polar = THREE.MathUtils.clamp(
    Math.acos(THREE.MathUtils.clamp(deslocamentoOrbita.y / distanciaAntes, -1, 1)),
    controles.minPolarAngle,
    POLAR_MAXIMO_SAIDA,
  );
  const distancia = THREE.MathUtils.clamp(distanciaAntes, distanciaMinima(alturaFoco), controles.maxDistance);
  const azimute = Math.hypot(x, z) > 1 ? Math.atan2(x, z) : Math.atan2(deslocamentoOrbita.x, deslocamentoOrbita.z);
  const horizontal = Math.sin(polar) * distancia;
  saida.alvo.set(0, alturaFoco, 0);
  saida.posicao.set(Math.sin(azimute) * horizontal, alturaFoco + Math.cos(polar) * distancia, Math.cos(azimute) * horizontal);
  if (saida.posicao.y < 2) saida.posicao.y = 2;
}

/**
 * Larga a pessoa (ela volta sozinha ao lugar) e devolve a câmera orbital.
 * Com `voar`, a câmera volta num voo; sem, salta (quem chama vai mover a câmera em seguida).
 */
function sairDoConstrutor({ voar = false } = {}) {
  pedidoPendente = null;
  if (!jogador.ativo) {
    if (saida.ativa && !voar) concluirSaida();
    return;
  }
  const olharDe = voo.ativo ? voo.alvo.clone() : jogador.olhos.clone();
  const altura = jogador.posicao.y;
  entrada.habilitar(false);
  combatentes.acalmar();
  retornos.adicionar(jogador.soltar());
  const novoAlvo = Math.max(ALTURA_FOCO_MIN, altura);
  enquadrarSaida(novoAlvo, jogador.posicao.x, jogador.posicao.z);
  controles.target.copy(saida.alvo);
  if (elStatus) elStatus.textContent = TEXTO_STATUS;
  saida.ativa = true;
  if (voar) voo.iniciar(olharDe, saida.posicao, saida.alvo, { aoTerminar: concluirSaida });
  else concluirSaida();
}

function concluirSaida() {
  voo.cancelar();
  saida.ativa = false;
  camera.position.copy(saida.posicao);
  camera.lookAt(saida.alvo);
  controles.enabled = true;
  definirNear(NEAR_ORBITAL);
  ajustarSombra(SOMBRA_ORBITAL);
}

canvas.addEventListener("pointerdown", (ev) => {
  inicioClique = ev.button === 0 ? { x: ev.clientX, y: ev.clientY, t: performance.now() } : null;
});
canvas.addEventListener("pointerup", (ev) => {
  if (!inicioClique) return;
  const moveu = Math.hypot(ev.clientX - inicioClique.x, ev.clientY - inicioClique.y);
  const demorou = performance.now() - inicioClique.t;
  inicioClique = null;
  if (entrada.travado) return;
  if (moveu > LIMIAR_CLIQUE_PX || demorou > LIMIAR_CLIQUE_MS) return;
  const rect = canvas.getBoundingClientRect();
  const pessoa = babel.construtores.escolherPessoa(
    ev.clientX - rect.left, ev.clientY - rect.top, camera, rect.width, rect.height,
  );
  if (pessoa) controlarConstrutor(pessoa);
  else if (jogador.ativo) entrada.travarMouse();
});

const INTERVALO_LISTA_MS = 500;
const ITENS_POR_GRUPO_MAX = 120;
const PRAZO_PEDIDO_S = 3;
const AFASTAMENTO_PEDIDO = 40;
const elListaAlternar = document.querySelector("[data-lista-alternar]");
const elListaCorpo = document.querySelector("[data-lista-corpo]");
const gruposLista = new Map();
let ultimaLista = 0;
let pedidoPendente = null;

function montarLista() {
  if (!elListaCorpo) return;
  let interiorAnterior = null;
  for (const cat of LISTA_CATEGORIAS) {
    if (cat.interior !== interiorAnterior) {
      interiorAnterior = cat.interior;
      const sub = document.createElement("p");
      sub.className = "torre-inf__lista-subtitulo";
      sub.textContent = cat.interior ? "Interior" : "Exterior";
      elListaCorpo.append(sub);
    }
    const detalhes = document.createElement("details");
    detalhes.className = "torre-inf__grupo";
    const resumo = document.createElement("summary");
    const rotulo = document.createElement("span");
    rotulo.textContent = cat.rotulo;
    const total = document.createElement("span");
    total.className = "torre-inf__grupo-total";
    resumo.append(rotulo, total);
    const itens = document.createElement("div");
    itens.className = "torre-inf__grupo-itens";
    detalhes.append(resumo, itens);
    elListaCorpo.append(detalhes);
    const grupo = { cat, detalhes, total, itens, pessoas: [], assinatura: null };
    gruposLista.set(cat.id, grupo);
    detalhes.addEventListener("toggle", () => {
      grupo.assinatura = null;
      if (detalhes.open) desenharItens(grupo);
    });
  }
}

function desenharItens(grupo) {
  const assinatura = grupo.pessoas.map((p) => p.chave).join(",");
  if (assinatura === grupo.assinatura) return;
  grupo.assinatura = assinatura;
  const fragmento = document.createDocumentFragment();
  let nivelAnterior = -1;
  let ordem = 0;
  for (const p of grupo.pessoas.slice(0, ITENS_POR_GRUPO_MAX)) {
    ordem = p.nivel === nivelAnterior ? ordem + 1 : 1;
    nivelAnterior = p.nivel;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "torre-inf__pessoa";
    botao.dataset.chave = String(p.chave);
    botao.textContent = `Nível ${formatador.format(p.nivel)} · #${ordem}`;
    fragmento.append(botao);
  }
  if (grupo.pessoas.length > ITENS_POR_GRUPO_MAX) {
    const mais = document.createElement("p");
    mais.className = "torre-inf__grupo-mais";
    mais.textContent = `+${formatador.format(grupo.pessoas.length - ITENS_POR_GRUPO_MAX)} mais`;
    fragmento.append(mais);
  }
  const ir = document.createElement("button");
  ir.type = "button";
  ir.className = "torre-inf__ir";
  ir.dataset.irCategoria = String(grupo.cat.id);
  ir.textContent = "Ir ao mais próximo";
  fragmento.append(ir);
  grupo.itens.replaceChildren(fragmento);
}

function atualizarLista() {
  for (const grupo of gruposLista.values()) grupo.pessoas = [];
  for (const p of babel.construtores.listarPessoas()) gruposLista.get(p.categoria)?.pessoas.push(p);
  for (const grupo of gruposLista.values()) {
    grupo.pessoas.sort((a, b) => a.nivel - b.nivel || a.chave - b.chave);
    grupo.total.textContent = formatador.format(grupo.pessoas.length);
    grupo.detalhes.classList.toggle("torre-inf__grupo--vazio", grupo.pessoas.length === 0);
    if (grupo.detalhes.open) desenharItens(grupo);
  }
}

function avisar(texto) {
  if (elStatus) elStatus.textContent = texto;
}

function irParaCategoria(idCategoria) {
  const cat = LISTA_CATEGORIAS.find((c) => c.id === idCategoria);
  if (!cat) return;
  const alturaAtual = jogador.ativo ? jogador.posicao.y : controles.target.y;
  const nivel = nivelMaisProximo(cat.id, Math.max(0, Math.floor(alturaAtual / ALTURA_NIVEL)));
  if (nivel < 0) {
    avisar(`Nenhum lugar de ${cat.rotulo} por perto`);
    return;
  }
  sairDoConstrutor();
  alternarAutoSubida(false);
  const alvoY = alturaDaCategoria(cat.id, nivel) + 4;
  moverFoco(alvoY - controles.target.y);
  const dica = dicaDaCategoria(cat.id, Math.atan2(camera.position.x, camera.position.z));
  const naTrilha = cat.id === CATEGORIA.CARAVANA;
  let dx = naTrilha ? Math.sin(ANGULO_PORTAO_BABEL) : camera.position.x - controles.target.x;
  let dz = naTrilha ? Math.cos(ANGULO_PORTAO_BABEL) : camera.position.z - controles.target.z;
  if (dica) {
    dx = Math.sin(dica.angulo);
    dz = Math.cos(dica.angulo);
  }
  const horizontal = Math.max(1e-3, Math.hypot(dx, dz));
  const raio = (dica ? dica.raio : raioNivel(nivel)) + AFASTAMENTO_PEDIDO;
  camera.position.set((dx / horizontal) * raio, alvoY + (dica ? 22 : 6), (dz / horizontal) * raio);
  camera.lookAt(controles.target);
  pedidoPendente = { categoria: cat.id, nivel, prazo: tempo + PRAZO_PEDIDO_S, rotulo: cat.rotulo };
  avisar(`Indo até ${cat.rotulo} · Nível ${formatador.format(nivel)}…`);
}

function atenderPedido() {
  if (!pedidoPendente) return;
  const pessoa = babel.construtores.pessoaDaCategoria(pedidoPendente.categoria, pedidoPendente.nivel, camera.position);
  if (pessoa) {
    pedidoPendente = null;
    controlarConstrutor(pessoa);
    return;
  }
  if (tempo > pedidoPendente.prazo) {
    avisar(`Ninguém em ${pedidoPendente.rotulo} apareceu no Nível ${formatador.format(pedidoPendente.nivel)}`);
    pedidoPendente = null;
  }
}

elListaCorpo?.addEventListener("click", (ev) => {
  const alvo = ev.target.closest("button");
  if (!alvo) return;
  if (alvo.dataset.irCategoria) {
    irParaCategoria(Number(alvo.dataset.irCategoria));
    return;
  }
  if (alvo.dataset.chave) {
    const pessoa = babel.construtores.pessoaPorChave(Number(alvo.dataset.chave));
    if (pessoa) controlarConstrutor(pessoa);
    else avisar("Essa pessoa saiu de vista · escolha outra");
  }
});

elListaAlternar?.addEventListener("click", () => {
  const aberto = elListaAlternar.getAttribute("aria-expanded") === "true";
  elListaAlternar.setAttribute("aria-expanded", String(!aberto));
});

montarLista();

const formatador = new Intl.NumberFormat("pt-BR");
let ultimoTextoNivel = "";
let ultimoTextoAltura = "";
let nivelPainel = -1;

function atualizarPainel(alturaFoco) {
  nivelPainel = nivelComFolga(alturaFoco, nivelPainel);
  const texto = nivelPainel === 0 ? "Base" : `Nível ${formatador.format(nivelPainel)}`;
  if (texto !== ultimoTextoNivel) {
    ultimoTextoNivel = texto;
    if (elAndar) elAndar.textContent = texto;
  }
  const altura = `${formatador.format(Math.max(0, Math.round(alturaFoco)))} m`;
  if (altura !== ultimoTextoAltura) {
    ultimoTextoAltura = altura;
    if (elAltura) elAltura.textContent = altura;
  }
}

function entradaJogador() {
  return {
    frente: teclas.has("w") || teclas.has("arrowup"),
    tras: teclas.has("s") || teclas.has("arrowdown"),
    esquerda: teclas.has("a") || teclas.has("arrowleft"),
    direita: teclas.has("d") || teclas.has("arrowright"),
    correr: rapido,
    subir: teclas.has(" "),
    descer: teclas.has("c") || teclas.has("control"),
  };
}

const relogio = new THREE.Clock();
const foco = new THREE.Vector3();
let tempo = 0;

function quadro() {
  const dt = Math.min(0.05, relogio.getDelta());
  tempo += dt;

  corposComColisao.length = 0;
  if (jogador.ativo) corposComColisao.push(jogador.posicao);
  combatentes.corpos(corposComColisao);
  colisores.atualizar(retornos.corpos(corposComColisao));
  atualizarCargas(tempo, corposComColisao);
  retornos.atualizar(dt, tempo);
  if (jogador.ativo) {
    jogador.atualizar(dt, entradaJogador());
    if (voo.ativo) voo.atualizar(dt, jogador.cameraAlvo, jogador.olhos);
    else jogador.aplicarCamera(dt);
    foco.copy(jogador.posicao);
  } else if (saida.ativa) {
    jogador.atualizar(dt, null);
    voo.atualizar(dt, saida.posicao, saida.alvo);
    foco.copy(voo.ativo ? voo.alvo : saida.alvo);
  } else if (pedidoPendente) {
    jogador.atualizar(dt, null);
    foco.copy(controles.target);
  } else {
    jogador.atualizar(dt, null);
    const dir = direcaoSubida();
    if (dir !== 0) {
      const velocidade = (rapido ? 400 : 60) * dir;
      moverFoco(velocidade * dt);
    }
    controles.minDistance = distanciaMinima(controles.target.y);
    controles.update();
    if (camera.position.y < 2) camera.position.y = 2;
    foco.copy(controles.target);
  }

  if (voo.ativo) ajustarSombra(THREE.MathUtils.clamp(voo.distancia * 0.9, SOMBRA_JOGADOR, SOMBRA_ORBITAL));
  combatentes.atualizar(dt);
  itens.atualizar(jogador.ativo ? jogador.posicao : null);
  atores.length = 0;
  const atorJogador = jogador.ator;
  if (atorJogador) atores.push(atorJogador);
  babel.construtores.definirAtores(combatentes.atores(retornos.atores(atores)));
  hud.atualizar(jogador, entrada.travado, combatentes.barrasDeVida(barrasDeVida));

  const noite = ceu.atualizar(camera);
  babel.atualizar(foco.y, camera.position);
  babel.animar(tempo, noite, jogador.ativo ? jogador.posicao : camera.position);
  savana.animar(tempo);
  paredao.animar(tempo);
  atenderPedido();
  if (tempo * 1000 - ultimaLista > INTERVALO_LISTA_MS) {
    ultimaLista = tempo * 1000;
    atualizarLista();
  }

  sol.position.copy(foco).addScaledVector(direcaoSol, 700);
  sol.target.position.copy(foco);
  sol.color.copy(corSolTerra).lerp(corSolNoite, noite);
  sol.intensity = THREE.MathUtils.lerp(2.6, 1.2, noite);

  atualizarPainel(foco.y);
  depuracaoFisica.atualizar();
  renderer.render(cena, camera);
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);

if (elStatus) {
  elStatus.textContent = TEXTO_STATUS;
}

window.addEventListener("pagehide", () => {
  for (const d of [...babel.disposaveis, ...savana.disposaveis, ...paredao.disposaveis, ...ceu.disposaveis]) {
    if (d.dispose) d.dispose();
  }
  renderer.dispose();
});
