import { BGM_CALM_ISEKAI } from "../musica-calm-isekai.js";

/**
 * African Calm Isekai — same twilight savannah art, 5×5.
 * Board: Bantu Village + savanna wildlife.
 */
export const CENARIO_TWILIGHT_SAVANNAH_CALM = Object.freeze({
  id: "twilight-savannah-calm",
  nome: "Planícies da Savana do Crepúsculo",
  subtitulo: "African Calm Isekai · 5×5",
  fundo: "assets/cards/land/twilight-savannah-plains/board.jpg",
  fundoLargura: 1248,
  fundoAltura: 1248,
  bgm: Object.freeze([
    BGM_CALM_ISEKAI.standoff,
    BGM_CALM_ISEKAI.hearth,
    BGM_CALM_ISEKAI.matriarch,
    BGM_CALM_ISEKAI.thread,
  ]),
  colunas: 5,
  linhas: 5,
  jogadorInicio: Object.freeze({
    linha: 4,
    coluna: 2,
  }),
  jogador: Object.freeze({
    hp: 10,
    str: 1,
  }),
  inimigoPadrao: Object.freeze({
    hp: 10,
    str: 1,
    visao: 1,
  }),
  cartasFixas: Object.freeze([
    Object.freeze({
      cartaId: "bantu-village",
      linha: 0,
      coluna: 2,
    }),
  ]),
  inimigos: Object.freeze([]),
  baralho: Object.freeze([]),
  drops: Object.freeze({ tabelaId: "savana" }),
  vizinhos: Object.freeze({}),
});
