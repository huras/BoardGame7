/**
 * Eixos da vista: normal da face jogável + norte do tile (cima da arte / camera.up).
 * Em todo plano, a câmera sobe para o norte do tile.
 */

import { cantosChanfro } from "./chanfro-geo.js";

/** Norte do sobresolo (−Z): cima da arte no XZ e nas paredes YZ. */
export const NORTE_SOBRESOLO = Object.freeze({ x: 0, y: 0, z: -1 });

/**
 * @param {{ x: number, y: number, z: number }} normal
 * @param {{ x: number, y: number, z: number }} nortePreferido
 */
function projetarNorteNoPlano(normal, nortePreferido) {
  const dot =
    nortePreferido.x * normal.x +
    nortePreferido.y * normal.y +
    nortePreferido.z * normal.z;
  let cx = nortePreferido.x - normal.x * dot;
  let cy = nortePreferido.y - normal.y * dot;
  let cz = nortePreferido.z - normal.z * dot;
  let len = Math.hypot(cx, cy, cz);
  if (len < 1e-4) {
    // Norte colinear à normal: tenta −Y, depois +X
    const fallback = Math.abs(normal.y) < 0.9
      ? { x: 0, y: -1, z: 0 }
      : { x: 1, y: 0, z: 0 };
    const d2 =
      fallback.x * normal.x + fallback.y * normal.y + fallback.z * normal.z;
    cx = fallback.x - normal.x * d2;
    cy = fallback.y - normal.y * d2;
    cz = fallback.z - normal.z * d2;
    len = Math.hypot(cx, cy, cz) || 1;
  }
  const inv = 1 / len;
  return { x: cx * inv, y: cy * inv, z: cz * inv };
}

/**
 * @param {object} casa
 * @returns {{ normal: { x: number, y: number, z: number }, cima: { x: number, y: number, z: number } }}
 */
export function eixosVisuaisDaCasa(casa) {
  if (!casa || casa.plano === "xz") {
    return {
      normal: { x: 0, y: 1, z: 0 },
      // Top-down: norte do tabuleiro no topo da tela
      cima: { ...NORTE_SOBRESOLO },
    };
  }

  if (casa.plano === "chanfro" || casa.chanfro) {
    const { normalFace } = cantosChanfro(casa);
    return {
      normal: { ...normalFace },
      cima: projetarNorteNoPlano(normalFace, NORTE_SOBRESOLO),
    };
  }

  if (casa.plano === "yz") {
    const sx = (casa.normal?.x ?? 1) >= 0 ? 1 : -1;
    const normal = { x: sx, y: 0, z: 0 };
    return {
      normal,
      cima: projetarNorteNoPlano(normal, NORTE_SOBRESOLO),
    };
  }

  if (casa.plano === "xy") {
    const sz = (casa.normal?.z ?? 1) >= 0 ? 1 : -1;
    const normal = { x: 0, y: 0, z: sz };
    // Norte do tile = cima da arte após rotação (±Y)
    return {
      normal,
      cima: projetarNorteNoPlano(normal, { x: 0, y: sz >= 0 ? 1 : -1, z: 0 }),
    };
  }

  return {
    normal: { x: 0, y: 1, z: 0 },
    cima: { ...NORTE_SOBRESOLO },
  };
}
