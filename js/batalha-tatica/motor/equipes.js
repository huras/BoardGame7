/** Relações entre equipes: jogador ↔ aliado são amigos; ambos hostis a inimigo. */

/**
 * @param {string} a
 * @param {string} b
 */
export function saoAliadosDeEquipe(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const ladoA = a === "inimigo" ? "inimigo" : "amigo";
  const ladoB = b === "inimigo" ? "inimigo" : "amigo";
  return ladoA === ladoB;
}

/**
 * @param {string} a
 * @param {string} b
 */
export function saoHostisDeEquipe(a, b) {
  if (!a || !b || a === b) return false;
  return !saoAliadosDeEquipe(a, b);
}

/**
 * @param {object} ua
 * @param {object} ub
 */
export function saoHostis(ua, ub) {
  return saoHostisDeEquipe(ua?.equipe, ub?.equipe);
}

/**
 * Equipes que esta unidade deve atacar.
 * @param {string} equipe
 * @returns {string[]}
 */
export function equipesAlvoDe(equipe) {
  if (equipe === "inimigo") return ["jogador", "aliado"];
  if (equipe === "jogador" || equipe === "aliado") return ["inimigo"];
  return [];
}

/**
 * @param {object} estado
 * @param {string[]} equipes
 */
export function unidadesVivasDasEquipes(estado, equipes) {
  const set = new Set(equipes);
  return (estado.unidades || []).filter((u) => u.viva && set.has(u.equipe));
}

/**
 * Há algum aliado NPC vivo?
 * @param {object} estado
 */
export function temAliadoNpcVivo(estado) {
  return (estado.unidades || []).some(
    (u) =>
      u.viva &&
      u.equipe === "aliado" &&
      !u.ocultaAteCena &&
      !u.estrutura,
  );
}

/**
 * Há inimigo vivo em campo (não estrutura / não oculto de cena)?
 * @param {object} estado
 */
export function temInimigoNpcVivo(estado) {
  return (estado.unidades || []).some(
    (u) =>
      u.viva &&
      u.equipe === "inimigo" &&
      !u.ocultaAteCena &&
      !u.estrutura,
  );
}
