/**
 * Geometria do tabuleiro quadrado em anéis concêntricos.
 * Casa = índice linear (linha * tamanho + coluna). O anel 0 é o mais externo.
 */

export function quantidadeDeAneis(tamanho) {
  return Math.ceil(tamanho / 2);
}

export function posicaoDaCasa(casa, tamanho) {
  return { linha: Math.floor(casa / tamanho), coluna: casa % tamanho };
}

export function anelDaCasa(casa, tamanho) {
  const { linha, coluna } = posicaoDaCasa(casa, tamanho);
  return Math.min(linha, coluna, tamanho - 1 - linha, tamanho - 1 - coluna);
}

/** Lista de casas de cada anel, do mais externo para o mais central. */
export function casasPorAnel(tamanho) {
  const aneis = Array.from({ length: quantidadeDeAneis(tamanho) }, () => []);
  for (let casa = 0; casa < tamanho * tamanho; casa += 1) {
    aneis[anelDaCasa(casa, tamanho)].push(casa);
  }
  return aneis;
}

/** Centro da casa no mundo: o centro do tabuleiro fica na origem. */
export function posicaoMundoDaCasa(casa, tamanho) {
  const { linha, coluna } = posicaoDaCasa(casa, tamanho);
  const deslocamento = (tamanho - 1) / 2;
  return { x: coluna - deslocamento, z: linha - deslocamento };
}

/** Casa vizinha na direção informada; permanece na própria casa se estiver na borda. */
export function vizinhaDaCasa(casa, deltaLinha, deltaColuna, tamanho) {
  const { linha, coluna } = posicaoDaCasa(casa, tamanho);
  const novaLinha = linha + deltaLinha;
  const novaColuna = coluna + deltaColuna;
  if (novaLinha < 0 || novaLinha >= tamanho || novaColuna < 0 || novaColuna >= tamanho) {
    return casa;
  }
  return novaLinha * tamanho + novaColuna;
}
