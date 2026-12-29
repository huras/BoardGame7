/**
 * Ajustes por dificuldade (`?dificuldade=facil|normal|dificil`). Multiplicadores sobre os valores
 * base de cada módulo: nada de número mágico espalhado.
 * dano: dano no jogador · espalhamento: erro da mira · reacao: tempo até reagir ao ver ·
 * fichas: quantas atiram ao mesmo tempo · pausa: pausa entre rajadas · percepcao: velocidade
 * com que a consciência sobe · carregado: chance de tiro carregado por rajada.
 * @typedef {{ dano: number, espalhamento: number, reacao: number, fichas: number, pausa: number,
 *   percepcao: number, carregado: number }} Dificuldade
 */

/** @type {Record<string, Dificuldade>} */
export const DIFICULDADES = {
  facil: { dano: 0.6, espalhamento: 1.45, reacao: 1.35, fichas: 1, pausa: 1.3, percepcao: 0.7, carregado: 0.12 },
  normal: { dano: 1, espalhamento: 1, reacao: 1, fichas: 2, pausa: 1, percepcao: 1, carregado: 0.22 },
  dificil: { dano: 1.35, espalhamento: 0.7, reacao: 0.75, fichas: 3, pausa: 0.8, percepcao: 1.3, carregado: 0.32 },
};

/** @param {string} [id] */
export function lerDificuldade(id) {
  return DIFICULDADES[id] ?? DIFICULDADES.normal;
}
