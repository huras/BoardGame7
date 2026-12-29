/**
 * Bake de tom de pele a partir da textura bind (multiply relativo à base clara).
 * Cache por chave de tom — zero custo no laço além de drawImage.
 */

import { TOMS_PELE } from "./params.js";

const PELE_BASE_REF = { r: 240, g: 200, b: 180 };

/**
 * @param {HTMLImageElement | HTMLCanvasElement} fonte
 * @param {keyof typeof TOMS_PELE} tom
 * @returns {HTMLCanvasElement}
 */
export function bakearTomPele(fonte, tom) {
  const w = /** @type {number} */ (
    "naturalWidth" in fonte ? fonte.naturalWidth || fonte.width : fonte.width
  );
  const h = /** @type {number} */ (
    "naturalHeight" in fonte ? fonte.naturalHeight || fonte.height : fonte.height
  );
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.drawImage(fonte, 0, 0);
  if (tom === "clara") return canvas;

  const alvo = TOMS_PELE[tom] || TOMS_PELE.clara;
  const hex = alvo.base;
  const n = parseInt(hex.slice(1), 16);
  const tr = (n >> 16) & 255;
  const tg = (n >> 8) & 255;
  const tb = n & 255;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const br = PELE_BASE_REF.r || 1;
  const bg = PELE_BASE_REF.g || 1;
  const bb = PELE_BASE_REF.b || 1;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 8) continue;
    // Só tingir pixels “pele” (não linhas escuras / fundo cinza)
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum < 55 || (sat < 12 && lum > 140)) continue;

    d[i] = Math.min(255, (r / br) * tr);
    d[i + 1] = Math.min(255, (g / bg) * tg);
    d[i + 2] = Math.min(255, (b / bb) * tb);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * @param {HTMLImageElement} imgBind
 */
export function criarCacheTons(imgBind) {
  /** @type {Map<string, HTMLCanvasElement>} */
  const cache = new Map();

  /**
   * @param {keyof typeof TOMS_PELE} tom
   */
  function obter(tom) {
    const chave = String(tom);
    let c = cache.get(chave);
    if (!c) {
      c = bakearTomPele(imgBind, tom);
      cache.set(chave, c);
    }
    return c;
  }

  return { obter, limpar: () => cache.clear() };
}
