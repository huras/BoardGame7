import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { criarAnimadorMixamo } from "./animacao-mixamo.js";
import { PENTEADOS } from "./cabelo.js";
import { criarEstudio } from "./estudio.js";
import { criarManequimLowPoly } from "./malha-manequim.js";
import { criarManequimMasculino } from "./malha-manequim-homem.js";
import { criarChaves } from "./malha-chaves.js";
import { criarPrincesa } from "./malha-princesa.js";
import { EMOCOES, NOMES_EMOCOES, expressaoDe } from "./expressao/rosto-expressivo.js";
import { criarOlharCabeca } from "./expressao/olhar-cabeca.js";
import { PRESETS_SEIOS, PRESET_SEIOS_PADRAO, criarFisicaSeios } from "./fisica-seios.js";
import { PRESETS_GLUTEOS, PRESET_GLUTEOS_PADRAO, criarFisicaGluteos } from "./fisica-gluteos.js";

const canvas = document.querySelector("[data-canvas-manequim]");
const elStatus = document.querySelector("[data-status]");
const botoes = [...document.querySelectorAll("[data-vista]")];
const elCena = document.querySelector(".manequim-lp__cena");
const elLista = document.querySelector("[data-animacao-lista]");
const elArquivo = document.querySelector("[data-animacao-arquivo]");
const elNoLugar = document.querySelector("[data-animacao-no-lugar]");
const elCorpo = document.querySelector("[data-corpo-lista]");
const elCabelo = document.querySelector("[data-cabelo-lista]");
const elPeleSuave = document.querySelector("[data-pele-suave]");
const elRostoForm = document.querySelector("[data-rosto-form]");
const elRostoTexto = document.querySelector("[data-rosto-texto]");
const elRostoEmocao = document.querySelector("[data-rosto-emocao]");
const elRostoVelocidade = document.querySelector("[data-rosto-velocidade]");
const elRostoCursor = document.querySelector("[data-rosto-cursor]");
const elRostoCabeca = document.querySelector("[data-rosto-cabeca]");
const elSeios = document.querySelector("[data-seios-lista]");
const elGluteos = document.querySelector("[data-gluteos-lista]");
const elChacoalhar = document.querySelector("[data-chacoalhar]");

/** Arquivos colocados em assets/mixamo aparecem na lista sem precisar carregar à mão. */
const FBX_DO_PROJETO = import.meta.glob("../../assets/mixamo/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});
const TEXTO_AJUDA = "Arraste para orbitar · scroll para zoom · solte um .fbx do Mixamo aqui";

if (!canvas) {
  throw new Error("Canvas do manequim não encontrado.");
}

const FOV = 24;
const ALVO_CORPO = new THREE.Vector3(0, 0.85, 0);
const ALVO_ROSTO = new THREE.Vector3(0, 1.525, 0);
const POLAR = 1.53;

/** Área que precisa caber no quadro: altura e largura em unidades do modelo. */
const urlEstudio = new URL(location.href);
const pedidoCorpo = urlEstudio.searchParams.get("corpo");
const corpoEstudio = pedidoCorpo === "homem" || pedidoCorpo === "princesa" || pedidoCorpo === "chaves" ? pedidoCorpo : "mulher";
const QUADRO_CORPO = {
  altura: 1.95,
  largura: corpoEstudio === "homem" || corpoEstudio === "chaves" ? 0.96 : corpoEstudio === "princesa" ? 1.04 : 0.86,
};
const QUADRO_ROSTO = { altura: 0.52, largura: 0.42 };

const VISTAS = {
  frente: { azimute: 0, alvo: ALVO_CORPO, quadro: QUADRO_CORPO },
  "tres-quartos": { azimute: 0.65, alvo: ALVO_CORPO, quadro: QUADRO_CORPO },
  perfil: { azimute: Math.PI / 2, alvo: ALVO_CORPO, quadro: QUADRO_CORPO },
  costas: { azimute: Math.PI, alvo: ALVO_CORPO, quadro: QUADRO_CORPO },
  rosto: { azimute: 0.3, alvo: ALVO_ROSTO, quadro: QUADRO_ROSTO },
};
const AZIMUTES_QUATRO = [Math.PI / 2, 0, Math.PI, -Math.PI / 2];

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const cena = new THREE.Scene();
const estudio = criarEstudio();
cena.background = estudio.corFundo;
cena.add(estudio.grupo);

const manequim =
  corpoEstudio === "homem"
    ? criarManequimMasculino()
    : corpoEstudio === "chaves"
      ? criarChaves()
      : corpoEstudio === "princesa"
        ? criarPrincesa()
        : criarManequimLowPoly();
if (elCorpo) elCorpo.value = corpoEstudio;
cena.add(manequim.grupo);
const animador = criarAnimadorMixamo(manequim);
const olharCabeca = criarOlharCabeca(manequim.articulacoes);
const fisicaSeios = criarFisicaSeios(manequim.seios);
const fisicaGluteos = criarFisicaGluteos(manequim.gluteos);
/** Velocidade (m/s) somada ao tecido mole pelo botão: um pulinho para testar sem animação. */
const CHACOALHAO = new THREE.Vector3(0, 0.9, 0.15);
/** Arquivos do projeto ainda não baixados: nome -> url. */
const pendentes = new Map();

const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
const cameraVista = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);

const controles = new OrbitControls(camera, canvas);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enablePan = false;
controles.minDistance = 0.8;
controles.maxDistance = 12;
controles.minPolarAngle = 0.35;
controles.maxPolarAngle = Math.PI * 0.5;

const tamanho = { largura: 1, altura: 1 };
const esferica = new THREE.Spherical();
const desloc = new THREE.Vector3();
const vistaPedida = urlEstudio.searchParams.get("vista");
let vistaAtual = (VISTAS[vistaPedida] || vistaPedida === "quatro") ? vistaPedida : "frente";
let transicao = null;
let cameraMexida = false;

function calcularDistancia(quadro, aspecto) {
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  return Math.max(quadro.altura / 2 / tan, quadro.largura / 2 / (tan * aspecto));
}

function posicionarCamera(cam, alvo, distancia, azimute, polar) {
  desloc.setFromSphericalCoords(distancia, polar, azimute);
  cam.position.copy(alvo).add(desloc);
  cam.lookAt(alvo);
}

function lerCamera() {
  esferica.setFromVector3(desloc.copy(camera.position).sub(controles.target));
  return { azimute: esferica.theta, polar: esferica.phi, distancia: esferica.radius };
}

function menorGiro(de, para) {
  const giro = (para - de) % (Math.PI * 2);
  if (giro > Math.PI) return giro - Math.PI * 2;
  if (giro < -Math.PI) return giro + Math.PI * 2;
  return giro;
}

function escolherVista(nome, imediato = false) {
  vistaAtual = nome;
  cameraMexida = false;
  transicao = null;
  for (const botao of botoes) {
    botao.setAttribute("aria-pressed", String(botao.dataset.vista === nome));
  }
  const quatro = nome === "quatro";
  controles.enabled = !quatro;
  if (elStatus) elStatus.hidden = quatro;
  if (quatro) return;

  const vista = VISTAS[nome];
  const distancia = calcularDistancia(vista.quadro, camera.aspect);
  if (imediato) {
    controles.target.copy(vista.alvo);
    posicionarCamera(camera, vista.alvo, distancia, vista.azimute, POLAR);
    controles.update();
    return;
  }
  const de = lerCamera();
  transicao = {
    inicio: performance.now(),
    de,
    giro: menorGiro(de.azimute, vista.azimute),
    distancia,
    alvoDe: controles.target.clone(),
    alvoPara: vista.alvo,
  };
}

function avancarTransicao(agora) {
  const t = Math.min(1, (agora - transicao.inicio) / 650);
  const f = t * t * (3 - 2 * t);
  const { de, giro, distancia, alvoDe, alvoPara } = transicao;
  controles.target.lerpVectors(alvoDe, alvoPara, f);
  posicionarCamera(
    camera,
    controles.target,
    THREE.MathUtils.lerp(de.distancia, distancia, f),
    de.azimute + giro * f,
    THREE.MathUtils.lerp(de.polar, POLAR, f),
  );
  if (t >= 1) transicao = null;
}

function redimensionar() {
  const ret = canvas.getBoundingClientRect();
  tamanho.largura = Math.max(1, Math.floor(ret.width));
  tamanho.altura = Math.max(1, Math.floor(ret.height));
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(tamanho.largura, tamanho.altura, false);
  camera.aspect = tamanho.largura / tamanho.altura;
  camera.updateProjectionMatrix();
  if (!cameraMexida) escolherVista(vistaAtual, true);
  renderizar();
}

function renderizarUnica() {
  estudio.grupo.rotation.y = lerCamera().azimute;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, tamanho.largura, tamanho.altura);
  renderer.render(cena, camera);
}

function renderizarQuatro() {
  const colunas = tamanho.largura / tamanho.altura > 1 ? 4 : 2;
  const linhas = 4 / colunas;
  const w = Math.ceil(tamanho.largura / colunas);
  const h = Math.ceil(tamanho.altura / linhas);
  cameraVista.aspect = w / h;
  cameraVista.updateProjectionMatrix();
  const distancia = calcularDistancia(QUADRO_CORPO, cameraVista.aspect);
  renderer.setScissorTest(true);
  AZIMUTES_QUATRO.forEach((azimute, i) => {
    const x = (i % colunas) * w;
    const y = (linhas - 1 - Math.floor(i / colunas)) * h;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    estudio.grupo.rotation.y = azimute;
    posicionarCamera(cameraVista, ALVO_CORPO, distancia, azimute, POLAR);
    renderer.render(cena, cameraVista);
  });
}

function renderizar() {
  if (vistaAtual === "quatro") renderizarQuatro();
  else renderizarUnica();
}

for (const botao of botoes) {
  botao.addEventListener("click", () => escolherVista(botao.dataset.vista));
}
controles.addEventListener("start", () => {
  cameraMexida = true;
  transicao = null;
});

const observador = new ResizeObserver(redimensionar);
observador.observe(canvas.parentElement ?? canvas);
redimensionar();

function avisar(texto) {
  if (elStatus) elStatus.textContent = texto;
}

function adicionarOpcao(nome) {
  if ([...elLista.options].some((o) => o.value === nome)) return;
  elLista.add(new Option(nome, nome));
}

async function escolherAnimacao(nome) {
  elLista.value = nome;
  try {
    if (nome && !animador.tem(nome)) {
      avisar(`Carregando ${nome}…`);
      await animador.adicionarUrl(pendentes.get(nome), nome);
    }
    animador.tocar(nome);
    avisar(nome ? `Tocando ${nome}` : TEXTO_AJUDA);
  } catch (erro) {
    animador.parar();
    elLista.value = "";
    avisar(erro.message);
  }
}

async function carregarArquivos(arquivos) {
  let ultimo = "";
  for (const arquivo of arquivos) {
    if (!/\.fbx$/i.test(arquivo.name)) continue;
    try {
      avisar(`Lendo ${arquivo.name}…`);
      const { nome } = await animador.adicionarArquivo(arquivo);
      adicionarOpcao(nome);
      ultimo = nome;
    } catch (erro) {
      avisar(erro.message);
    }
  }
  if (ultimo) await escolherAnimacao(ultimo);
}

for (const [caminho, url] of Object.entries(FBX_DO_PROJETO)) {
  const nome = caminho.split("/").pop().replace(/\.fbx$/i, "");
  pendentes.set(nome, url);
  adicionarOpcao(nome);
}

for (const { id, nome } of PENTEADOS) elCabelo.add(new Option(nome, id));
elCabelo.value = manequim.cabeloPadrao;
elCabelo.addEventListener("change", () => manequim.trocarCabelo(elCabelo.value));
elCorpo?.addEventListener("change", () => {
  urlEstudio.searchParams.set("corpo", elCorpo.value);
  location.assign(urlEstudio);
});
if (corpoEstudio === "homem" || corpoEstudio === "princesa" || corpoEstudio === "chaves") {
  const campoSeios = elSeios?.closest("label");
  if (campoSeios) campoSeios.hidden = true;
}
if (corpoEstudio === "homem" || corpoEstudio === "chaves") {
  const campoGluteos = elGluteos?.closest("label");
  if (campoGluteos) campoGluteos.hidden = true;
}
if (corpoEstudio === "princesa" || corpoEstudio === "chaves") {
  const campoGluteos = elGluteos?.closest("label");
  if (campoGluteos) campoGluteos.hidden = true;
  if (elChacoalhar) elChacoalhar.hidden = true;
  const campoCabelo = elCabelo?.closest("label");
  if (campoCabelo) campoCabelo.hidden = true;
}
elPeleSuave.addEventListener("change", () => manequim.definirSuave(elPeleSuave.checked));

elLista.addEventListener("change", () => escolherAnimacao(elLista.value));
elArquivo.addEventListener("change", () => {
  carregarArquivos([...elArquivo.files]);
  elArquivo.value = "";
});
elNoLugar.addEventListener("change", () => animador.definirNoLugar(elNoLugar.checked));
elCena.addEventListener("dragover", (evento) => {
  evento.preventDefault();
  elCena.classList.add("manequim-lp__cena--soltando");
});
elCena.addEventListener("dragleave", () => {
  elCena.classList.remove("manequim-lp__cena--soltando");
});
elCena.addEventListener("drop", (evento) => {
  evento.preventDefault();
  elCena.classList.remove("manequim-lp__cena--soltando");
  carregarArquivos([...(evento.dataTransfer?.files ?? [])]);
});

/* ---------- rosto ---------- */

const ponteiro = { ndc: new THREE.Vector2(), ativo: false };
const raioPonteiro = new THREE.Raycaster();
const pontoOlhar = new THREE.Vector3();
const posicaoCabeca = new THREE.Vector3();
let ultimoStatusFala = "";

const emocaoInicial = manequim.rosto.emocao;
if (!EMOCOES[emocaoInicial]) elRostoEmocao.add(new Option(expressaoDe(emocaoInicial).rotulo, emocaoInicial));
for (const nome of NOMES_EMOCOES) elRostoEmocao.add(new Option(EMOCOES[nome].rotulo, nome));
elRostoEmocao.value = emocaoInicial;
elRostoEmocao.addEventListener("change", () => manequim.rosto.definirEmocao(elRostoEmocao.value));
elRostoCursor.addEventListener("change", () => manequim.rosto.definirSeguirCursor(elRostoCursor.checked));
elRostoCabeca.addEventListener("change", () => manequim.rosto.definirCabecaAcompanha(elRostoCabeca.checked));
for (const [id, { rotulo }] of Object.entries(PRESETS_SEIOS)) elSeios.add(new Option(rotulo, id));
elSeios.value = PRESET_SEIOS_PADRAO;
elSeios.addEventListener("change", () => fisicaSeios.definirPreset(elSeios.value));
for (const [id, { rotulo }] of Object.entries(PRESETS_GLUTEOS)) elGluteos.add(new Option(rotulo, id));
elGluteos.value = PRESET_GLUTEOS_PADRAO;
elGluteos.addEventListener("change", () => fisicaGluteos.definirPreset(elGluteos.value));
elChacoalhar.addEventListener("click", () => {
  fisicaSeios.empurrar(CHACOALHAO);
  fisicaGluteos.empurrar(CHACOALHAO);
});
elRostoForm.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const texto = elRostoTexto.value.trim();
  if (texto) manequim.rosto.falar(texto, { velocidade: Number(elRostoVelocidade.value) });
});

canvas.addEventListener("pointermove", (evento) => {
  const ret = canvas.getBoundingClientRect();
  ponteiro.ndc.set(
    ((evento.clientX - ret.left) / ret.width) * 2 - 1,
    -((evento.clientY - ret.top) / ret.height) * 2 + 1,
  );
  ponteiro.ativo = true;
});
canvas.addEventListener("pointerleave", () => {
  ponteiro.ativo = false;
});

/** O alvo fica no raio do cursor a 60% da distância da câmera até a cabeça: com o cursor no rosto, ela encara a câmera. */
function atualizarAlvoOlhar() {
  if (!ponteiro.ativo || vistaAtual === "quatro") {
    manequim.rosto.definirAlvoOlhar(null);
    return;
  }
  manequim.articulacoes.Head.getWorldPosition(posicaoCabeca);
  raioPonteiro.setFromCamera(ponteiro.ndc, camera);
  const distancia = camera.position.distanceTo(posicaoCabeca) * 0.6;
  pontoOlhar.copy(raioPonteiro.ray.direction).multiplyScalar(distancia).add(raioPonteiro.ray.origin);
  manequim.rosto.definirAlvoOlhar(olharCabeca.medirAlvo(pontoOlhar));
}

function atualizarStatusFala(fala) {
  const texto = fala.falando ? `Falando · visema ${fala.visemaAtual}` : "";
  if (texto === ultimoStatusFala) return;
  if (!texto && ultimoStatusFala) avisar(TEXTO_AJUDA);
  else if (texto) avisar(texto);
  ultimoStatusFala = texto;
}

let idQuadro = 0;
let ultimoQuadro = performance.now();
function quadro(agora) {
  const dt = Math.min(0.1, (agora - ultimoQuadro) / 1000);
  ultimoQuadro = agora;
  olharCabeca.desfazer();
  animador.atualizar(dt);
  fisicaSeios.atualizar(dt);
  fisicaGluteos.atualizar(dt);
  manequim.cabelo?.atualizar?.(dt);
  if (vistaAtual !== "quatro") {
    if (transicao) avancarTransicao(agora);
    controles.update();
  }
  atualizarAlvoOlhar();
  const estadoRosto = manequim.rosto.atualizar(dt);
  olharCabeca.aplicar(estadoRosto.cabeca);
  atualizarStatusFala(estadoRosto.fala);
  renderizar();
  idQuadro = requestAnimationFrame(quadro);
}
idQuadro = requestAnimationFrame(quadro);

avisar(TEXTO_AJUDA);
if (import.meta.env.DEV) window.__manequim = { ...manequim, fisicaSeios, fisicaGluteos };

window.addEventListener("pagehide", (evento) => {
  if (evento.persisted) return;
  cancelAnimationFrame(idQuadro);
  observador.disconnect();
  controles.dispose();
  for (const d of [...manequim.disposaveis, ...estudio.disposaveis]) d.dispose();
  renderer.dispose();
});
