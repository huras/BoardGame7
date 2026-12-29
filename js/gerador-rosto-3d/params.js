/** Ranges, defaults e metadados de UI do gerador de rosto 3D. */

import { clampar, normalizarHex } from "./utilitarios.js";

export const TOMS_PELE = Object.freeze({
  clara: "#f0c8b0",
  media: "#d4a078",
  morena: "#a06840",
  escura: "#6a4028",
});

export const TEMAS_IRIS = Object.freeze({
  manga: "#6a6a70",
  ametista: "#6b3bb8",
  esmeralda: "#1a8a5c",
  ambar: "#c86820",
  safira: "#2a78c8",
  rubi: "#c82848",
});

export const ESTILOS_CABELO_IDS = Object.freeze([
  "corteCurto",
  "bob",
  "camadasMedias",
  "longoLiso",
  "twinTails",
  "raboAlto",
  "trancaLateral",
  "hime",
]);

export const ROTULOS_ESTILO_CABELO = Object.freeze({
  corteCurto: "Corte curto",
  bob: "Bob",
  camadasMedias: "Camadas médias",
  longoLiso: "Longo liso",
  twinTails: "Twin tails",
  raboAlto: "Rabo alto",
  trancaLateral: "Trança lateral",
  hime: "Hime / franja",
});

/**
 * @typedef {Object} ParamsRosto3d
 * @property {number} larguraRosto
 * @property {number} mandibula
 * @property {number} queixo
 * @property {number} bochechas
 * @property {number} alturaFace
 * @property {number} espacamentoOlhos
 * @property {number} tamanhoOlhos
 * @property {number} inclinacaoOlhos
 * @property {number} alturaOlhos
 * @property {number} larguraNariz
 * @property {number} ponteNariz
 * @property {number} larguraBoca
 * @property {number} alturaBoca
 * @property {number} tamanhoOrelhas
 * @property {number} espessuraPescoco
 * @property {number} tamanhoPupila
 * @property {number} aberturaPalpebra
 * @property {number} intensidadeBrilho
 * @property {number} qtdBrilhos
 * @property {boolean} piscar
 * @property {keyof typeof TEMAS_IRIS | "custom"} temaIris
 * @property {string} corIris
 * @property {string} corEsclera
 * @property {keyof typeof TOMS_PELE | "custom"} tomPele
 * @property {string} corPele
 * @property {string} corLabio
 * @property {string} corCabelo
 * @property {string} corCabeloSecundaria
 * @property {keyof typeof ROTULOS_ESTILO_CABELO} estiloCabelo
 * @property {number} comprimentoCabelo
 * @property {number} volumeCabelo
 * @property {number} franja
 * @property {number} bagunca
 * @property {number} assimetriaCabelo
 * @property {number} sementeCabelo
 * @property {boolean} contorno
 * @property {number} exposicao
 */

/** @returns {ParamsRosto3d} */
export function criarParamsPadrao() {
  return {
    larguraRosto: 0.5,
    mandibula: 0.45,
    queixo: 0.4,
    bochechas: 0.5,
    alturaFace: 0.5,
    espacamentoOlhos: 0.5,
    tamanhoOlhos: 0.72,
    inclinacaoOlhos: 0.55,
    alturaOlhos: 0.52,
    larguraNariz: 0.4,
    ponteNariz: 0.45,
    larguraBoca: 0.42,
    alturaBoca: 0.48,
    tamanhoOrelhas: 0.5,
    espessuraPescoco: 0.48,
    tamanhoPupila: 0.45,
    aberturaPalpebra: 0.85,
    intensidadeBrilho: 0.75,
    qtdBrilhos: 2,
    piscar: true,
    temaIris: "safira",
    corIris: TEMAS_IRIS.safira,
    corEsclera: "#f5f2f0",
    tomPele: "clara",
    corPele: TOMS_PELE.clara,
    corLabio: "#d4888a",
    corCabelo: "#3d2418",
    corCabeloSecundaria: "#6b4430",
    estiloCabelo: "camadasMedias",
    comprimentoCabelo: 0.55,
    volumeCabelo: 0.55,
    franja: 0.5,
    bagunca: 0.25,
    assimetriaCabelo: 0.15,
    sementeCabelo: 42,
    contorno: false,
    exposicao: 1,
  };
}

/**
 * @param {Partial<ParamsRosto3d>} patch
 * @returns {ParamsRosto3d}
 */
export function clamparParams(patch) {
  const p = { ...criarParamsPadrao(), ...patch };
  const c01 = (v) => clampar(Number(v) || 0, 0, 1);
  p.larguraRosto = c01(p.larguraRosto);
  p.mandibula = c01(p.mandibula);
  p.queixo = c01(p.queixo);
  p.bochechas = c01(p.bochechas);
  p.alturaFace = c01(p.alturaFace);
  p.espacamentoOlhos = c01(p.espacamentoOlhos);
  p.tamanhoOlhos = c01(p.tamanhoOlhos);
  p.inclinacaoOlhos = c01(p.inclinacaoOlhos);
  p.alturaOlhos = c01(p.alturaOlhos);
  p.larguraNariz = c01(p.larguraNariz);
  p.ponteNariz = c01(p.ponteNariz);
  p.larguraBoca = c01(p.larguraBoca);
  p.alturaBoca = c01(p.alturaBoca);
  p.tamanhoOrelhas = c01(p.tamanhoOrelhas);
  p.espessuraPescoco = c01(p.espessuraPescoco);
  p.tamanhoPupila = c01(p.tamanhoPupila);
  p.aberturaPalpebra = c01(p.aberturaPalpebra);
  p.intensidadeBrilho = c01(p.intensidadeBrilho);
  p.qtdBrilhos = clampar(Math.round(Number(p.qtdBrilhos) || 1), 1, 3);
  p.piscar = Boolean(p.piscar);
  p.temaIris =
    p.temaIris in TEMAS_IRIS || p.temaIris === "custom" ? p.temaIris : "safira";
  p.corIris = normalizarHex(p.corIris, TEMAS_IRIS.safira);
  p.corEsclera = normalizarHex(p.corEsclera, "#f5f2f0");
  p.tomPele =
    p.tomPele in TOMS_PELE || p.tomPele === "custom" ? p.tomPele : "clara";
  p.corPele = normalizarHex(p.corPele, TOMS_PELE.clara);
  p.corLabio = normalizarHex(p.corLabio, "#d4888a");
  p.corCabelo = normalizarHex(p.corCabelo, "#2a1a12");
  p.corCabeloSecundaria = normalizarHex(p.corCabeloSecundaria, "#5a3a28");
  p.estiloCabelo = ESTILOS_CABELO_IDS.includes(p.estiloCabelo)
    ? p.estiloCabelo
    : "camadasMedias";
  p.comprimentoCabelo = c01(p.comprimentoCabelo);
  p.volumeCabelo = c01(p.volumeCabelo);
  p.franja = c01(p.franja);
  p.bagunca = c01(p.bagunca);
  p.assimetriaCabelo = c01(p.assimetriaCabelo);
  p.sementeCabelo = clampar(Math.round(Number(p.sementeCabelo) || 0), 0, 9999);
  p.contorno = Boolean(p.contorno);
  p.exposicao = clampar(Number(p.exposicao) || 1, 0.4, 1.6);
  return p;
}

/** @type {readonly { grupo: string, controles: readonly object[] }[]} */
export const DEFINICOES_CONTROLE = Object.freeze([
  {
    grupo: "Rosto",
    controles: [
      { chave: "larguraRosto", rotulo: "Largura", min: 0, max: 1, step: 0.01 },
      { chave: "mandibula", rotulo: "Mandíbula", min: 0, max: 1, step: 0.01 },
      { chave: "queixo", rotulo: "Queixo", min: 0, max: 1, step: 0.01 },
      { chave: "bochechas", rotulo: "Bochechas", min: 0, max: 1, step: 0.01 },
      { chave: "alturaFace", rotulo: "Altura face", min: 0, max: 1, step: 0.01 },
      { chave: "larguraNariz", rotulo: "Nariz largura", min: 0, max: 1, step: 0.01 },
      { chave: "ponteNariz", rotulo: "Ponte nariz", min: 0, max: 1, step: 0.01 },
      { chave: "larguraBoca", rotulo: "Boca largura", min: 0, max: 1, step: 0.01 },
      { chave: "alturaBoca", rotulo: "Boca altura", min: 0, max: 1, step: 0.01 },
      { chave: "tamanhoOrelhas", rotulo: "Orelhas", min: 0, max: 1, step: 0.01 },
      { chave: "espessuraPescoco", rotulo: "Pescoço", min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    grupo: "Olhos",
    controles: [
      { chave: "espacamentoOlhos", rotulo: "Espaçamento", min: 0, max: 1, step: 0.01 },
      { chave: "tamanhoOlhos", rotulo: "Tamanho", min: 0, max: 1, step: 0.01 },
      { chave: "inclinacaoOlhos", rotulo: "Inclinação", min: 0, max: 1, step: 0.01 },
      { chave: "alturaOlhos", rotulo: "Altura", min: 0, max: 1, step: 0.01 },
      { chave: "tamanhoPupila", rotulo: "Pupila", min: 0, max: 1, step: 0.01 },
      { chave: "aberturaPalpebra", rotulo: "Pálpebra", min: 0, max: 1, step: 0.01 },
      { chave: "intensidadeBrilho", rotulo: "Brilho", min: 0, max: 1, step: 0.01 },
      { chave: "qtdBrilhos", rotulo: "Qtd. brilhos", min: 1, max: 3, step: 1 },
    ],
  },
  {
    grupo: "Cabelo",
    controles: [
      { chave: "comprimentoCabelo", rotulo: "Comprimento", min: 0, max: 1, step: 0.01 },
      { chave: "volumeCabelo", rotulo: "Volume", min: 0, max: 1, step: 0.01 },
      { chave: "franja", rotulo: "Franja", min: 0, max: 1, step: 0.01 },
      { chave: "bagunca", rotulo: "Bagunça", min: 0, max: 1, step: 0.01 },
      { chave: "assimetriaCabelo", rotulo: "Assimetria", min: 0, max: 1, step: 0.01 },
      { chave: "sementeCabelo", rotulo: "Semente", min: 0, max: 9999, step: 1 },
    ],
  },
  {
    grupo: "Cena",
    controles: [
      { chave: "exposicao", rotulo: "Exposição", min: 0.4, max: 1.6, step: 0.02 },
    ],
  },
]);

/**
 * @param {{ chave: string, min: number, max: number, step: number }} def
 * @param {number} valor
 */
export function formatarValorControle(def, valor) {
  if (def.step >= 1) return String(Math.round(valor));
  return Number(valor).toFixed(2);
}
