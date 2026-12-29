/**
 * Vale Cinza — hub da Guilda do Lote Negro (modo tycoon).
 */

export const CENARIO_VALE_CINZA = Object.freeze({
  id: "vale-cinza",
  nome: "Vale Cinza",
  subtitulo: "Guilda do Lote Negro · fim de rota",
  fundo: "assets/cards/land/ambermane-camp/board.jpg",
  fundoLargura: 1792,
  fundoAltura: 1008,
  bgm: Object.freeze([]),
  bioma: "cidade",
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
