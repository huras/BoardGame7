import * as THREE from "three";
import { criarCena } from "./gerador-rosto-3d/cena.js";
import { criarCabeca } from "./gerador-rosto-3d/geometria-cabeca.js";
import { criarOlhos } from "./gerador-rosto-3d/geometria-olhos.js";
import { criarSistemaCabelo } from "./gerador-rosto-3d/geometria-cabelo.js";
import { aplicarMorphsRosto } from "./gerador-rosto-3d/morphs-rosto.js";
import {
  aplicarCoresMateriais,
  criarMateriais,
} from "./gerador-rosto-3d/materiais.js";
import {
  ROTULOS_ESTILO_CABELO,
  clamparParams,
  criarParamsPadrao,
} from "./gerador-rosto-3d/params.js";
import {
  montarControles,
  sincronizarControles,
} from "./gerador-rosto-3d/controles.js";
import {
  carregarParamsUsuario,
  obterPreset,
  salvarParamsUsuario,
} from "./gerador-rosto-3d/presets.js";

const canvas = document.querySelector("[data-canvas-rosto]");
const painel = document.querySelector("[data-painel-controles]");
const elMeta = document.querySelector("[data-meta]");
const reduzirMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const CHAVES_MORPH = new Set([
  "larguraRosto",
  "mandibula",
  "queixo",
  "bochechas",
  "alturaFace",
  "larguraNariz",
  "ponteNariz",
  "larguraBoca",
  "alturaBoca",
  "tamanhoOrelhas",
  "espessuraPescoco",
  "espacamentoOlhos",
  "tamanhoOlhos",
  "inclinacaoOlhos",
  "alturaOlhos",
]);

const CHAVES_CABELO = new Set([
  "estiloCabelo",
  "comprimentoCabelo",
  "volumeCabelo",
  "franja",
  "bagunca",
  "assimetriaCabelo",
  "sementeCabelo",
  "corCabelo",
  "corCabeloSecundaria",
]);

const CHAVES_MATERIAL = new Set([
  "tomPele",
  "corPele",
  "corLabio",
  "corCabelo",
  "corCabeloSecundaria",
  "temaIris",
  "corIris",
  "corEsclera",
  "intensidadeBrilho",
  "contorno",
]);

const cena = criarCena(canvas);
const materiais = criarMateriais();
const cabeca = criarCabeca(materiais);
cena.grupoCabeca.add(cabeca.grupo);
const olhos = criarOlhos(materiais, cabeca);
const cabelo = criarSistemaCabelo(materiais, cabeca.soqueteCabelo);

const estado = {
  params: criarParamsPadrao(),
  sujoMorph: true,
  sujoCabelo: true,
  sujoMaterial: true,
  raf: 0,
  ultimoTs: 0,
  ultimoApplyMs: 0,
};

if (reduzirMotion.matches) {
  estado.params.piscar = false;
}

montarControles(painel, estado.params, aplicarMudanca, {
  aoSalvar: () => {
    const ok = salvarParamsUsuario(estado.params);
    if (elMeta) elMeta.textContent = ok ? "Preset salvo no navegador" : "Falha ao salvar";
  },
  aoCarregar: () => {
    const p = carregarParamsUsuario();
    if (!p) {
      if (elMeta) elMeta.textContent = "Nenhum preset salvo";
      return;
    }
    estado.params = p;
    marcarTudoSujo();
    sincronizarControles(painel, estado.params);
  },
  aoReset: () => {
    estado.params = criarParamsPadrao();
    if (reduzirMotion.matches) estado.params.piscar = false;
    marcarTudoSujo();
    sincronizarControles(painel, estado.params);
  },
});

window.addEventListener("resize", () => cena.redimensionar());
cena.definirExposicao(estado.params.exposicao);

/**
 * @param {string} chave
 * @param {unknown} valor
 */
function aplicarMudanca(chave, valor) {
  if (chave === "__preset") {
    const patch = obterPreset(/** @type {string} */ (valor));
    if (patch) {
      estado.params = clamparParams(patch);
      if (reduzirMotion.matches) estado.params.piscar = false;
      marcarTudoSujo();
      sincronizarControles(painel, estado.params);
    }
    return;
  }

  estado.params = clamparParams({ ...estado.params, [chave]: valor });

  if (CHAVES_CABELO.has(chave)) estado.sujoCabelo = true;
  if (CHAVES_MORPH.has(chave)) estado.sujoMorph = true;
  if (CHAVES_MATERIAL.has(chave)) estado.sujoMaterial = true;
  if (chave === "exposicao") cena.definirExposicao(estado.params.exposicao);
}

function marcarTudoSujo() {
  estado.sujoMorph = true;
  estado.sujoCabelo = true;
  estado.sujoMaterial = true;
  cena.definirExposicao(estado.params.exposicao);
}

/**
 * @param {boolean} [forcar]
 */
function aplicarTudo(forcar = false) {
  const t0 = performance.now();

  if (forcar || estado.sujoCabelo) {
    cabelo.reconstruir(estado.params);
    estado.sujoCabelo = false;
  }

  if (forcar || estado.sujoMaterial) {
    aplicarCoresMateriais(materiais, estado.params);
    estado.sujoMaterial = false;
  }

  if (forcar || estado.sujoMorph) {
    aplicarMorphsRosto(cabeca, estado.params);
    estado.sujoMorph = false;
  }

  estado.ultimoApplyMs = performance.now() - t0;
  atualizarMeta();
}

function atualizarMeta() {
  if (!elMeta) return;
  const tris = cena.contarTriangulos();
  const rotulo = ROTULOS_ESTILO_CABELO[estado.params.estiloCabelo];
  elMeta.textContent = `${estado.ultimoApplyMs.toFixed(2)} ms · ${tris} tris · ${rotulo}`;
}

function laco(ts) {
  estado.raf = requestAnimationFrame(laco);
  const dt = estado.ultimoTs ? Math.min((ts - estado.ultimoTs) / 1000, 0.1) : 0;
  estado.ultimoTs = ts;

  if (estado.sujoMorph || estado.sujoCabelo || estado.sujoMaterial) {
    aplicarTudo();
  }

  olhos.atualizar(estado.params, dt);
  cena.atualizarOrbit();
  cena.renderizar();
}

estado.raf = requestAnimationFrame(laco);
aplicarTudo(true);

window.__rosto3d = {
  cena,
  cabeca,
  olhos,
  cabelo,
  estado,
  dump() {
    const nomes = [];
    cena.scene.traverse((o) => {
      if (o.isMesh) {
        nomes.push({
          n: o.name,
          v: o.visible,
          mat: o.material?.type,
          map: Boolean(o.material?.map),
          cor: o.material?.color?.getHexString?.(),
          pos: o.getWorldPosition(new THREE.Vector3()).toArray(),
        });
      }
    });
    return nomes;
  },
};
