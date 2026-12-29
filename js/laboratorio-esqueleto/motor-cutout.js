import { distanciaPontoSegmento } from "../minigame-penetracao/utilitarios.js";
import {
  SEGMENTOS_OSSO,
  criarEspessurasPadrao,
  normalizarEspessura,
} from "./dados-esqueleto.js";

/** Longe → perto (braços por cima do tronco). */
export const ORDEM_DESENHO_CUTOUT = [
  "canelaE",
  "canelaD",
  "coxaE",
  "coxaD",
  "quadrilE",
  "quadrilD",
  "tronco",
  "pescoco",
  "cabeca",
  "ombroE",
  "bracoE",
  "antebracoE",
  "ombroD",
  "bracoD",
  "antebracoD",
];

function anguloSegmento(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** Estende A/B ao longo do osso pra peças vizinhas se sobreporem nas juntas. */
export function estenderSegmento(a, b, extra) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const e = Math.max(0, extra);
  return {
    aExt: { x: a.x - ux * e, y: a.y - uy * e },
    bExt: { x: b.x + ux * e, y: b.y + uy * e },
    ux,
    uy,
    len,
  };
}

export function folgaJuntaDeEspessura(esp) {
  return Math.max(28, esp * 0.95);
}

function boundsDePontos(pontos, raio, margem, imgW, imgH) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pontos) {
    x0 = Math.min(x0, p.x - raio);
    y0 = Math.min(y0, p.y - raio);
    x1 = Math.max(x1, p.x + raio);
    y1 = Math.max(y1, p.y + raio);
  }
  x0 = Math.max(0, Math.floor(x0 - margem));
  y0 = Math.max(0, Math.floor(y0 - margem));
  x1 = Math.min(imgW, Math.ceil(x1 + margem));
  y1 = Math.min(imgH, Math.ceil(y1 + margem));
  return {
    x: x0,
    y: y0,
    w: Math.max(1, x1 - x0),
    h: Math.max(1, y1 - y0),
  };
}

function desenharFormaCapsula(ctx, a, b, raio) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy * raio;
  const py = ux * raio;

  ctx.moveTo(a.x + px, a.y + py);
  ctx.lineTo(b.x + px, b.y + py);
  ctx.arc(b.x, b.y, raio, Math.atan2(py, px), Math.atan2(-py, -px));
  ctx.lineTo(a.x - px, a.y - py);
  ctx.arc(a.x, a.y, raio, Math.atan2(-py, -px), Math.atan2(py, px));
}

/**
 * Máscara “gorda”: cápsula estendida + círculos nas juntas originais.
 * Assim ombro/cotovelo/quadril não comem pedaço um do outro.
 */
export function preencherMascaraOsso(ctx, a, b, esp, folgaJunta) {
  const { aExt, bExt } = estenderSegmento(a, b, folgaJunta);
  const raio = Math.max(6, esp);
  const raioJunta = raio * 1.08;

  ctx.beginPath();
  desenharFormaCapsula(ctx, aExt, bExt, raio);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(a.x, a.y, raioJunta, 0, Math.PI * 2);
  ctx.arc(b.x, b.y, raioJunta, 0, Math.PI * 2);
  ctx.fill();
}

/** Preview da mesma geometria usada no crop. */
export function tracarMascaraOsso(ctx, a, b, esp, folgaJunta) {
  const { aExt, bExt } = estenderSegmento(a, b, folgaJunta);
  const raio = Math.max(6, esp);
  ctx.beginPath();
  desenharFormaCapsula(ctx, aExt, bExt, raio);
  ctx.closePath();
}

/**
 * Cutout: cropar cada osso com máscara sobreposta nas juntas
 * (sem aqueles “círculos comendo” a arte).
 */
export function criarMotorCutout() {
  const pecas = new Map();
  let pronto = false;

  function limpar() {
    pecas.clear();
    pronto = false;
  }

  function reconstruir(img, poseBind, espessuras) {
    limpar();
    if (!img) return;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const mapaEsp = espessuras || criarEspessurasPadrao();

    for (const seg of SEGMENTOS_OSSO) {
      const a = poseBind[seg.a];
      const b = poseBind[seg.b];
      if (!a || !b) continue;

      const esp = normalizarEspessura(mapaEsp[seg.id], 50);
      const folga = folgaJuntaDeEspessura(esp);
      const { aExt, bExt } = estenderSegmento(a, b, folga);
      const raioBounds = esp * 1.1;
      const margem = Math.max(8, Math.round(esp * 0.25));
      const crop = boundsDePontos(
        [a, b, aExt, bExt],
        raioBounds,
        margem,
        iw,
        ih
      );

      const canvas = document.createElement("canvas");
      canvas.width = crop.w;
      canvas.height = crop.h;
      const ctx = canvas.getContext("2d");

      ctx.drawImage(
        img,
        crop.x,
        crop.y,
        crop.w,
        crop.h,
        0,
        0,
        crop.w,
        crop.h
      );

      // Máscara em canvas auxiliar + blur leve pra borda não ficar “carimbo”.
      const mask = document.createElement("canvas");
      mask.width = crop.w;
      mask.height = crop.h;
      const mctx = mask.getContext("2d");
      const aLocal = { x: a.x - crop.x, y: a.y - crop.y };
      const bLocal = { x: b.x - crop.x, y: b.y - crop.y };
      mctx.fillStyle = "#fff";
      preencherMascaraOsso(mctx, aLocal, bLocal, esp, folga);

      const blurPx = Math.max(2, Math.min(10, Math.round(esp * 0.08)));
      const soft = document.createElement("canvas");
      soft.width = crop.w;
      soft.height = crop.h;
      const sctx = soft.getContext("2d");
      sctx.filter = `blur(${blurPx}px)`;
      sctx.drawImage(mask, 0, 0);
      sctx.filter = "none";

      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(soft, 0, 0);
      ctx.globalCompositeOperation = "source-over";

      pecas.set(seg.id, {
        canvas,
        crop,
        angBind: anguloSegmento(a, b),
        aBind: { x: a.x, y: a.y },
        bBind: { x: b.x, y: b.y },
        lenBind: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        esp,
        folga,
      });
    }
    pronto = true;
  }

  function desenhar(ctx, poseAnim, { esticar = true } = {}) {
    if (!pronto) return;
    for (const id of ORDEM_DESENHO_CUTOUT) {
      const peca = pecas.get(id);
      const seg = SEGMENTOS_OSSO.find((s) => s.id === id);
      if (!peca || !seg) continue;
      const a = poseAnim[seg.a];
      const b = poseAnim[seg.b];
      if (!a || !b) continue;

      const angAnim = anguloSegmento(a, b);
      const lenAnim = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const escalaLen = esticar ? lenAnim / peca.lenBind : 1;

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(angAnim);
      if (Math.abs(escalaLen - 1) > 0.001) ctx.scale(escalaLen, 1);
      ctx.rotate(-peca.angBind);
      ctx.drawImage(
        peca.canvas,
        peca.crop.x - peca.aBind.x,
        peca.crop.y - peca.aBind.y
      );
      ctx.restore();
    }
  }

  function obterCrop(id) {
    return pecas.get(id)?.crop || null;
  }

  return {
    get pronto() {
      return pronto;
    },
    limpar,
    reconstruir,
    desenhar,
    obterCrop,
  };
}

export function pontoNaCapsulaOsso(px, py, a, b, raio, folgaJunta = 0) {
  const { aExt, bExt } = estenderSegmento(a, b, folgaJunta);
  return distanciaPontoSegmento(px, py, aExt.x, aExt.y, bExt.x, bExt.y) <= raio;
}
