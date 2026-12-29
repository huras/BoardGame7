/**
 * Progressão do jogador — XP diário, cartas e curva de nível.
 *
 * Nível 1→2: 30 XP. Depois: 30 × nível atual (60, 90, …).
 * Subir de nível: +1 PV máx (cura +1) e +1 FOR.
 */

/** XP necessário para sair do nível atual (entrar no próximo). */
export function xpNecessarioParaSubir(nivel) {
  const n = Math.max(1, Math.floor(Number(nivel) || 1));
  return 30 * n;
}

/**
 * XP por derrotar uma carta de batalha (ou oponente com str/hp).
 * Escala com ameaça, mínimo 1.
 */
export function xpPorDerrotarOponente(oponente) {
  if (!oponente) return 0;
  const str = Math.max(0, Number(oponente.str) || 0);
  const hp = Math.max(0, Number(oponente.hpMax ?? oponente.hp) || 0);
  if (str <= 0 && hp <= 0) return 0;
  return Math.max(1, str + Math.ceil(hp / 2));
}

/** XP fixo por dia civil sobrevivido (quando o calendário avança). */
export const XP_POR_DIA = 1;

/**
 * Aplica ganho de XP sobre um estado mutável { nivel, xp, hp, hpMax, str }.
 * @returns {{
 *   ganho: number,
 *   nivelAntes: number,
 *   nivel: number,
 *   xp: number,
 *   xpProximo: number,
 *   niveisAlcancados: number[],
 *   subiu: boolean,
 * }}
 */
export function aplicarGanhoXp(estado, quantidade) {
  const ganho = Math.max(0, Math.floor(Number(quantidade) || 0));
  const nivelAntes = Math.max(1, Math.floor(Number(estado.nivel) || 1));
  let nivel = nivelAntes;
  let xp = Math.max(0, Math.floor(Number(estado.xp) || 0));
  /** @type {number[]} */
  const niveisAlcancados = [];

  if (ganho <= 0) {
    return {
      ganho: 0,
      nivelAntes,
      nivel,
      xp,
      xpProximo: xpNecessarioParaSubir(nivel),
      niveisAlcancados,
      subiu: false,
    };
  }

  xp += ganho;
  let guard = 0;
  while (xp >= xpNecessarioParaSubir(nivel) && guard < 99) {
    xp -= xpNecessarioParaSubir(nivel);
    nivel += 1;
    niveisAlcancados.push(nivel);
    estado.hpMax = Math.max(1, (Number(estado.hpMax) || 1) + 1);
    estado.str = Math.max(0, (Number(estado.str) || 0) + 1);
    estado.hp = Math.min(
      estado.hpMax,
      Math.max(0, Number(estado.hp) || 0) + 1
    );
    guard += 1;
  }

  estado.nivel = nivel;
  estado.xp = xp;

  return {
    ganho,
    nivelAntes,
    nivel,
    xp,
    xpProximo: xpNecessarioParaSubir(nivel),
    niveisAlcancados,
    subiu: niveisAlcancados.length > 0,
  };
}
