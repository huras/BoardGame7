import {
  gerarAcacia,
  gerarArbustoSeco,
  gerarArvore,
  gerarBaobab,
} from "./gerador-arvore.js";
import {
  TILE_ACACIA,
  TILE_BAOBAB,
  TILE_ESPINHEIRO,
  TILE_GRAMA_SECA,
} from "./atlas-vegetacao.js";

/** Escala nature → tile tático (mesma da selva). */
const M = 0.11;

/**
 * @param {object} P
 */
function escalarPreset(P) {
  return {
    ...P,
    H: P.H * M,
    r0: P.r0 * M,
    wob: P.wob * M,
    card: P.card * M,
    scat: (P.scat ?? P.card * 0.35) * M,
    tipR: 0.035 * M,
    rExtra: 0.025 * M,
  };
}

/** Arbusto seco forçado (moitas de savana). */
export const TIPO_ARBUSTO_SECO = 4;

/**
 * Arquétipos de savana africana.
 * 0 acácia grande | 1 acácia média | 2 baobá | 3 árvore seca alta | 4 arbusto seco | 5 touceira
 * @returns {{ casca: import("three").BufferGeometry, folha: import("three").BufferGeometry }[]}
 */
export function cozinharArquetiposSavana() {
  return [
    // 0: acácia guarda-chuva adulta
    gerarAcacia(71, 11.5 * M),
    // 1: acácia menor / jovem
    gerarAcacia(83, 8.2 * M),
    // 2: baobá
    gerarBaobab(97, 12.5 * M),
    // 3: árvore seca / esguia (copa rala dourada)
    gerarArvore(
      escalarPreset({
        H: 11,
        r0: 0.2,
        lean: 0.035,
        wob: 0.09,
        crown0: 0.48,
        nB: 4,
        bLen: [0.38, 0.22],
        bAng: [22, 55],
        upCurve: 0.85,
        sub: 0,
        tipCards: 4,
        subCards: 0,
        midCards: 0,
        topCards: 6,
        card: 1.55,
        scat: 0.5,
        aspect: 1.25,
        droop: 0.08,
        spread: 0.75,
        tiles: [TILE_ACACIA, TILE_ESPINHEIRO, TILE_BAOBAB],
        bark: 1,
        flare: 0.28,
        trunkRad: 5,
        brRad: 3,
      }),
      101,
    ),
    // 4: arbusto seco / espinheiro
    gerarArbustoSeco(109, 0.32),
    // 5: touceira / scrub baixo com capim seco
    gerarArbustoSeco(113, 0.18),
  ];
}

/**
 * Sorteia tipo de savana: acácias dominam; baobá raro.
 * @param {number} n01
 * @param {number} [borda]
 */
export function sortearTipoSavana(n01, borda = 0.35) {
  const edge = Math.min(1, Math.max(0, borda));
  const w0 = 0.28 * (1 - edge * 0.15);
  const w1 = 0.34;
  const w2 = 0.06 + edge * 0.02;
  const w3 = 0.14 + edge * 0.08;
  const w5 = 0.18 + edge * 0.12;
  let q = n01 * (w0 + w1 + w2 + w3 + w5);
  if ((q -= w0) <= 0) return 0;
  if ((q -= w1) <= 0) return 1;
  if ((q -= w2) <= 0) return 2;
  if ((q -= w3) <= 0) return 3;
  return 5;
}

/**
 * @param {number} [seed]
 */
export function cozinharArbustoSeco(seed = 109) {
  return gerarArbustoSeco(seed, 0.32);
}

export { TILE_ACACIA, TILE_BAOBAB, TILE_ESPINHEIRO, TILE_GRAMA_SECA };
