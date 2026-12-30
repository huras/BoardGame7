/** Fração do dano que passa com o escudo erguido de frente para o golpe. */
export const REDUCAO_BLOQUEIO = 0.22;
/** Cosseno mínimo entre a frente do corpo e a origem do golpe para o bloqueio valer. */
export const CONE_BLOQUEIO = 0.15;

/**
 * Dano depois do escudo. Sem origem, o bloqueio ainda corta o golpe (explosão próxima).
 * @param {number} valor
 * @param {{ bloqueando: boolean, frenteX: number, frenteZ: number, origemX?: number | null, origemZ?: number | null, corpoX: number, corpoZ: number }} p
 */
export function danoAposBloqueio(valor, p) {
  if (!p.bloqueando || valor <= 0) return valor;
  if (p.origemX == null || p.origemZ == null) return valor * REDUCAO_BLOQUEIO;
  const dx = p.origemX - p.corpoX;
  const dz = p.origemZ - p.corpoZ;
  const h = Math.hypot(dx, dz);
  if (h < 1e-4) return valor * REDUCAO_BLOQUEIO;
  const frente = (dx * p.frenteX + dz * p.frenteZ) / h;
  if (frente < CONE_BLOQUEIO) return valor;
  return valor * REDUCAO_BLOQUEIO;
}
