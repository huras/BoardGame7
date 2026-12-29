/**
 * Relógio compartilhado — um uTempo para todos os materiais de névoa.
 * Evita N atualizações redundantes e mantém o fluxo sincronizado.
 */

/** @type {{ uTempo: { value: number } }} */
export const UNIFORMES_GLOBAIS_NEVOA = {
  uTempo: { value: 0 },
};

/**
 * @param {number} dt segundos
 */
export function avancarRelogioNevoa(dt) {
  UNIFORMES_GLOBAIS_NEVOA.uTempo.value += Math.max(0, dt);
}

export function reiniciarRelogioNevoa() {
  UNIFORMES_GLOBAIS_NEVOA.uTempo.value = 0;
}
