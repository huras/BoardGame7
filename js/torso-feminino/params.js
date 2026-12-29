/** Ranges, paletas e defaults do torso feminino paramétrico. */

import { PARAMS_BIND } from "./ancoras-bind.js";

export const LARGURA_VIEW = 480;
export const ALTURA_VIEW = 640;
export const CX = LARGURA_VIEW * 0.5;

/**
 * @typedef {{ base: string, medio: string, sombra: string, profunda: string, luz: string, rosa: string, linha: string, brilho: string }} TomPele
 */

/** @type {Readonly<Record<string, TomPele>>} */
export const TOMS_PELE = Object.freeze({
  clara: {
    base: "#f0c8b4",
    medio: "#e5a992",
    sombra: "#c87962",
    profunda: "#9a4e3c",
    luz: "#ffe8dc",
    rosa: "#f0a090",
    linha: "#4a322c",
    brilho: "#fff6f0",
  },
  media: {
    base: "#d4a078",
    medio: "#b87850",
    sombra: "#8a5030",
    profunda: "#5e3018",
    luz: "#f0c8a0",
    rosa: "#c87860",
    linha: "#3a2418",
    brilho: "#ffe8d0",
  },
  morena: {
    base: "#a06840",
    medio: "#804828",
    sombra: "#5a3018",
    profunda: "#3a1c0c",
    luz: "#c89068",
    rosa: "#a05848",
    linha: "#2a1810",
    brilho: "#e0b088",
  },
  escura: {
    base: "#6a4028",
    medio: "#4e2c18",
    sombra: "#34180c",
    profunda: "#1e0c06",
    luz: "#8a5a38",
    rosa: "#7a4030",
    linha: "#140804",
    brilho: "#a87850",
  },
});

/**
 * @typedef {Object} ParamsTorso
 * @property {number} ombros
 * @property {number} caixa
 * @property {number} cintura
 * @property {number} quadril
 * @property {number} comprimento
 * @property {number} pescoco
 * @property {number} curvaLombar
 * @property {number} seiosTamanho
 * @property {number} seiosProjecao
 * @property {number} seiosSeparacao
 * @property {number} seiosAltura
 * @property {number} seiosQueda
 * @property {number} seiosAssimetria
 * @property {number} intensidadeLuz
 * @property {keyof typeof TOMS_PELE} tomPele
 * @property {boolean} sombreamento
 * @property {boolean} contorno
 * @property {boolean} guias
 * @property {boolean} anatomia
 */

/** @returns {ParamsTorso} */
export function criarParamsPadrao() {
  return {
    ...PARAMS_BIND,
    intensidadeLuz: 0.85,
    tomPele: "clara",
    sombreamento: true,
    contorno: false,
    guias: false,
    anatomia: false,
  };
}

/** Metadados dos sliders (ordem = UI). */
export const DEFINICOES_CONTROLE = Object.freeze([
  {
    grupo: "Corpo",
    controles: [
      { chave: "ombros", rotulo: "Ombros", min: 0.7, max: 1.35, step: 0.01, formato: "×" },
      { chave: "caixa", rotulo: "Caixa torácica", min: 0.75, max: 1.3, step: 0.01, formato: "×" },
      { chave: "cintura", rotulo: "Cintura", min: 0.65, max: 1.35, step: 0.01, formato: "×" },
      { chave: "quadril", rotulo: "Quadril", min: 0.75, max: 1.4, step: 0.01, formato: "×" },
      { chave: "comprimento", rotulo: "Comprimento", min: 0.85, max: 1.2, step: 0.01, formato: "×" },
      { chave: "pescoco", rotulo: "Pescoço", min: 0.75, max: 1.3, step: 0.01, formato: "×" },
      { chave: "curvaLombar", rotulo: "Curva lombar", min: 0, max: 1, step: 0.01, formato: "%" },
    ],
  },
  {
    grupo: "Seios",
    controles: [
      { chave: "seiosTamanho", rotulo: "Tamanho", min: 0.2, max: 1.05, step: 0.01, formato: "%" },
      { chave: "seiosProjecao", rotulo: "Projeção", min: 0.15, max: 0.95, step: 0.01, formato: "%" },
      { chave: "seiosSeparacao", rotulo: "Separação", min: 0.2, max: 0.7, step: 0.01, formato: "%" },
      { chave: "seiosAltura", rotulo: "Altura", min: 0.25, max: 0.75, step: 0.01, formato: "%" },
      { chave: "seiosQueda", rotulo: "Queda", min: 0.05, max: 0.75, step: 0.01, formato: "%" },
      {
        chave: "seiosAssimetria",
        rotulo: "Assimetria",
        min: -0.3,
        max: 0.3,
        step: 0.01,
        formato: "±",
      },
    ],
  },
]);

export function formatarValorControle(def, valor) {
  const v = Number(valor);
  if (def.formato === "×") return `${v.toFixed(2)}×`;
  if (def.formato === "±") {
    const sinal = v > 0 ? "+" : "";
    return `${sinal}${Math.round(v * 100)}%`;
  }
  return `${Math.round(v * 100)}%`;
}

export function clamparParams(params) {
  const out = { ...params };
  for (const grupo of DEFINICOES_CONTROLE) {
    for (const def of grupo.controles) {
      const n = Number(out[def.chave]);
      out[def.chave] = Math.min(def.max, Math.max(def.min, Number.isFinite(n) ? n : def.min));
    }
  }
  if (!TOMS_PELE[out.tomPele]) out.tomPele = "clara";
  out.sombreamento = Boolean(out.sombreamento);
  out.contorno = Boolean(out.contorno);
  out.guias = Boolean(out.guias);
  out.anatomia = Boolean(out.anatomia);
  return out;
}
