import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { criarAnimadorMixamo } from "../js/manequim-lowpoly/animacao-mixamo.js";
import { PENTEADOS } from "../js/manequim-lowpoly/cabelo.js";
import { criarEstudio } from "../js/manequim-lowpoly/estudio.js";
import { criarManequimLowPoly } from "../js/manequim-lowpoly/malha-manequim.js";
import { PRESETS_SEIOS, PRESET_SEIOS_PADRAO, criarFisicaSeios } from "../js/manequim-lowpoly/fisica-seios.js";
import { PRESETS_GLUTEOS, PRESET_GLUTEOS_PADRAO, criarFisicaGluteos } from "../js/manequim-lowpoly/fisica-gluteos.js";
import { CORPOS, carregarCorpo as carregarCorpoReferencia, corposCarregados, encaixarCabeca } from "./corpos-referencia.js";

const LARGURA = 1000;
const ALTURA = 680;
const tela = document.querySelector("[data-tela]");
const renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true });
renderer.setSize(LARGURA, ALTURA);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;

const cena = new THREE.Scene();
const estudio = criarEstudio();
cena.background = estudio.corFundo;
cena.add(estudio.grupo);

/* ---------- nossa cabeça ---------- */

const manequim = criarManequimLowPoly();
const cabeca = manequim.articulacoes.Head;
cena.add(manequim.grupo);
manequim.grupo.updateMatrixWorld(true);
const animadorManequim = criarAnimadorMixamo(manequim);
const pescocoManequim = cabeca.parent;
const encaixeManequim = {
  posicao: cabeca.position.clone(),
  giro: cabeca.quaternion.clone(),
  escala: cabeca.scale.clone(),
};
const pecasPele = [];
cabeca.traverse((o) => {
  if (o.isMesh && o.material.vertexColors && !o.material.transparent) pecasPele.push(o);
});
const matPele = pecasPele[0].material;
const corPeleManequim = new THREE.Color(0xe3c0aa);

/** Corpo de referência na cena, escondido até ser escolhido, com o animador próprio. */
async function carregarCorpo(id) {
  const corpo = await carregarCorpoReferencia(id, {
    presetSeios: elSeios.value,
    presetGluteos: elGluteos.value,
    corPeleBase: corPeleManequim,
  });
  if (!corpo.animador) {
    corpo.grupo.visible = false;
    cena.add(corpo.grupo);
    corpo.animador = criarAnimadorMixamo(corpo, { manterRepouso: corpo.manterRepouso });
  }
  return corpo;
}

/* ---------- troca de corpo ---------- */

const corpoManequim = {
  id: "manequim",
  grupo: manequim.grupo,
  animador: animadorManequim,
  atualizarExtras: () => {},
  malhasOrelhas: [],
  fisicaSeios: criarFisicaSeios(manequim.seios),
  fisicaGluteos: criarFisicaGluteos(manequim.gluteos),
};
let ativo = corpoManequim;

const elCorpo = document.querySelector("[data-corpo]");
const elCauda = document.querySelector("[data-cauda]");
const elOrelhas = document.querySelector("[data-orelhas]");
const elAnimacao = document.querySelector("[data-animacao]");
const elInfo = document.querySelector("[data-info]");
const elSeios = document.querySelector("[data-seios]");
const elPecas = document.querySelector("[data-pecas]");
for (const [id, { rotulo }] of Object.entries(PRESETS_SEIOS)) elSeios.add(new Option(`Seios: ${rotulo}`, id));
elSeios.value = PRESET_SEIOS_PADRAO;
elSeios.addEventListener("change", () => ativo.fisicaSeios?.definirPreset(elSeios.value));
const elGluteos = document.querySelector("[data-gluteos]");
for (const [id, { rotulo }] of Object.entries(PRESETS_GLUTEOS)) elGluteos.add(new Option(`Glúteos: ${rotulo}`, id));
elGluteos.value = PRESET_GLUTEOS_PADRAO;
elGluteos.addEventListener("change", () => ativo.fisicaGluteos?.definirPreset(elGluteos.value));
document.querySelector("[data-chacoalhar]").addEventListener("click", () => {
  const chacoalhao = new THREE.Vector3(0, 0.9, 0.15);
  ativo.fisicaSeios?.empurrar(chacoalhao);
  ativo.fisicaGluteos?.empurrar(chacoalhao);
});
for (const [id, { rotulo }] of Object.entries(CORPOS)) elCorpo.add(new Option(rotulo, id));
elCorpo.add(new Option("Nosso corpo", "manequim"));

/** Mostra um corpo, esconde os outros e leva a cabeça junto; a animação escolhida continua. */
async function trocarCorpo(id) {
  ativo.animador.parar();
  const corpo = id === "manequim" ? corpoManequim : await carregarCorpo(id);
  ativo = corpo;
  for (const c of [corpoManequim, ...corposCarregados()]) c.grupo.visible = c === corpo;

  const [pai, encaixe] = corpo === corpoManequim ? [pescocoManequim, encaixeManequim] : [corpo.ossoCabeca, corpo.encaixe];
  encaixarCabeca(cabeca, pai, encaixe);
  matPele.color.copy(corpo.tom ?? new THREE.Color(1, 1, 1));

  elCauda.hidden = !corpo.cauda;
  if (corpo.cauda) corpo.cauda.definir(elCauda.value);
  corpo.fisicaSeios?.definirPreset(elSeios.value);
  corpo.fisicaGluteos?.definirPreset(elGluteos.value);
  montarCaixasPecas(corpo);
  elOrelhas.parentElement.hidden = corpo.malhasOrelhas.length === 0;
  for (const m of corpo.malhasOrelhas) m.visible = elOrelhas.checked;
  elInfo.textContent = JSON.stringify({ corpo: id, corPele: corpo.corPele && `#${corpo.corPele.getHexString()}` });
  await tocarAnimacao(elAnimacao.value);
}

/** Uma caixa por peça opcional do corpo; o estado fica guardado no corpo ao trocar e voltar. */
function montarCaixasPecas(corpo) {
  elPecas.replaceChildren();
  for (const peca of corpo.pecas ?? []) {
    peca.visivel ??= true;
    const caixa = document.createElement("input");
    caixa.type = "checkbox";
    caixa.checked = peca.visivel;
    caixa.addEventListener("change", () => {
      peca.visivel = caixa.checked;
      corpo.recortes.definir(peca.id, peca.visivel);
    });
    const rotulo = document.createElement("label");
    rotulo.append(caixa, ` ${peca.rotulo} `);
    elPecas.append(rotulo);
  }
}

async function tocarAnimacao(nome) {
  const animador = ativo.animador;
  if (nome && !animador.tem(nome)) await animador.adicionarUrl(FONTES[nome], nome);
  animador.tocar(nome);
}
const FBX_DO_PROJETO = import.meta.glob("../assets/mixamo/*.fbx", { query: "?url", import: "default", eager: true });
const FONTES = {
  "Samba (exemplo three.js)": "https://threejs.org/examples/models/fbx/Samba%20Dancing.fbx",
  "Mixamo (exemplo three.js)": "https://threejs.org/examples/models/fbx/mixamo.fbx",
  ...Object.fromEntries(
    Object.entries(FBX_DO_PROJETO).map(([caminho, url]) => [caminho.split("/").pop().replace(/\.fbx$/i, ""), url]),
  ),
};
for (const nome of Object.keys(FONTES)) elAnimacao.add(new Option(nome, nome));
elAnimacao.addEventListener("change", () => tocarAnimacao(elAnimacao.value));
elCorpo.addEventListener("change", () => trocarCorpo(elCorpo.value));
elCauda.addEventListener("change", () => ativo.cauda?.definir(elCauda.value));
elOrelhas.addEventListener("change", () => {
  for (const m of ativo.malhasOrelhas) m.visible = elOrelhas.checked;
});

/* ---------- câmera e controles ---------- */

const camera = new THREE.PerspectiveCamera(24, LARGURA / ALTURA, 0.05, 50);
const controles = new OrbitControls(camera, tela);
const VISTAS = {
  frente: [0, 0.8, 4.6],
  tres: [0.65, 0.8, 4.6],
  perfil: [Math.PI / 2, 0.8, 4.6],
  costas: [Math.PI, 0.8, 4.6],
  rosto: [0.3, 1.45, 1.3],
  busto: [0.4, 1.32, 2.4],
  "busto-perfil": [Math.PI / 2, 1.32, 2.4],
  pes: [1.15, 0.06, 1.5],
  "rosto-perfil": [Math.PI / 2, 1.42, 1.0],
};
function olhar(nome) {
  const [az, y, d] = VISTAS[nome];
  const alturaCabeca = ativo.ossoCabeca ? ativo.ossoCabeca.getWorldPosition(new THREE.Vector3()).y : 1.41;
  const yAlvo = y > 1.3 ? y + (alturaCabeca - 1.41) : y;
  controles.target.set(0, yAlvo, 0);
  camera.position.set(Math.sin(az) * d, yAlvo + 0.04, Math.cos(az) * d);
  controles.update();
}

const elCabelo = document.querySelector("[data-cabelo]");
for (const { id, nome } of PENTEADOS) elCabelo.add(new Option(nome, id));
elCabelo.addEventListener("change", () => manequim.trocarCabelo(elCabelo.value));
const elVista = document.querySelector("[data-vista]");
elVista.addEventListener("change", () => olhar(elVista.value));
const elSuave = document.querySelector("[data-suave]");
elSuave.checked = true;
elSuave.addEventListener("change", (e) => manequim.definirSuave(e.target.checked));

await trocarCorpo(elCorpo.value);
olhar("frente");

window.__cena = { cena, cabeca, olhar, manequim, corposCarregados, CORPOS, trocarCorpo, ativo: () => ativo };

const relogio = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.1, relogio.getDelta());
  ativo.animador.atualizar(dt);
  ativo.fisicaSeios?.atualizar(dt);
  ativo.fisicaGluteos?.atualizar(dt);
  ativo.atualizarExtras(dt);
  manequim.rosto.atualizar(dt);
  estudio.grupo.rotation.y = Math.atan2(camera.position.x - controles.target.x, camera.position.z - controles.target.z);
  renderer.render(cena, camera);
});
