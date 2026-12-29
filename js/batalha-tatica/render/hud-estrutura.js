/** HP de paliçada / estruturas: só se danificada ou logo após hit. */

const MS_APOS_HIT = 2000;

/** @type {Map<string, number>} */
const ultimoHit = new Map();

/**
 * @param {string} id
 */
export function marcarHitEstrutura(id) {
  if (!id) return;
  ultimoHit.set(id, performance.now());
}

/**
 * @param {object} unidade
 * @param {number} [agora]
 */
export function deveMostrarHpEstrutura(unidade, agora = performance.now()) {
  if (!unidade?.estrutura || unidade.viva === false) return false;
  const hpMax = Math.max(1, unidade.hpMax ?? 1);
  const hp = unidade.hp ?? hpMax;
  if (hp < hpMax) return true;
  const t = ultimoHit.get(unidade.id);
  if (t == null) return false;
  return agora - t < MS_APOS_HIT;
}
