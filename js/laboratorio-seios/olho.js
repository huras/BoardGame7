/**
 * Desenho do olho com clipping via pupil-mask (estilo PSD / Live2D).
 * Buffer em escala fixa; camadas usam matrix 2×2 completa (sem perder shear do olho D).
 */

import { matAplicar, matInversa, matMultiplicar } from "./matriz.js";

/**
 * @typedef {import("./hierarquia.js").TransformMundo} TransformMundo
 * @typedef {import("./recursos.js").Textura} Textura
 */

const ESCALA_BUF_OLHO = 3;
const PAD_LOGICO = 48;

/**
 * @param {TransformMundo} pai
 * @param {number} wx
 * @param {number} wy
 */
function mundoParaLocal(pai, wx, wy) {
  const inv = matInversa({ a: pai.a, b: pai.b, c: pai.c, d: pai.d });
  if (!inv) return { x: 0, y: 0 };
  return matAplicar(inv, wx - pai.x, wy - pai.y);
}

/**
 * @returns {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }}
 */
function criarBufferMascara() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("2D context indisponível pro buffer do olho");
  return { canvas, ctx };
}

/**
 * @param {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }} buffer
 * @param {CanvasRenderingContext2D} ctxCena
 * @param {Textura} imgMascara
 * @param {TransformMundo} tmMascara
 * @param {number} opMascara
 * @param {{ img: Textura, tm: TransformMundo, op: number }[]} camadas
 */
export function desenharCamadasComMascara(
  buffer,
  ctxCena,
  imgMascara,
  tmMascara,
  opMascara,
  camadas,
) {
  const mw = imgMascara.largura || 1;
  const mh = imgMascara.altura || 1;
  const s = ESCALA_BUF_OLHO;
  const pad = PAD_LOGICO * s;
  const bw = Math.ceil(mw * s + pad * 2);
  const bh = Math.ceil(mh * s + pad * 2);

  if (buffer.canvas.width !== bw || buffer.canvas.height !== bh) {
    buffer.canvas.width = bw;
    buffer.canvas.height = bh;
  }
  const bctx = buffer.ctx;
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.clearRect(0, 0, bw, bh);
  bctx.imageSmoothingEnabled = true;

  const origemX = pad + tmMascara.pivoX * mw * s;
  const origemY = pad + tmMascara.pivoY * mh * s;

  const Lmask = {
    a: tmMascara.a,
    b: tmMascara.b,
    c: tmMascara.c,
    d: tmMascara.d,
  };
  const invMask = matInversa(Lmask);

  for (const camada of camadas) {
    const local = mundoParaLocal(tmMascara, camada.tm.x, camada.tm.y);
    const Lcam = {
      a: camada.tm.a,
      b: camada.tm.b,
      c: camada.tm.c,
      d: camada.tm.d,
    };
    // Relativa completa: Lmask⁻¹ · Lcam (preserva flip/shear do right-eye)
    const rel = invMask
      ? matMultiplicar(invMask, Lcam)
      : Lcam;

    const tex = camada.img;
    bctx.save();
    bctx.globalAlpha = camada.op;
    // 1 unidade lógica → s px no buffer
    bctx.setTransform(
      rel.a * s,
      rel.b * s,
      rel.c * s,
      rel.d * s,
      origemX + local.x * s,
      origemY + local.y * s,
    );
    bctx.drawImage(
      tex.fonte,
      0,
      0,
      tex.bw,
      tex.bh,
      -camada.tm.pivoX * tex.largura,
      -camada.tm.pivoY * tex.altura,
      tex.largura,
      tex.altura,
    );
    bctx.restore();
  }

  bctx.save();
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalCompositeOperation = "destination-in";
  bctx.globalAlpha = opMascara;
  bctx.drawImage(
    imgMascara.fonte,
    0,
    0,
    imgMascara.bw,
    imgMascara.bh,
    pad,
    pad,
    mw * s,
    mh * s,
  );
  bctx.restore();

  ctxCena.save();
  ctxCena.translate(tmMascara.x, tmMascara.y);
  ctxCena.transform(tmMascara.a, tmMascara.b, tmMascara.c, tmMascara.d, 0, 0);
  ctxCena.drawImage(
    buffer.canvas,
    0,
    0,
    bw,
    bh,
    -tmMascara.pivoX * mw - PAD_LOGICO,
    -tmMascara.pivoY * mh - PAD_LOGICO,
    mw + PAD_LOGICO * 2,
    mh + PAD_LOGICO * 2,
  );
  ctxCena.restore();
}

export function criarBufferOlho() {
  return criarBufferMascara();
}
