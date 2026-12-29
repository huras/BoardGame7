/**
 * Isekai Fantasy — limiar 3×3, carta do Anjo do Isekai.
 */
export const CENARIO_CRYSTAL_THRESHOLD = Object.freeze({
  id: "crystal-threshold",
  nome: "Limiar de Cristal",
  subtitulo: "Isekai Fantasy · entre a morte e o próximo mundo",
  fundo: "assets/cards/land/crystal-threshold/board.jpg",
  fundoLargura: 1248,
  fundoAltura: 1248,
  bgm: Object.freeze([]),
  colunas: 3,
  linhas: 3,
  jogadorInicio: Object.freeze({
    linha: 2,
    coluna: 1,
  }),
  jogador: Object.freeze({
    hp: 10,
    str: 1,
  }),
  cartasFixas: Object.freeze([
    Object.freeze({
      cartaId: "isekai-angel",
      linha: 1,
      coluna: 1,
    }),
  ]),
  inimigos: Object.freeze([]),
  baralho: Object.freeze([]),
  vizinhos: Object.freeze({}),
});
