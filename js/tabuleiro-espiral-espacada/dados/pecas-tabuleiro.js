/**
 * Peças que podem aparecer no tabuleiro.
 * Sem `imagemPeca`, o render usa o peão 3D de fallback.
 */

const BASE_ARTE = "assets/fire-emblem/cat-womans";

/** @typedef {{ id: string, nome: string, imagemPeca?: string | null }} PecaTabuleiro */

/** @type {Readonly<Record<string, PecaTabuleiro>>} */
export const PECAS_TABULEIRO = Object.freeze({
  chaves: Object.freeze({
    id: "chaves",
    nome: "Chaves",
    imagemPeca: `${BASE_ARTE}/protagonist-young-man-piece.png`,
  }),
});

/** O jogador no tabuleiro é o Chaves. */
export const ID_PECA_JOGADOR = "chaves";

/**
 * @param {string | null | undefined} id
 * @returns {PecaTabuleiro | null}
 */
export function obterPecaTabuleiro(id) {
  if (!id) return null;
  if (id === "jogador") return PECAS_TABULEIRO.chaves;
  return PECAS_TABULEIRO[id] ?? null;
}

/**
 * @param {string | null | undefined} id
 * @returns {string | null}
 */
export function imagemPecaTabuleiro(id) {
  const url = obterPecaTabuleiro(id)?.imagemPeca;
  return typeof url === "string" && url.length > 0 ? url : null;
}
