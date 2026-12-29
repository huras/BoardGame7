export const COLUNAS = 3;
export const LINHAS = 3;
export const CASA_CENTRAL = 4;

/** Casas ocupadas por peças: todas, exceto a central (que fica vazia). */
export const CASAS_OCUPADAS = Object.freeze(
  Array.from({ length: COLUNAS * LINHAS }, (_, casa) => casa).filter(
    (casa) => casa !== CASA_CENTRAL
  )
);

/** Posição 1-based usada pelo CSS grid. */
export function posicaoDaCasa(casa) {
  return { linha: Math.floor(casa / COLUNAS) + 1, coluna: (casa % COLUNAS) + 1 };
}

/**
 * Próxima casa ocupada na direção informada, pulando a casa central.
 * Retorna a própria casa se estiver na borda.
 */
export function vizinhaOcupada(casa, deltaLinha, deltaColuna) {
  let linha = Math.floor(casa / COLUNAS) + deltaLinha;
  let coluna = (casa % COLUNAS) + deltaColuna;
  while (linha >= 0 && linha < LINHAS && coluna >= 0 && coluna < COLUNAS) {
    const candidata = linha * COLUNAS + coluna;
    if (candidata !== CASA_CENTRAL) return candidata;
    linha += deltaLinha;
    coluna += deltaColuna;
  }
  return casa;
}
