/** Matemática 2D compartilhada do esqueleto humanoide. */

export function distancia(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function pontoNoCirculo(px, py, cx, cy, raio) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= raio * raio;
}

export function distanciaPontoSegmento(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const ab2 = abx * abx + aby * aby;
  if (ab2 < 1e-12) return Math.hypot(apx, apy);
  let t = (apx * abx + apy * aby) / ab2;
  t = Math.min(1, Math.max(0, t));
  const qx = ax + abx * t;
  const qy = ay + aby * t;
  return Math.hypot(px - qx, py - qy);
}

export function anguloDe(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function pontoPolar(ox, oy, angulo, comprimento) {
  return {
    x: ox + Math.cos(angulo) * comprimento,
    y: oy + Math.sin(angulo) * comprimento,
  };
}

export function rotacionarEmTorno(px, py, ox, oy, delta) {
  const cos = Math.cos(delta);
  const sen = Math.sin(delta);
  const dx = px - ox;
  const dy = py - oy;
  return {
    x: ox + dx * cos - dy * sen,
    y: oy + dx * sen + dy * cos,
  };
}

export function clampar(valor, min, max) {
  return Math.min(max, Math.max(min, valor));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clonarVec2(v) {
  return { x: v.x, y: v.y };
}
