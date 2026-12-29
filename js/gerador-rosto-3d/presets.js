import { clamparParams, criarParamsPadrao } from "./params.js";

const CHAVE_STORAGE = "gerador-rosto-3d:usuario";

/** Presets nomeados de fábrica. */
export const PRESETS_FABRICA = Object.freeze({
  padrao: () => criarParamsPadrao(),
  idol: () =>
    clamparParams({
      larguraRosto: 0.55,
      mandibula: 0.35,
      queixo: 0.45,
      bochechas: 0.6,
      tamanhoOlhos: 0.78,
      espacamentoOlhos: 0.48,
      inclinacaoOlhos: 0.62,
      temaIris: "ametista",
      corIris: "#6b3bb8",
      corCabelo: "#3a2048",
      corCabeloSecundaria: "#c090e0",
      estiloCabelo: "twinTails",
      comprimentoCabelo: 0.7,
      franja: 0.65,
      tomPele: "clara",
    }),
  guerreira: () =>
    clamparParams({
      larguraRosto: 0.58,
      mandibula: 0.62,
      queixo: 0.55,
      bochechas: 0.4,
      tamanhoOlhos: 0.55,
      temaIris: "ambar",
      corIris: "#c86820",
      corCabelo: "#1a120c",
      estiloCabelo: "raboAlto",
      comprimentoCabelo: 0.6,
      volumeCabelo: 0.45,
      tomPele: "media",
      corPele: "#d4a078",
    }),
  hime: () =>
    clamparParams({
      larguraRosto: 0.48,
      mandibula: 0.38,
      queixo: 0.42,
      tamanhoOlhos: 0.7,
      temaIris: "rubi",
      corIris: "#c82848",
      corCabelo: "#0e0c10",
      estiloCabelo: "hime",
      franja: 0.85,
      comprimentoCabelo: 0.75,
      tomPele: "clara",
    }),
  selva: () =>
    clamparParams({
      larguraRosto: 0.52,
      mandibula: 0.5,
      bochechas: 0.55,
      tamanhoOlhos: 0.6,
      temaIris: "esmeralda",
      corIris: "#1a8a5c",
      corCabelo: "#2a1810",
      estiloCabelo: "camadasMedias",
      bagunca: 0.55,
      tomPele: "morena",
      corPele: "#a06840",
    }),
});

export const NOMES_PRESETS = Object.freeze(Object.keys(PRESETS_FABRICA));

/**
 * @param {string} nome
 * @returns {import("./params.js").ParamsRosto3d | null}
 */
export function obterPreset(nome) {
  const fn = PRESETS_FABRICA[nome];
  return fn ? fn() : null;
}

/**
 * @param {import("./params.js").ParamsRosto3d} params
 */
export function salvarParamsUsuario(params) {
  try {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(params));
    return true;
  } catch {
    return false;
  }
}

/** @returns {import("./params.js").ParamsRosto3d | null} */
export function carregarParamsUsuario() {
  try {
    const bruto = localStorage.getItem(CHAVE_STORAGE);
    if (!bruto) return null;
    return clamparParams(JSON.parse(bruto));
  } catch {
    return null;
  }
}
