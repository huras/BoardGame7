/**
 * Tipos de tile: regra de jogo + texto mostrado na dica do tile.
 */

export const TIPOS_TILE = Object.freeze({
  planicie: Object.freeze({
    id: "planicie",
    nome: "Plains",
    descricao: "Draw 1 card. If this tile already has a card, don't draw.",
  }),
});

/**
 * @param {{ tipo?: string | null } | null | undefined} casa
 * @returns {(typeof TIPOS_TILE)[keyof typeof TIPOS_TILE] | null}
 */
export function tipoDaCasa(casa) {
  const tipo = casa?.tipo;
  return tipo && Object.hasOwn(TIPOS_TILE, tipo) ? TIPOS_TILE[tipo] : null;
}

/**
 * Planície do sobresolo: onde se compra/encontra carta e onde peças param.
 * @param {{ tipo?: string | null, plano?: string } | null | undefined} casa
 */
export function ehPlanicie(casa) {
  return casa?.tipo === TIPOS_TILE.planicie.id && casa.plano === "xz";
}
