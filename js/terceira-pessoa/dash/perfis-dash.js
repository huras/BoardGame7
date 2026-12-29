/**
 * Arrancada curta e horizontal. A velocidade começa em `velocidadeInicial` e cai em curva
 * quadrática até `velocidadeFinal` ao fim de `duracao` (percorre ~duracao × média).
 * @typedef {{
 *   velocidadeInicial: number,
 *   velocidadeFinal: number,
 *   duracao: number,
 *   recarga: number,
 *   cargasAr: number,
 *   buffer: number,
 * }} PerfilDash
 *   recarga: espera (s) depois de um dash antes do próximo
 *   cargasAr: dashes por voo (volta ao pousar); no chão não há limite além da recarga
 *   buffer: aperto um pouco antes do fim da recarga ainda vale (s)
 */

/** Propulsor das costas da Androide Foguete: ~4,6 m em pouco mais de 0,4 s. */
export const DASH_FOGUETE = Object.freeze({
  velocidadeInicial: 17,
  velocidadeFinal: 7,
  duracao: 0.44,
  recarga: 0.35,
  cargasAr: 1,
  buffer: 0.12,
});
