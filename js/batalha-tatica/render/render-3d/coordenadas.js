import * as THREE from "three";

/** Tamanho de 1 tile em unidades de mundo. */
export const TAMANHO_TILE = 1;

const _v = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _planoChao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitA = new THREE.Vector3();
const _hitB = new THREE.Vector3();

/**
 * Centro do tile (x,y) → mundo. y da grade vira Z.
 * @param {number} tileX
 * @param {number} tileY
 * @param {number} [alturaY]
 */
export function tileParaMundo(tileX, tileY, alturaY = 0) {
  return {
    x: (tileX + 0.5) * TAMANHO_TILE,
    y: alturaY,
    z: (tileY + 0.5) * TAMANHO_TILE,
  };
}

/**
 * @param {number} wx
 * @param {number} wz
 */
export function mundoParaTile(wx, wz) {
  return {
    x: Math.floor(wx / TAMANHO_TILE),
    y: Math.floor(wz / TAMANHO_TILE),
  };
}

/**
 * @param {THREE.Camera} camera
 * @param {number} clientX
 * @param {number} clientY
 * @param {DOMRect | { left: number, top: number, width: number, height: number }} ret
 * @param {{ hit: THREE.Vector3 }} out
 * @returns {boolean}
 */
export function telaParaPontoChao(camera, clientX, clientY, ret, out) {
  const lx = clientX - ret.left;
  const ly = clientY - ret.top;
  _ndc.x = (lx / Math.max(1, ret.width)) * 2 - 1;
  _ndc.y = -((ly / Math.max(1, ret.height)) * 2 - 1);
  _ray.setFromCamera(_ndc, camera);
  const ok = _ray.ray.intersectPlane(_planoChao, out.hit);
  return Boolean(ok);
}

/**
 * Mundo → CSS local no canvas.
 * @param {THREE.Camera} camera
 * @param {number} wx
 * @param {number} wy
 * @param {number} wz
 * @param {number} larguraCss
 * @param {number} alturaCss
 */
export function mundoParaTela(camera, wx, wy, wz, larguraCss, alturaCss) {
  _v.set(wx, wy, wz).project(camera);
  return {
    x: (_v.x * 0.5 + 0.5) * larguraCss,
    y: (-_v.y * 0.5 + 0.5) * alturaCss,
  };
}

/**
 * Direção de pan no chão a partir de delta de tela (px).
 * Dois raycasts no plano Y=0 — válido em orto, perspectiva e mid-morph.
 * @param {THREE.Camera} camera
 * @param {number} dxPx
 * @param {number} dyPx
 * @param {number} larguraCss
 * @param {number} alturaCss
 */
export function deltaTelaParaDeltaChao(
  camera,
  dxPx,
  dyPx,
  larguraCss,
  alturaCss,
) {
  const ret = { left: 0, top: 0, width: larguraCss, height: alturaCss };
  const cx = larguraCss * 0.5;
  const cy = alturaCss * 0.5;
  const outA = { hit: _hitA };
  const outB = { hit: _hitB };
  const okA = telaParaPontoChao(camera, cx, cy, ret, outA);
  const okB = telaParaPontoChao(camera, cx + dxPx, cy + dyPx, ret, outB);
  if (okA && okB) {
    // Grab-drag: puxar o mapa na direção do mouse.
    return {
      x: _hitA.x - _hitB.x,
      z: _hitA.z - _hitB.z,
    };
  }
  return { x: 0, z: 0 };
}
