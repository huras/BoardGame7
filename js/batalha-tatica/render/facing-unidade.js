/**
 * Facing de unidade em 8 direções (estilo Ragnarok).
 * 0 = N, 1 = NE, 2 = E, 3 = SE, 4 = S, 5 = SW, 6 = W, 7 = NW.
 */

/** Ângulos no mesmo espaço de facingDeDelta (atan2(dx, −dy)): 0 = N. */
const ANGULO_POR_FACING = Object.freeze([
  0, // N
  Math.PI / 4, // NE
  Math.PI / 2, // E
  (3 * Math.PI) / 4, // SE
  Math.PI, // S
  (-3 * Math.PI) / 4, // SW
  -Math.PI / 2, // W
  -Math.PI / 4, // NW
]);

/**
 * @param {number} dx
 * @param {number} dy  tile Y (sul positivo)
 * @returns {number | null} 0..7 ou null se parado
 */
export function facingDeDelta(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return null;
  // atan2(dx, -dy): 0 = norte (dy−), π/2 = leste
  const ang = Math.atan2(dx, -dy);
  return quantizarFacing(ang);
}

/**
 * @param {number} anguloRad — 0 = norte (dy−), +π/2 = leste (via atan2(dx,-dy))
 * @returns {number} 0..7
 */
export function quantizarFacing(anguloRad) {
  let a = anguloRad;
  while (a <= -Math.PI) a += Math.PI * 2;
  while (a > Math.PI) a -= Math.PI * 2;
  const idx = Math.round(a / (Math.PI / 4));
  return ((idx % 8) + 8) % 8;
}

/**
 * Facing de mundo → relativo à câmera (o que o billboard deve mostrar).
 * Câmera em yaw 0 fica em +Z olhando −Z (de sul → norte); “longe da câmera”
 * no chão = ângulo −yaw → costas. Somar yaw alinha movimento na tela com
 * frente / lado / costas.
 * @param {number} facingMundo 0..7
 * @param {number} yawCameraRad
 */
export function facingRelativoCamera(facingMundo, yawCameraRad) {
  const angMundo = ANGULO_POR_FACING[((facingMundo | 0) + 8) % 8];
  const yaw = Number.isFinite(yawCameraRad) ? yawCameraRad : 0;
  return quantizarFacing(angMundo + yaw);
}

/**
 * Aplica facing na unidade se o delta for significativo.
 * @param {object} unidade
 * @param {number} dx
 * @param {number} dy
 */
export function atualizarFacingUnidade(unidade, dx, dy) {
  if (!unidade) return;
  const f = facingDeDelta(dx, dy);
  if (f == null) return;
  unidade.facing = f;
}

/**
 * @param {object | null | undefined} unidade
 * @param {number} [fallback=4] sul
 */
export function obterFacingUnidade(unidade, fallback = 4) {
  const f = unidade?.facing;
  if (Number.isFinite(f)) return ((f | 0) + 8) % 8;
  return fallback;
}
