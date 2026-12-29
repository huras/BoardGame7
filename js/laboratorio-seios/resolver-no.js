import { grausParaRadianos } from "../minigame-penetracao/utilitarios.js";
import {
  matDeRotShearEscala,
  matEscalaLocal,
  matExtrairRotEscala,
  matMultiplicar,
} from "./matriz.js";

/**
 * @typedef {Object} TransformMundo
 * @property {number} x
 * @property {number} y
 * @property {number} a
 * @property {number} b
 * @property {number} c
 * @property {number} d
 * @property {number} rotRad
 * @property {number} escalaX
 * @property {number} escalaY
 * @property {number} shear
 * @property {number} pivoX
 * @property {number} pivoY
 */

/**
 * @param {number} x
 * @param {number} y
 * @param {{ a: number, b: number, c: number, d: number }} m
 * @param {number} pivoX
 * @param {number} pivoY
 * @param {number} [shear]
 * @returns {TransformMundo}
 */
export function tmDe(x, y, m, pivoX, pivoY, shear = 0) {
  const ext = matExtrairRotEscala(m);
  return {
    x,
    y,
    a: m.a,
    b: m.b,
    c: m.c,
    d: m.d,
    rotRad: ext.rotRad,
    escalaX: ext.escalaX,
    escalaY: ext.escalaY,
    shear,
    pivoX,
    pivoY,
  };
}

/**
 * @param {TransformMundo} pai
 * @param {{ x: number, y: number, escala: number, rotacao: number, pivoX: number, pivoY: number, escalaX?: number, escalaY?: number, a?: number, b?: number, c?: number, d?: number }} no
 * @param {Object} [extra]
 * @param {number} [extra.rotExtraDeg]
 * @param {number} [extra.ox]
 * @param {number} [extra.oy]
 * @param {number} [extra.escalaX]
 * @param {number} [extra.escalaY]
 * @param {number} [extra.shear]
 * @returns {TransformMundo}
 */
export function resolverNo(pai, no, extra = {}) {
  const ox = extra.ox || 0;
  const oy = extra.oy || 0;
  const lx = no.x + ox;
  const ly = no.y + oy;
  const x = pai.x + pai.a * lx + pai.c * ly;
  const y = pai.y + pai.b * lx + pai.d * ly;

  const rotExtraDeg = extra.rotExtraDeg || 0;

  /** @type {{ a: number, b: number, c: number, d: number }} */
  let Lfilha;
  const sxNo = no.escalaX != null ? no.escalaX : (no.escala ?? 1);
  const syNo = no.escalaY != null ? no.escalaY : (no.escala ?? 1);
  if (no.a != null && no.d != null) {
    Lfilha = {
      a: no.a,
      b: no.b ?? 0,
      c: no.c ?? 0,
      d: no.d,
    };
    // Lab / IK: escala e rotação do painel por cima da matrix Flash (espelho etc.)
    const rotTotalDeg = (no.rotacao || 0) + rotExtraDeg;
    if (rotTotalDeg) {
      Lfilha = matMultiplicar(
        matDeRotShearEscala(grausParaRadianos(rotTotalDeg), 0, 1, 1),
        Lfilha,
      );
    }
    const ex = sxNo * (extra.escalaX ?? 1);
    const ey = syNo * (extra.escalaY ?? 1);
    if (ex !== 1 || ey !== 1) Lfilha = matEscalaLocal(Lfilha, ex, ey);
  } else {
    Lfilha = matDeRotShearEscala(
      grausParaRadianos(no.rotacao + rotExtraDeg),
      extra.shear || 0,
      sxNo * (extra.escalaX ?? 1),
      syNo * (extra.escalaY ?? 1),
    );
  }

  const L = matMultiplicar(
    { a: pai.a, b: pai.b, c: pai.c, d: pai.d },
    Lfilha,
  );
  return tmDe(
    x,
    y,
    L,
    no.pivoX,
    no.pivoY,
    (pai.shear || 0) + (extra.shear || 0),
  );
}
