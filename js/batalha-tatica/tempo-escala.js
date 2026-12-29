/** Escala global de tempo das animações (1 = normal, 2 = hold na fase inimiga). */

let escala = 1;

/**
 * @returns {number}
 */
export function obterEscalaTempo() {
  return escala;
}

/**
 * @param {number} valor
 */
export function definirEscalaTempo(valor) {
  const n = Number(valor);
  escala = Number.isFinite(n) && n > 0 ? n : 1;
}

export function resetarEscalaTempo() {
  escala = 1;
}
