/**
 * Cantos do chanfro no canto livre ET ↔ FTOB (só espessura da peça).
 */

import { PARAMETROS as P } from "../dados/parametros.js";

/**
 * @param {{ normal?: { x: number, z?: number }, aresta?: { x: number, z: number }, mundo?: { x: number, z: number } }} casa
 */
export function cantosChanfro(casa) {
  const h = P.alturaPeca;
  const meia = 0.5;
  const nx = casa.normal?.x ?? 0;
  const nz = casa.normal?.z ?? 0;
  const ax = casa.aresta?.x ?? casa.mundo?.x ?? 0;
  const az = casa.aresta?.z ?? casa.mundo?.z ?? 0;
  const fachadaEmX = Math.abs(nx) >= Math.abs(nz);
  const sx = Math.sign(nx || 1);
  const sz = Math.sign(nz || 1);

  let A;
  let B;
  let C;
  let D;
  let E;
  let F;
  let normalFace;

  if (fachadaEmX) {
    A = { x: ax, y: h, z: az + meia };
    B = { x: ax, y: h, z: az - meia };
    C = { x: ax, y: 0, z: az + meia };
    D = { x: ax, y: 0, z: az - meia };
    E = { x: ax + sx * h, y: 0, z: az + meia };
    F = { x: ax + sx * h, y: 0, z: az - meia };
    const len = Math.hypot(sx, 1) || 1;
    normalFace = { x: sx / len, y: 1 / len, z: 0 };
  } else {
    A = { x: ax + meia, y: h, z: az };
    B = { x: ax - meia, y: h, z: az };
    C = { x: ax + meia, y: 0, z: az };
    D = { x: ax - meia, y: 0, z: az };
    E = { x: ax + meia, y: 0, z: az + sz * h };
    F = { x: ax - meia, y: 0, z: az + sz * h };
    const len = Math.hypot(1, sz) || 1;
    normalFace = { x: 0, y: 1 / len, z: sz / len };
  }

  const mundo = {
    x: (E.x + A.x + B.x + F.x) * 0.25,
    y: (E.y + A.y + B.y + F.y) * 0.25,
    z: (E.z + A.z + B.z + F.z) * 0.25,
  };

  return { A, B, C, D, E, F, mundo, normalFace };
}
