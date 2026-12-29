import { MARGEM_ALCANCE_DESIGN } from "./espaco-cena.js";

export function grausParaRadianos(graus) {
  return (graus * Math.PI) / 180;
}

export function radianosParaGraus(rad) {
  return (rad * 180) / Math.PI;
}

export function normalizarGraus(graus) {
  let g = graus % 360;
  if (g > 180) g -= 360;
  if (g <= -180) g += 360;
  return g;
}

/** Diferença assinada a−b no intervalo (−180, 180]. */
export function diffAnguloGraus(a, b) {
  return normalizarGraus(a - b);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function distancia(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

/** Ângulo em graus de (ax,ay) → (bx,by). */
export function anguloEntrePontosGraus(ax, ay, bx, by) {
  return radianosParaGraus(Math.atan2(by - ay, bx - ax));
}

/**
 * Alcance genérico (mira): base consegue “enxergar” o alvo.
 * Comprimentos em espaço de design (pixels da cena).
 */
export function alvoAoAlcance(penis, alvo, multAvanco = 1, raioBuceta = 40) {
  const mult = Number.isFinite(multAvanco) ? multAvanco : 1;
  const raio =
    penis.comprimento +
    penis.avancoMax * mult +
    Math.max(4, raioBuceta) +
    MARGEM_ALCANCE_DESIGN;
  const dist = distancia(penis.x, penis.y, alvo.x, alvo.y);
  return { aoAlcance: dist <= raio && dist > 0.5, dist, raio };
}

export function calcularRaioEstocada(penis, multAvanco = 1, raioBuceta = 40) {
  const mult = Number.isFinite(multAvanco) ? multAvanco : 1;
  return (
    penis.comprimento +
    penis.avancoMax * mult +
    Math.max(4, raioBuceta) +
    MARGEM_ALCANCE_DESIGN
  );
}

export function pontoNoCirculo(px, py, cx, cy, raio) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= raio * raio;
}

/** Distância de ponto a segmento (ax,ay)→(bx,by). */
export function distanciaPontoSegmento(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const ab2 = abx * abx + aby * aby;
  if (ab2 < 1e-8) return Math.hypot(apx, apy);
  const t = Math.min(1, Math.max(0, (apx * abx + apy * aby) / ab2));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

/** Hit em cápsula (segmento + raio). */
export function pontoNaCapsula(px, py, ax, ay, bx, by, raio) {
  return distanciaPontoSegmento(px, py, ax, ay, bx, by) <= raio;
}

export function copiarPonto(destino, origem) {
  destino.x = origem.x;
  destino.y = origem.y;
}

export function deslocarPonto(ponto, dx, dy) {
  ponto.x += dx;
  ponto.y += dy;
}
