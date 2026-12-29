/**
 * Grade de casas quadradas com linhas ímpares deslocadas meia casa para a
 * direita (eixo x). Cada casa tem 6 vizinhas, como em um mapa hexagonal
 * “flat-top” — favorece deslocamento horizontal.
 * Casa = índice linear (linha * largura + coluna).
 */

const DESLOCAMENTO_LINHA_IMPAR = 0.5;

export function criarGrade(largura, altura = largura) {
  return Object.freeze({ largura, altura, total: largura * altura });
}

export function indiceDaCasa(grade, linha, coluna) {
  return linha * grade.largura + coluna;
}

export function posicaoDaCasa(grade, indice) {
  return { linha: Math.floor(indice / grade.largura), coluna: indice % grade.largura };
}

function dentro(grade, linha, coluna) {
  return linha >= 0 && linha < grade.altura && coluna >= 0 && coluna < grade.largura;
}

function deslocamentoDaLinha(linha) {
  return linha % 2 === 1 ? DESLOCAMENTO_LINHA_IMPAR : 0;
}

/** Centro da casa no mundo: o centro do mapa fica na origem. */
export function posicaoMundoDaCasa(grade, indice) {
  const { linha, coluna } = posicaoDaCasa(grade, indice);
  const centroX = (grade.largura - 1 + DESLOCAMENTO_LINHA_IMPAR) / 2;
  const centroZ = (grade.altura - 1) / 2;
  return {
    x: coluna + deslocamentoDaLinha(linha) - centroX,
    z: linha - centroZ,
  };
}

/** Meia extensão do mapa em x e z (para enquadrar a câmera e limitar o pan). */
export function limitesDoMundo(grade) {
  return {
    metadeX: (grade.largura + DESLOCAMENTO_LINHA_IMPAR) / 2,
    metadeZ: grade.altura / 2,
  };
}

/**
 * As 6 vizinhas de uma casa: duas na mesma linha e duas em cada linha
 * vizinha (as que dividem a borda deslocada). Casas fora do mapa são omitidas.
 */
export function vizinhasDaCasa(grade, indice) {
  const { linha, coluna } = posicaoDaCasa(grade, indice);
  const impar = linha % 2 === 1;
  // Linhas pares encostam nas colunas (coluna - 1, coluna); as ímpares em (coluna, coluna + 1)
  const colunasLaterais = impar ? [coluna, coluna + 1] : [coluna - 1, coluna];
  const candidatas = [
    [linha, coluna - 1],
    [linha, coluna + 1],
    [linha - 1, colunasLaterais[0]],
    [linha - 1, colunasLaterais[1]],
    [linha + 1, colunasLaterais[0]],
    [linha + 1, colunasLaterais[1]],
  ];
  const vizinhas = [];
  for (const [l, c] of candidatas) {
    if (dentro(grade, l, c)) vizinhas.push(indiceDaCasa(grade, l, c));
  }
  return vizinhas;
}

/**
 * Casa sob um ponto do mundo (plano do mapa), ou -1 se estiver fora.
 * As linhas dividem o eixo z sem sobra, então a conta é exata e O(1).
 */
export function casaNoPonto(grade, x, z) {
  const centroX = (grade.largura - 1 + DESLOCAMENTO_LINHA_IMPAR) / 2;
  const centroZ = (grade.altura - 1) / 2;
  const linha = Math.round(z + centroZ);
  if (linha < 0 || linha >= grade.altura) return -1;
  const coluna = Math.round(x + centroX - deslocamentoDaLinha(linha));
  if (coluna < 0 || coluna >= grade.largura) return -1;
  return indiceDaCasa(grade, linha, coluna);
}

/** Próxima casa na direção das setas (linha/coluna); permanece se estiver na borda. */
export function casaNaDirecao(grade, indice, deltaLinha, deltaColuna) {
  const { linha, coluna } = posicaoDaCasa(grade, indice);
  const novaLinha = linha + deltaLinha;
  const novaColuna = coluna + deltaColuna;
  return dentro(grade, novaLinha, novaColuna)
    ? indiceDaCasa(grade, novaLinha, novaColuna)
    : indice;
}
