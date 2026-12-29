import {
  gerarArbusto,
  gerarArvore,
  gerarPalmeira,
} from "./gerador-arvore.js";

/** Escala nature → tile tático (copa legível no iso). */
const M = 0.11;

/**
 * Prefixe dimensões lineares do preset nature.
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

/** Tipo forçado em tiles de moita (esconderijo). */
export const TIPO_ARBUSTO = 5;

/**
 * Cozinha arquétipos de selva (copa com folhas) + arbusto baixo.
 * 0 grande | 1 média | 2 alta/esguia | 3 palmeira | 4 arvoreta | 5 arbusto
 * @returns {{ casca: import("three").BufferGeometry, folha: import("three").BufferGeometry }[]}
 */
export function cozinharArquetiposSelva() {
  return [
    // 0: grande — copa bem volumosa
    gerarArvore(
      escalarPreset({
        H: 13,
        r0: 0.42,
        lean: 0.02,
        wob: 0.12,
        crown0: 0.38,
        nB: 5,
        bLen: [0.48, 0.26],
        bAng: [28, 62],
        upCurve: 1.15,
        sub: 1,
        tipCards: 6,
        subCards: 4,
        midCards: 3,
        topCards: 10,
        card: 2.15,
        scat: 0.7,
        aspect: 1.08,
        droop: 0.04,
        spread: 0.65,
        tiles: [0, 0, 1],
        bark: 0,
        trunkRad: 6,
        brRad: 3,
        flare: 0.45,
      }),
      11,
    ),
    // 1: média — nuvem larga
    gerarArvore(
      escalarPreset({
        H: 8.5,
        r0: 0.26,
        lean: 0.03,
        wob: 0.1,
        crown0: 0.34,
        nB: 4,
        bLen: [0.55, 0.32],
        bAng: [32, 68],
        upCurve: 1.2,
        sub: 1,
        tipCards: 6,
        subCards: 4,
        midCards: 3,
        topCards: 9,
        card: 1.85,
        scat: 0.6,
        aspect: 1.1,
        droop: 0.03,
        spread: 0.6,
        tiles: [1, 0, 1],
        bark: 0,
        brRad: 3,
        flare: 0.4,
      }),
      23,
    ),
    // 2: alta — tufo generoso no topo
    gerarArvore(
      escalarPreset({
        H: 16,
        r0: 0.24,
        lean: 0.012,
        wob: 0.08,
        crown0: 0.58,
        nB: 4,
        bLen: [0.3, 0.18],
        bAng: [40, 72],
        upCurve: 1.35,
        sub: 0,
        tipCards: 5,
        subCards: 0,
        midCards: 0,
        topCards: 10,
        card: 1.9,
        scat: 0.55,
        aspect: 1.12,
        droop: 0.05,
        spread: 0.55,
        tiles: [6, 0, 6],
        bark: 1,
        flare: 0.35,
        brRad: 3,
      }),
      37,
    ),
    // 3: palmeira (rara)
    gerarPalmeira(41, 9.5 * M),
    // 4: arvoreta / arbusto — copa baixa mas volumosa
    gerarArvore(
      escalarPreset({
        H: 7.2,
        r0: 0.16,
        lean: 0.04,
        wob: 0.08,
        crown0: 0.36,
        nB: 4,
        bLen: [0.48, 0.28],
        bAng: [38, 72],
        upCurve: 1.25,
        sub: 0,
        tipCards: 6,
        subCards: 0,
        midCards: 2,
        topCards: 10,
        card: 2.05,
        scat: 0.58,
        aspect: 1.16,
        droop: 0.05,
        spread: 0.7,
        tiles: [0, 1],
        bark: 1,
        flare: 0.35,
        trunkRad: 5,
        brRad: 3,
      }),
      53,
    ),
    // 5: arbusto — moitas baixas (esconderijo / borda)
    gerarArbusto(59, 0.28),
  ];
}

/**
 * Sorteia tipo: prioriza copas folhudas; palmeira bem rara.
 * Não sorteia arbusto (só via tiles marcados como moita).
 * @param {number} n01 hash 0..1
 * @param {number} [borda] 0 interior … 1 borda da mata
 */
export function sortearTipoSelva(n01, borda = 0.35) {
  const edge = Math.min(1, Math.max(0, borda));
  const w0 = 0.22 * (1 - edge * 0.2);
  const w1 = 0.36;
  const w2 = 0.14 + edge * 0.05;
  const w3 = 0.04 + edge * 0.02;
  const w4 = 0.24 + edge * 0.14;
  let q = n01 * (w0 + w1 + w2 + w3 + w4);
  if ((q -= w0) <= 0) return 0;
  if ((q -= w1) <= 0) return 1;
  if ((q -= w2) <= 0) return 2;
  if ((q -= w3) <= 0) return 3;
  return 4;
}

/**
 * @param {number} seed
 */
export function cozinharArbusto(seed = 59) {
  return gerarArbusto(seed, 0.28);
}
