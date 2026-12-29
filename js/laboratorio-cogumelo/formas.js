/**
 * Silhuetas compartilhadas entre render e colisão pixel-perfect.
 * A máscara de hit usa exatamente estas formas (sem glow/brilho).
 */

/** Path unitário do coração (centro ~miolo, altura ~1). */
export const PATH_CORACAO = (() => {
  const p = new Path2D();
  p.moveTo(0, 0.28);
  p.bezierCurveTo(0, 0.05, -0.42, -0.22, -0.55, 0.08);
  p.bezierCurveTo(-0.72, 0.42, -0.18, 0.72, 0, 0.95);
  p.bezierCurveTo(0.18, 0.72, 0.72, 0.42, 0.55, 0.08);
  p.bezierCurveTo(0.42, -0.22, 0, 0.05, 0, 0.28);
  p.closePath();
  return p;
})();

/** Extensão local do path do coração (antes de escala/rotação). */
export const CORACAO_LOCAL = {
  minX: -0.72,
  maxX: 0.72,
  minY: -0.22,
  maxY: 0.95,
};

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, tamanho: number, rotacao: number }} coracao
 * @param {string} [cor]
 */
export function desenharSilhuetaCoracao(ctx, coracao, cor = "#fff") {
  const s = coracao.tamanho;
  ctx.save();
  ctx.translate(coracao.x, coracao.y);
  ctx.rotate(coracao.rotacao);
  ctx.scale(s, s);
  ctx.fillStyle = cor;
  ctx.fill(PATH_CORACAO);
  ctx.restore();
}

/**
 * Silhueta sólida do cogumelo (chapéu + haste) — mesma geometria do render.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   x: number,
 *   y: number,
 *   raio: number,
 *   squashX: number,
 *   squashY: number,
 *   bob: number,
 * }} cog
 * @param {string} [cor]
 */
export function desenharSilhuetaCogumelo(ctx, cog, cor = "#fff") {
  const r = cog.raio;
  const cy = cog.y + cog.bob * 0.35;
  ctx.save();
  ctx.translate(cog.x, cy);
  ctx.scale(cog.squashX, cog.squashY);
  ctx.fillStyle = cor;

  const hasteW = r * 0.55;
  const hasteH = r * 0.95;
  ctx.fillRect(-hasteW * 0.5, -r * 0.05, hasteW, hasteH);

  ctx.beginPath();
  ctx.ellipse(0, -r * 0.15, r * 1.05, r * 0.85, 0, Math.PI, 0, false);
  ctx.lineTo(r * 1.05, -r * 0.05);
  ctx.quadraticCurveTo(0, r * 0.2, -r * 1.05, -r * 0.05);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * AABB eixo-alinhado do coração após rotação/escala.
 * @param {{ x: number, y: number, tamanho: number, rotacao: number }} c
 */
export function obterAabbCoracao(c) {
  const { minX, maxX, minY, maxY } = CORACAO_LOCAL;
  const cos = Math.cos(c.rotacao);
  const sin = Math.sin(c.rotacao);
  const s = c.tamanho;
  const pts = [
    [minX * s, minY * s],
    [maxX * s, minY * s],
    [minX * s, maxY * s],
    [maxX * s, maxY * s],
  ];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [lx, ly] of pts) {
    const wx = c.x + lx * cos - ly * sin;
    const wy = c.y + lx * sin + ly * cos;
    if (wx < x0) x0 = wx;
    if (wy < y0) y0 = wy;
    if (wx > x1) x1 = wx;
    if (wy > y1) y1 = wy;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * AABB do cogumelo (chapéu+haste) com squash/bob.
 * @param {{
 *   x: number,
 *   y: number,
 *   raio: number,
 *   squashX: number,
 *   squashY: number,
 *   bob: number,
 * }} cog
 */
export function obterAabbCogumelo(cog) {
  const r = cog.raio;
  const cy = cog.y + cog.bob * 0.35;
  const halfW = r * 1.05 * cog.squashX;
  const top = cy + (-r * 1.0) * cog.squashY;
  const bottom = cy + (r * 0.95) * cog.squashY;
  return {
    x: cog.x - halfW,
    y: top,
    w: halfW * 2,
    h: bottom - top,
  };
}

/**
 * @param {{ x: number, y: number, w: number, h: number }} a
 * @param {{ x: number, y: number, w: number, h: number }} b
 */
export function aabbIntersecta(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * @param {{ x: number, y: number, w: number, h: number }} a
 * @param {{ x: number, y: number, w: number, h: number }} b
 */
export function aabbIntersecao(a, b) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  return { x, y, w: x1 - x, h: y1 - y };
}
