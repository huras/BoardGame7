/**
 * Fronteira Asiática — zona inicial do prólogo Asian Isekai.
 * Reutiliza o fundo do acampamento Ambermane até arte própria.
 */

export const CENARIO_ASIAN_FRONTIER = Object.freeze({
  id: "asian-frontier",
  nome: "Fronteira do Dragão",
  subtitulo: "Asian Isekai · terra onde o sonho aponta",
  fundo: "assets/cards/land/ambermane-camp/board.jpg",
  fundoLargura: 1792,
  fundoAltura: 1008,
  bgm: Object.freeze([]),
  bioma: "fronteira",
  colunas: 2,
  linhas: 2,
  jogadorInicio: Object.freeze({
    linha: 1,
    coluna: 0,
  }),
  jogador: Object.freeze({
    hp: 10,
    str: 1,
  }),
  cartasFixas: Object.freeze([]),
  inimigos: Object.freeze([]),
  baralho: Object.freeze([]),
  vizinhos: Object.freeze({}),
});
