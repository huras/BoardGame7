/** Helpers puros do lab de torso. */

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clampar(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export function misturarHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255;
  const ag = (pa >> 8) & 255;
  const ab = pa & 255;
  const br = (pb >> 16) & 255;
  const bg = (pb >> 8) & 255;
  const bb = pb & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

export function hexParaRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Catmull-Rom → cúbicas para Path2D fechado. */
export function tracarFechadoCubico(ctx, pontos, tensao = 0.22) {
  const n = pontos.length;
  if (n < 3) return;
  ctx.moveTo(pontos[0].x, pontos[0].y);
  for (let i = 0; i < n; i++) {
    const p0 = pontos[(i - 1 + n) % n];
    const p1 = pontos[i];
    const p2 = pontos[(i + 1) % n];
    const p3 = pontos[(i + 2) % n];
    ctx.bezierCurveTo(
      p1.x + (p2.x - p0.x) * tensao,
      p1.y + (p2.y - p0.y) * tensao,
      p2.x - (p3.x - p1.x) * tensao,
      p2.y - (p3.y - p1.y) * tensao,
      p2.x,
      p2.y
    );
  }
  ctx.closePath();
}

export function tracarAbertoCubico(ctx, pontos, tensao = 0.2) {
  const n = pontos.length;
  if (n < 2) return;
  ctx.moveTo(pontos[0].x, pontos[0].y);
  if (n === 2) {
    ctx.lineTo(pontos[1].x, pontos[1].y);
    return;
  }
  for (let i = 0; i < n - 1; i++) {
    const p0 = pontos[Math.max(0, i - 1)];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[Math.min(n - 1, i + 2)];
    ctx.bezierCurveTo(
      p1.x + (p2.x - p0.x) * tensao,
      p1.y + (p2.y - p0.y) * tensao,
      p2.x - (p3.x - p1.x) * tensao,
      p2.y - (p3.y - p1.y) * tensao,
      p2.x,
      p2.y
    );
  }
}

export function amostraArcoElipse(cx, cy, rx, ry, ang0, ang1, n, queda = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ang = lerp(ang0, ang1, t);
    const sin = Math.sin(ang);
    const cos = Math.cos(ang);
    let escY = 1;
    let escX = 1;
    if (sin > 0) {
      escY += queda * 0.2 * sin;
      escX += queda * 0.05 * sin;
    }
    pts.push({ x: cx + cos * rx * escX, y: cy + sin * ry * escY });
  }
  return pts;
}
