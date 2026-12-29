/**
 * Terrain generator — Perlin noise-based classification.
 * Each board tile ID seeds a deterministic generator so the same tile
 * always produces the same area layout.
 *
 * Cell types:
 *   "grama"  — walkable tall grass (triggers encounter chance)
 *   "terra"  — bare dirt, walkable
 *   "rocha"  — unwalkable rock patches (small; full rocks are obstacles)
 *   "areia"  — sandy ground, walkable
 */

import { criarRuido, hash2 } from "./ruido.js";

/** Cell terrain type IDs */
export const TERRENO = Object.freeze({
  GRAMA: "grama",
  TERRA: "terra",
  ROCHA: "rocha",
  AREIA: "areia",
});

/** Floor colours for procedural rendering */
export const COR_CHAO = Object.freeze({
  [TERRENO.GRAMA]: "#3a5c2c",
  [TERRENO.TERRA]: "#5c4520",
  [TERRENO.ROCHA]: "#42403e",
  [TERRENO.AREIA]: "#8a7040",
});

/** Darker shade drawn as cell outline / variation */
export const COR_CHAO_SOMBRA = Object.freeze({
  [TERRENO.GRAMA]: "#2d4a22",
  [TERRENO.TERRA]: "#4a3618",
  [TERRENO.ROCHA]: "#32302e",
  [TERRENO.AREIA]: "#70592e",
});

/**
 * Generate a flat terrain grid from a tile ID seed.
 * @param {string} idTile - board tile ID e.g. "L3-C5"
 * @param {number} colunas
 * @param {number} linhas
 * @param {string} [bioma="savana"] - scenario biome hint
 * @returns {string[][]} 2-D array [linha][coluna] → TERRENO constant
 */
export function gerarTerreno(idTile, colunas, linhas, bioma = "savana") {
  const semente = _sementeDeTile(idTile);
  const ruido = criarRuido(semente);
  const escala = 0.12;

  const grid = [];
  for (let l = 0; l < linhas; l++) {
    const linha = [];
    for (let c = 0; c < colunas; c++) {
      const n = ruido.fbm(c * escala, l * escala, 4, 0.52);
      linha.push(_classificarCelula(n, bioma));
    }
    grid.push(linha);
  }
  return grid;
}

/**
 * Returns whether a terrain cell is walkable.
 * @param {string} tipo
 */
export function ehAndavel(tipo) {
  return tipo !== TERRENO.ROCHA;
}

function _classificarCelula(n, bioma) {
  switch (bioma) {
    case "deserto":
      if (n < 0.28) return TERRENO.ROCHA;
      if (n < 0.55) return TERRENO.AREIA;
      return TERRENO.TERRA;
    case "floresta":
      if (n < 0.15) return TERRENO.AREIA;
      if (n < 0.7) return TERRENO.GRAMA;
      return TERRENO.TERRA;
    default: // savana
      if (n < 0.18) return TERRENO.AREIA;
      if (n < 0.52) return TERRENO.GRAMA;
      if (n < 0.75) return TERRENO.TERRA;
      return TERRENO.AREIA;
  }
}

/**
 * Convert a tile ID like "L3-C5" to a stable integer seed.
 */
function _sementeDeTile(id) {
  const m = String(id).match(/L(\d+)-C(\d+)/);
  if (!m) return 0;
  return (parseInt(m[1], 10) * 10007 + parseInt(m[2], 10) * 1013) | 0;
}

/**
 * Returns seeded hash value in [0,1) for a cell — used by obstacle placement.
 * @param {number} cx
 * @param {number} cy
 * @param {number} semente
 */
export function hashCelula(cx, cy, semente) {
  return hash2(cx, cy, semente);
}
