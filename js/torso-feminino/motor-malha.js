/**
 * Malha texturizada + morph paramétrico (técnica do laboratorio-esqueleto).
 * Triângulos com clip+affine — qualidade AAA da pintura preservada.
 */

import { ANCORAS, BIND_ALTURA, BIND_LARGURA, PARAMS_BIND } from "./ancoras-bind.js";
import { clampar, lerp } from "./utilitarios.js";

const COLUNAS = 19;
const LINHAS = 29;

function pesoGauss(dist, raio) {
  if (raio <= 1) return 0;
  const t = dist / raio;
  return Math.exp(-t * t * 2.3);
}

function bandaY(y, centro, meia) {
  return pesoGauss(Math.abs(y - centro), meia);
}

/**
 * Deslocamento de um vértice bind → anim a partir dos params.
 * @param {number} x
 * @param {number} y
 * @param {import("./params.js").ParamsTorso} params
 */
export function deslocarVertice(x, y, params) {
  const a = ANCORAS;
  const cx = a.cx;
  let dx = 0;
  let dy = 0;

  const fOmbro = params.ombros / PARAMS_BIND.ombros;
  const fCaixa = params.caixa / PARAMS_BIND.caixa;
  const fCintura =
    params.cintura / PARAMS_BIND.cintura -
    (params.curvaLombar - PARAMS_BIND.curvaLombar) * 0.22;
  const fQuadril = params.quadril / PARAMS_BIND.quadril;
  const fPescoco = params.pescoco / PARAMS_BIND.pescoco;
  const fComp = params.comprimento / PARAMS_BIND.comprimento;

  // Escala vertical a partir do ombro
  dy += (y - a.yOmbro) * (fComp - 1) * 0.92;

  const wPesc = bandaY(y, a.yPescoco, 55);
  dx += (x - cx) * (fPescoco - 1) * wPesc * 0.85;

  const wOmb = bandaY(y, a.yOmbro, 70);
  dx += (x - cx) * (fOmbro - 1) * wOmb;

  const wCai = bandaY(y, (a.yOmbro + a.yInfra) * 0.5, 95);
  dx += (x - cx) * (fCaixa - 1) * wCai * 0.9;

  const wCin = bandaY(y, a.yCintura, 85);
  dx += (x - cx) * (fCintura - 1) * wCin;

  const wQua = bandaY(y, a.yQuadril, 100);
  dx += (x - cx) * (fQuadril - 1) * wQua;

  // —— Seios (inflate local + separação / altura / queda) ——
  const fTam = params.seiosTamanho / PARAMS_BIND.seiosTamanho;
  const dSep =
    (params.seiosSeparacao - PARAMS_BIND.seiosSeparacao) * a.meioCaixa * 0.55;
  const dAlt =
    (PARAMS_BIND.seiosAltura - params.seiosAltura) * (a.yInfra - a.yOmbro) * 0.55;
  const dQueda =
    (params.seiosQueda - PARAMS_BIND.seiosQueda) * 42;
  const dProj =
    (params.seiosProjecao - PARAMS_BIND.seiosProjecao) * 0.12;

  function morphSeio(sx, sy, r, sinal, assimFator) {
    const f = fTam * assimFator;
    const w = pesoGauss(Math.hypot(x - sx, y - sy), r * 1.35);
    if (w < 0.01) return;
    dx += (x - sx) * (f - 1 + dProj) * w;
    dy += (y - sy) * (f - 1) * w * 0.88;
    dx += sinal * dSep * w;
    dy += dAlt * w;
    const abaixo = clampar((y - sy) / (r * 0.9), 0, 1);
    dy += dQueda * abaixo * w;
  }

  const assim = params.seiosAssimetria;
  morphSeio(a.seioE.x, a.seioE.y, a.seioE.r, -1, 1 + assim * 0.45);
  morphSeio(a.seioD.x, a.seioD.y, a.seioD.r, 1, 1 - assim * 0.45);

  return { x: x + dx, y: y + dy };
}

export function criarMotorMalha() {
  const estado = {
    pronto: false,
    cols: COLUNAS,
    rows: LINHAS,
    uvs: /** @type {Float32Array | null} */ (null),
    bindXY: /** @type {Float32Array | null} */ (null),
    animXY: /** @type {Float32Array | null} */ (null),
    off: document.createElement("canvas"),
    ctxOff: /** @type {CanvasRenderingContext2D | null} */ (null),
  };
  estado.ctxOff = estado.off.getContext("2d", { alpha: true });

  function reconstruir() {
    const total = COLUNAS * LINHAS;
    estado.uvs = new Float32Array(total * 2);
    estado.bindXY = new Float32Array(total * 2);
    estado.animXY = new Float32Array(total * 2);

    // Malha cobre a figura com margem
    const x0 = 40;
    const y0 = 40;
    const x1 = BIND_LARGURA - 40;
    const y1 = BIND_ALTURA - 40;

    let i = 0;
    for (let r = 0; r < LINHAS; r++) {
      for (let c = 0; c < COLUNAS; c++) {
        const u = c / (COLUNAS - 1);
        const v = r / (LINHAS - 1);
        const x = lerp(x0, x1, u);
        const y = lerp(y0, y1, v);
        estado.uvs[i * 2] = x / BIND_LARGURA;
        estado.uvs[i * 2 + 1] = y / BIND_ALTURA;
        estado.bindXY[i * 2] = x;
        estado.bindXY[i * 2 + 1] = y;
        estado.animXY[i * 2] = x;
        estado.animXY[i * 2 + 1] = y;
        i += 1;
      }
    }
    estado.pronto = true;
  }

  /**
   * @param {import("./params.js").ParamsTorso} params
   */
  function atualizarVertices(params) {
    if (!estado.pronto || !estado.bindXY || !estado.animXY) reconstruir();
    const total = COLUNAS * LINHAS;
    const bind = estado.bindXY;
    const anim = estado.animXY;
    for (let i = 0; i < total; i++) {
      const p = deslocarVertice(bind[i * 2], bind[i * 2 + 1], params);
      anim[i * 2] = p.x;
      anim[i * 2 + 1] = p.y;
    }
  }

  function indice(c, r) {
    return r * COLUNAS + c;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {CanvasImageSource} img
   * @param {number} nw
   * @param {number} nh
   * @param {number} i0
   * @param {number} i1
   * @param {number} i2
   */
  function desenharTriangulo(ctx, img, nw, nh, i0, i1, i2) {
    const uvs = estado.uvs;
    const anim = estado.animXY;
    if (!uvs || !anim) return;

    const u0 = uvs[i0 * 2] * nw;
    const v0 = uvs[i0 * 2 + 1] * nh;
    const u1 = uvs[i1 * 2] * nw;
    const v1 = uvs[i1 * 2 + 1] * nh;
    const u2 = uvs[i2 * 2] * nw;
    const v2 = uvs[i2 * 2 + 1] * nh;

    const x0 = anim[i0 * 2];
    const y0 = anim[i0 * 2 + 1];
    const x1 = anim[i1 * 2];
    const y1 = anim[i1 * 2 + 1];
    const x2 = anim[i2 * 2];
    const y2 = anim[i2 * 2 + 1];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.clip();

    const denom = (u0 - u2) * (v1 - v2) - (u1 - u2) * (v0 - v2);
    if (Math.abs(denom) < 1e-6) {
      ctx.restore();
      return;
    }
    const m11 = ((x0 - x2) * (v1 - v2) - (x1 - x2) * (v0 - v2)) / denom;
    const m12 = ((x0 - x2) * (u2 - u1) - (x1 - x2) * (u2 - u0)) / denom;
    const m21 = ((y0 - y2) * (v1 - v2) - (y1 - y2) * (v0 - v2)) / denom;
    const m22 = ((y0 - y2) * (u2 - u1) - (y1 - y2) * (u2 - u0)) / denom;
    const dx = x2 - m11 * u2 - m12 * v2;
    const dy = y2 - m21 * u2 - m22 * v2;
    ctx.setTransform(m11, m21, m12, m22, dx, dy);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctxDestino
   * @param {CanvasImageSource & { width?: number, naturalWidth?: number, naturalHeight?: number, height?: number }} img
   * @param {number} destX
   * @param {number} destY
   * @param {number} destW
   * @param {number} destH
   */
  function desenhar(ctxDestino, img, destX, destY, destW, destH) {
    if (!estado.pronto) reconstruir();
    const nw = /** @type {number} */ (img.naturalWidth || img.width || BIND_LARGURA);
    const nh = /** @type {number} */ (img.naturalHeight || img.height || BIND_ALTURA);
    const off = estado.off;
    const ctxOff = estado.ctxOff;
    if (!ctxOff) return;

    if (off.width !== nw || off.height !== nh) {
      off.width = nw;
      off.height = nh;
    }
    ctxOff.setTransform(1, 0, 0, 1, 0, 0);
    ctxOff.clearRect(0, 0, nw, nh);

    for (let r = 0; r < LINHAS - 1; r++) {
      for (let c = 0; c < COLUNAS - 1; c++) {
        const i00 = indice(c, r);
        const i10 = indice(c + 1, r);
        const i01 = indice(c, r + 1);
        const i11 = indice(c + 1, r + 1);
        desenharTriangulo(ctxOff, img, nw, nh, i00, i10, i11);
        desenharTriangulo(ctxOff, img, nw, nh, i00, i11, i01);
      }
    }

    ctxDestino.drawImage(off, destX, destY, destW, destH);
  }

  return {
    get pronto() {
      return estado.pronto;
    },
    reconstruir,
    atualizarVertices,
    desenhar,
    cols: COLUNAS,
    rows: LINHAS,
  };
}
