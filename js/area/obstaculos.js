/**
 * Obstacle placement — trees, rocks, bushes scattered by noise.
 * Obstacles have a visual AABB (drawn tall) and a collision box (foot-level).
 * Keeps the spawn region and area edges clear so the player can always move.
 */

import { criarRuido, hash2 } from "./ruido.js";

/** Obstacle type identifiers */
export const TIPO_OBSTACULO = Object.freeze({
  ARVORE: "arvore",
  ROCHA: "rocha",
  ARBUSTO: "arbusto",
});

/**
 * @typedef {{
 *   tipo: string,
 *   x: number,   y: number,   // foot position (cell-space)
 *   largura: number, altura: number,   // visual size
 *   colX: number, colY: number,        // collision AABB top-left
 *   colLarg: number, colAlt: number,   // collision AABB size
 * }} Obstaculo
 */

const CFG_ARVORE = { larguraVis: 1.6, alturaVis: 2.8, colLarg: 0.9, colAlt: 0.5, densidade: 0.28, limiar: 0.54 };
const CFG_ROCHA  = { larguraVis: 1.1, alturaVis: 0.85, colLarg: 0.85, colAlt: 0.65, densidade: 0.15, limiar: 0.62 };
const CFG_ARBUSTO = { larguraVis: 0.9, alturaVis: 0.7, colLarg: 0.65, colAlt: 0.45, densidade: 0.22, limiar: 0.48 };

/**
 * Generate all obstacles for a tile area.
 * @param {string}   idTile    - board tile id e.g. "L3-C5"
 * @param {number}   colunas
 * @param {number}   linhas
 * @param {string[][]} gridTerreno - terrain classification 2-D array
 * @param {{ x: number, y: number, raio: number }} spawn - cleared zone around player spawn
 * @param {string}   [bioma="savana"]
 * @returns {Obstaculo[]}
 */
export function gerarObstaculos(idTile, colunas, linhas, gridTerreno, spawn, bioma = "savana") {
  const semente = _sementeDeTile(idTile);
  const ruidoArvore = criarRuido(semente ^ 0x1a3b5c);
  const ruidoRocha  = criarRuido(semente ^ 0x9e2f1d);
  const escala = 0.18;
  const obstaculos = [];
  const bordaMin = 1.5;

  for (let l = 0; l < linhas; l++) {
    for (let c = 0; c < colunas; c++) {
      const cx = c + 0.5;
      const cy = l + 0.5;

      if (cx < bordaMin || cy < bordaMin || cx > colunas - bordaMin || cy > linhas - bordaMin) continue;
      const dx = cx - spawn.x;
      const dy = cy - spawn.y;
      if (dx * dx + dy * dy < spawn.raio * spawn.raio) continue;

      const tipoTerreno = gridTerreno[l]?.[c];
      const h = hash2(c, l, semente);
      const nA = ruidoArvore.fbm(c * escala, l * escala, 3, 0.5);
      const nR = ruidoRocha.fbm(c * escala + 50, l * escala + 30, 3, 0.5);

      const podeArvore = bioma !== "deserto" && (tipoTerreno === "grama" || tipoTerreno === "terra");
      const podeRocha  = tipoTerreno !== "grama";

      if (podeArvore && nA > CFG_ARVORE.limiar && h < CFG_ARVORE.densidade) {
        obstaculos.push(_criarObstaculo(TIPO_OBSTACULO.ARVORE, cx, cy, CFG_ARVORE));
        continue;
      }
      if (podeRocha && nR > CFG_ROCHA.limiar && h < CFG_ROCHA.densidade) {
        obstaculos.push(_criarObstaculo(TIPO_OBSTACULO.ROCHA, cx, cy, CFG_ROCHA));
        continue;
      }
      const hArbusto = hash2(c * 3 + 7, l * 3 + 11, semente);
      if (bioma !== "deserto" && tipoTerreno === "grama" && nA > CFG_ARBUSTO.limiar && hArbusto < CFG_ARBUSTO.densidade) {
        obstaculos.push(_criarObstaculo(TIPO_OBSTACULO.ARBUSTO, cx, cy, CFG_ARBUSTO));
      }
    }
  }

  return obstaculos;
}

function _criarObstaculo(tipo, cx, cy, cfg) {
  const hw = cfg.larguraVis / 2;
  const colX = cx - cfg.colLarg / 2;
  const colY = cy - cfg.colAlt;
  return {
    tipo,
    x: cx,
    y: cy,
    largura: cfg.larguraVis,
    altura: cfg.alturaVis,
    colX,
    colY,
    colLarg: cfg.colLarg,
    colAlt: cfg.colAlt,
    visualX: cx - hw,
    visualY: cy - cfg.alturaVis,
    visualLarg: cfg.larguraVis,
    visualAlt: cfg.alturaVis,
  };
}

function _sementeDeTile(id) {
  const m = String(id).match(/L(\d+)-C(\d+)/);
  if (!m) return 0;
  return (parseInt(m[1], 10) * 10007 + parseInt(m[2], 10) * 1013) | 0;
}
