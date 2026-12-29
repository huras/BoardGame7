import { criarJogoLabirintoCircular } from "./jogos/labirinto-circular/jogo.js";

const JOGOS = [
  {
    id: "labirinto-circular",
    nome: "Labirinto Circular",
    instrucao: "Desça até o centro. Setas / A D para girar.",
    criar: criarJogoLabirintoCircular,
  },
];

export function listarJogos() {
  return JOGOS.map(({ id, nome, instrucao }) => ({ id, nome, instrucao }));
}

export function obterJogoPorId(id) {
  return JOGOS.find((jogo) => jogo.id === id) ?? JOGOS[0];
}

export function obterJogoPadrao() {
  return JOGOS[0];
}
