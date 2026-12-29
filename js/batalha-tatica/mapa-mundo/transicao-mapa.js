/** Constantes e helpers de transição mapa ↔ estágio. */

export const MS_FADE_MAPA = 700;
export const MS_FOCO_NO = 280;

/**
 * Escurece tela + fade OST em paralelo.
 * @param {{
 *   fadeTela?: (op: number, ms?: number) => Promise<void> | void,
 *   fadeOst?: (ms?: number) => Promise<void> | void,
 *   ms?: number,
 * }} deps
 */
export async function cortinaEntrada(deps) {
  const ms = deps.ms ?? MS_FADE_MAPA;
  const jobs = [];
  if (deps.fadeOst) jobs.push(Promise.resolve(deps.fadeOst(ms)));
  if (deps.fadeTela) jobs.push(Promise.resolve(deps.fadeTela(1, ms)));
  if (jobs.length) await Promise.all(jobs);
}

/**
 * Clareia a tela após montar o destino.
 * @param {{
 *   fadeTela?: (op: number, ms?: number) => Promise<void> | void,
 *   ms?: number,
 * }} deps
 */
export async function cortinaSaida(deps) {
  const ms = deps.ms ?? MS_FADE_MAPA;
  if (deps.fadeTela) await Promise.resolve(deps.fadeTela(0, ms));
}
