/**
 * Clareira dos Ossos — zona inicial do prólogo Tribo dos Ossos.
 * Reutiliza fundo de savana até arte própria.
 */

export const CENARIO_BONE_CLEARING = Object.freeze({
  id: "bone-clearing",
  nome: "Clareira dos Ossos",
  subtitulo: "Tribo dos Ossos · terra rachada e caça",
  fundo: "assets/cards/land/maasai-mara/board.jpg",
  fundoLargura: 1792,
  fundoAltura: 1008,
  bgm: Object.freeze([]),
  bioma: "savana",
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
